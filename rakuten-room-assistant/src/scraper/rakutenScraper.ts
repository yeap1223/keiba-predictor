import { chromium, Browser, Page } from 'playwright';
import { Product, ScrapingResult } from '../types';
import { RAKUTEN_SELECTORS } from '../config/selectors';
import { GENRES, ITEMS_PER_GENRE } from '../config/genres';
import { generatePostText } from '../generators/postGenerator';
import { generateHashtags } from '../generators/hashtagGenerator';
import { getDemoProducts } from './demoData';

// DEMO_MODE=true の場合はスクレイピングせずデモデータを返す
const DEMO_MODE = process.env.DEMO_MODE === 'true';

let browser: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (!browser || !browser.isConnected()) {
    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
  }
  return browser;
}

export async function closeBrowser(): Promise<void> {
  if (browser) {
    await browser.close();
    browser = null;
  }
}

async function scrapeGenrePage(
  page: Page,
  url: string,
  genre: string,
  genreLabel: string,
  limit: number
): Promise<Omit<Product, 'postText' | 'hashtags'>[]> {
  const products: Omit<Product, 'postText' | 'hashtags'>[] = [];

  try {
    await page.goto(url, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });

    // ページが完全に読み込まれるまで少し待つ
    await page.waitForTimeout(2000);

    // 複数セレクタを試してアイテムを取得
    let items = null;
    for (const selector of RAKUTEN_SELECTORS.itemContainer) {
      try {
        const count = await page.locator(selector).count();
        if (count > 0) {
          items = page.locator(selector);
          console.log(`[Scraper] セレクタ "${selector}" で ${count} 件検出`);
          break;
        }
      } catch {
        // 次のセレクタを試す
      }
    }

    if (!items) {
      // フォールバック: ページ内の全リンクから商品URLを探す
      console.log('[Scraper] フォールバック: ページ内リンクを解析します');
      return await scrapeFallback(page, genre, genreLabel, limit);
    }

    const count = Math.min(await items.count(), limit);
    for (let i = 0; i < count; i++) {
      const item = items.nth(i);

      let title = '';
      let url = '';
      let imageUrl = '';
      let price = '';

      // タイトル取得
      for (const sel of RAKUTEN_SELECTORS.itemTitle) {
        try {
          const el = item.locator(sel).first();
          if (await el.count() > 0) {
            title = (await el.textContent() ?? '').trim();
            if (title) break;
          }
        } catch { /* 次を試す */ }
      }

      // URL取得
      for (const sel of RAKUTEN_SELECTORS.itemLink) {
        try {
          const el = item.locator(sel).first();
          if (await el.count() > 0) {
            url = await el.getAttribute('href') ?? '';
            if (url) break;
          }
        } catch { /* 次を試す */ }
      }

      // 画像取得
      for (const sel of RAKUTEN_SELECTORS.itemImage) {
        try {
          const el = item.locator(sel).first();
          if (await el.count() > 0) {
            imageUrl = await el.getAttribute('src') ?? '';
            if (imageUrl) break;
          }
        } catch { /* 次を試す */ }
      }

      // 価格取得
      for (const sel of RAKUTEN_SELECTORS.itemPrice) {
        try {
          const el = item.locator(sel).first();
          if (await el.count() > 0) {
            price = (await el.textContent() ?? '').trim();
            if (price) break;
          }
        } catch { /* 次を試す */ }
      }

      if (title && url) {
        products.push({
          rank: i + 1,
          title,
          url: url.startsWith('http') ? url : `https://ranking.rakuten.co.jp${url}`,
          imageUrl: imageUrl || 'https://via.placeholder.com/200x200?text=No+Image',
          price,
          genre,
          genreLabel,
        });
      }
    }
  } catch (err) {
    console.error(`[Scraper] ${genreLabel} ページの取得に失敗:`, err);
  }

  return products;
}

async function scrapeFallback(
  page: Page,
  genre: string,
  genreLabel: string,
  limit: number
): Promise<Omit<Product, 'postText' | 'hashtags'>[]> {
  const products: Omit<Product, 'postText' | 'hashtags'>[] = [];

  try {
    // ページ内のすべてのリンクを取得
    const links = await page.$$eval('a[href*="item.rakuten.co.jp"]', (els) =>
      els.map((el) => ({
        href: el.getAttribute('href') ?? '',
        text: el.textContent?.trim() ?? '',
      }))
    );

    // 重複除去して商品URLのみ抽出
    const seen = new Set<string>();
    let rank = 1;

    for (const link of links) {
      if (rank > limit) break;
      if (!link.href || seen.has(link.href)) continue;

      // 画像を探す
      const imgSrc = await page.$eval(
        `a[href="${link.href}"] img`,
        (img) => img.getAttribute('src') ?? '',
      ).catch(() => '');

      seen.add(link.href);

      if (link.text.length > 5) {
        products.push({
          rank: rank++,
          title: link.text.slice(0, 60),
          url: link.href,
          imageUrl: imgSrc || 'https://via.placeholder.com/200x200?text=No+Image',
          price: '',
          genre,
          genreLabel,
        });
      }
    }
  } catch (err) {
    console.error('[Scraper] フォールバック取得に失敗:', err);
  }

  return products;
}

export async function scrapeRakutenRanking(): Promise<ScrapingResult> {
  if (DEMO_MODE) {
    console.log('[Scraper] デモモードで動作中（実際のスクレイピングはしません）');
    return { success: true, products: getDemoProducts() };
  }

  let page: Page | null = null;

  try {
    const b = await getBrowser();
    page = await b.newPage();

    // ボット対策: User-Agentを設定
    await page.setExtraHTTPHeaders({
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept-Language': 'ja-JP,ja;q=0.9',
    });

    const allProducts: Product[] = [];
    let globalRank = 1;

    for (const genreConfig of GENRES) {
      console.log(`[Scraper] ${genreConfig.label} を取得中...`);

      const raw = await scrapeGenrePage(
        page,
        genreConfig.url,
        genreConfig.id,
        genreConfig.label,
        ITEMS_PER_GENRE
      );

      for (const item of raw) {
        const postText = generatePostText(item.title, genreConfig.id);
        const hashtags = generateHashtags(genreConfig.id, genreConfig.hashtagSeeds);

        allProducts.push({
          ...item,
          rank: globalRank++,
          postText,
          hashtags,
        });
      }

      // サーバー負荷軽減のため少し待機
      await page.waitForTimeout(1500);
    }

    if (allProducts.length === 0) {
      return {
        success: false,
        products: [],
        error: '商品を取得できませんでした。楽天サイトの構造が変更された可能性があります。config/selectors.ts を確認してください。',
      };
    }

    return { success: true, products: allProducts };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Scraper] エラー:', message);

    return {
      success: false,
      products: [],
      error: `商品取得中にエラーが発生しました: ${message}`,
    };
  } finally {
    if (page) {
      await page.close();
    }
  }
}
