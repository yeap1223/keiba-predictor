/**
 * 楽天ランキングページのセレクタ設定
 * 楽天のHTML構造が変わった場合はここを修正する
 */
export const RAKUTEN_SELECTORS = {
  // ランキングページ全体のアイテムコンテナ
  itemContainer: [
    'li.category__item',
    'li[class*="ranking"]',
    '.rankingItem',
    '[class*="RankingItem"]',
    'li[data-testid*="ranking"]',
  ],

  // 商品リンク（aタグ）
  itemLink: [
    'a[href*="item.rakuten.co.jp"]',
    'a[href*="rakuten.co.jp"]',
    '.itemName a',
    '.title a',
    'a.image',
  ],

  // 商品名テキスト
  itemTitle: [
    '.itemName',
    '.title',
    '[class*="itemName"]',
    '[class*="title"]',
    'h3',
    'h2',
  ],

  // 商品画像
  itemImage: [
    'img[src*="thumbnail.image.rakuten.co.jp"]',
    'img[src*="rakuten"]',
    '.image img',
    'img',
  ],

  // 価格
  itemPrice: [
    '.price',
    '[class*="price"]',
    '.itemPrice',
  ],

  // ランキング番号
  itemRank: [
    '.rank',
    '[class*="rank"]',
    '.number',
  ],
};

export const RAKUTEN_BASE_URL = 'https://ranking.rakuten.co.jp';
