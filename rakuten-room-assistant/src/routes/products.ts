import { Router, Request, Response } from 'express';
import { scrapeRakutenRanking } from '../scraper/rakutenScraper';
import { generatePostText } from '../generators/postGenerator';
import { generateHashtags } from '../generators/hashtagGenerator';
import { RegenerateRequest } from '../types';
import { GENRES } from '../config/genres';

export const productsRouter = Router();

// キャッシュ（スクレイピング結果を一時保存）
let cachedProducts: ReturnType<typeof scrapeRakutenRanking> extends Promise<infer T> ? T : never;

productsRouter.get('/fetch', async (_req: Request, res: Response) => {
  console.log('[API] 商品取得リクエストを受信');
  try {
    const result = await scrapeRakutenRanking();

    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: result.error ?? '商品取得に失敗しました',
      });
    }

    // @ts-ignore
    cachedProducts = result;

    return res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : '不明なエラーが発生しました';
    console.error('[API] /fetch エラー:', message);
    return res.status(500).json({ success: false, error: message });
  }
});

productsRouter.post('/regenerate', (req: Request, res: Response) => {
  const { title, genre, genreLabel } = req.body as RegenerateRequest;

  if (!title || !genre) {
    return res.status(400).json({ success: false, error: 'title と genre は必須です' });
  }

  const genreConfig = GENRES.find((g) => g.id === genre);
  const postText = generatePostText(title, genre, true);
  const hashtags = generateHashtags(genre, genreConfig?.hashtagSeeds ?? []);

  return res.json({ success: true, postText, hashtags });
});
