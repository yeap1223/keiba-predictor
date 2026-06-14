import { Product } from '../types';
import { generatePostText } from '../generators/postGenerator';
import { generateHashtags } from '../generators/hashtagGenerator';
import { GENRES } from '../config/genres';

/**
 * デモデータ
 * スクレイピングが利用できない環境でも動作確認できるようにするためのサンプルデータ
 * 実際の楽天ランキング商品に近い形式
 */
const DEMO_ITEMS: Array<{ title: string; url: string; imageUrl: string; price: string; genre: string }> = [
  // スイーツ
  {
    genre: 'sweets',
    title: '【送料無料】人気No.1！濃厚ガトーショコラ 6個セット チョコレートケーキ ギフト',
    url: 'https://item.rakuten.co.jp/demo/sweets-001/',
    imageUrl: 'https://placehold.co/300x300/f9d5db/e8647a?text=🍫+スイーツ',
    price: '¥2,980',
  },
  {
    genre: 'sweets',
    title: '北海道産 クリームチーズケーキ 4種セット お取り寄せスイーツ 人気ランキング1位',
    url: 'https://item.rakuten.co.jp/demo/sweets-002/',
    imageUrl: 'https://placehold.co/300x300/f9d5db/e8647a?text=🍰+スイーツ',
    price: '¥3,480',
  },
  {
    genre: 'sweets',
    title: '訳あり！フルーツゼリー 15個詰め合わせ 季節のフルーツ 老舗和菓子店',
    url: 'https://item.rakuten.co.jp/demo/sweets-003/',
    imageUrl: 'https://placehold.co/300x300/f9d5db/e8647a?text=🍮+スイーツ',
    price: '¥1,580',
  },
  {
    genre: 'sweets',
    title: '【楽天1位】 焼きたてフィナンシェ 12個 バター香る 手土産 ギフト スイーツ',
    url: 'https://item.rakuten.co.jp/demo/sweets-004/',
    imageUrl: 'https://placehold.co/300x300/f9d5db/e8647a?text=🧁+スイーツ',
    price: '¥2,160',
  },
  {
    genre: 'sweets',
    title: 'プレミアム生キャラメル 16粒入り 北海道 ミルク 贈り物 お取り寄せ',
    url: 'https://item.rakuten.co.jp/demo/sweets-005/',
    imageUrl: 'https://placehold.co/300x300/f9d5db/e8647a?text=🍬+スイーツ',
    price: '¥1,800',
  },

  // グルメ
  {
    genre: 'gourmet',
    title: '【送料無料】松坂牛 黒毛和牛 すき焼き用スライス 500g ギフト 贈り物',
    url: 'https://item.rakuten.co.jp/demo/gourmet-001/',
    imageUrl: 'https://placehold.co/300x300/ffe4cc/c87840?text=🥩+グルメ',
    price: '¥5,980',
  },
  {
    genre: 'gourmet',
    title: '北海道海鮮セット カニ・ホタテ・サーモン 詰め合わせ お取り寄せ 人気',
    url: 'https://item.rakuten.co.jp/demo/gourmet-002/',
    imageUrl: 'https://placehold.co/300x300/ffe4cc/c87840?text=🦞+グルメ',
    price: '¥4,480',
  },
  {
    genre: 'gourmet',
    title: '博多もつ鍋セット 2〜3人前 醤油味 スープ・麺付き お取り寄せグルメ',
    url: 'https://item.rakuten.co.jp/demo/gourmet-003/',
    imageUrl: 'https://placehold.co/300x300/ffe4cc/c87840?text=🍲+グルメ',
    price: '¥3,280',
  },
  {
    genre: 'gourmet',
    title: '訳あり！京都 老舗 漬物 詰め合わせ 10種 おつまみ ご飯のお供',
    url: 'https://item.rakuten.co.jp/demo/gourmet-004/',
    imageUrl: 'https://placehold.co/300x300/ffe4cc/c87840?text=🥒+グルメ',
    price: '¥2,160',
  },
  {
    genre: 'gourmet',
    title: '九州 辛子明太子 500g 老舗 本場 贈答用 ギフト包装対応',
    url: 'https://item.rakuten.co.jp/demo/gourmet-005/',
    imageUrl: 'https://placehold.co/300x300/ffe4cc/c87840?text=🐟+グルメ',
    price: '¥2,980',
  },

  // 日用品
  {
    genre: 'daily',
    title: '【楽天1位獲得】薬用 泡ハンドソープ 詰め替え用 大容量 1000ml 除菌',
    url: 'https://item.rakuten.co.jp/demo/daily-001/',
    imageUrl: 'https://placehold.co/300x300/d4e8f9/4080c8?text=🧴+日用品',
    price: '¥980',
  },
  {
    genre: 'daily',
    title: '珪藻土 バスマット 超吸水 速乾 おしゃれ ホワイト ノンスリップ 60×40cm',
    url: 'https://item.rakuten.co.jp/demo/daily-002/',
    imageUrl: 'https://placehold.co/300x300/d4e8f9/4080c8?text=🏠+日用品',
    price: '¥2,480',
  },
  {
    genre: 'daily',
    title: 'ステンレス 真空 保温 保冷 タンブラー 480ml ふた付き シンプル 人気',
    url: 'https://item.rakuten.co.jp/demo/daily-003/',
    imageUrl: 'https://placehold.co/300x300/d4e8f9/4080c8?text=☕+日用品',
    price: '¥1,980',
  },
  {
    genre: 'daily',
    title: 'アロマディフューザー USB 卓上 おしゃれ 超音波式 ミスト 木目調',
    url: 'https://item.rakuten.co.jp/demo/daily-004/',
    imageUrl: 'https://placehold.co/300x300/d4e8f9/4080c8?text=🌿+日用品',
    price: '¥3,280',
  },
  {
    genre: 'daily',
    title: 'マイクロファイバー タオル 10枚セット 速乾 吸水 バスタオル 送料無料',
    url: 'https://item.rakuten.co.jp/demo/daily-005/',
    imageUrl: 'https://placehold.co/300x300/d4e8f9/4080c8?text=🛁+日用品',
    price: '¥1,480',
  },

  // 子育て用品
  {
    genre: 'baby',
    title: '【医師推薦】赤ちゃん 日焼け止め SPF50 PA++++ 無添加 低刺激 80g',
    url: 'https://item.rakuten.co.jp/demo/baby-001/',
    imageUrl: 'https://placehold.co/300x300/d4f9e0/40a060?text=👶+育児',
    price: '¥1,580',
  },
  {
    genre: 'baby',
    title: 'ベビー スタイ よだれかけ 10枚セット 綿100% 洗える 名前入り刺繍対応',
    url: 'https://item.rakuten.co.jp/demo/baby-002/',
    imageUrl: 'https://placehold.co/300x300/d4f9e0/40a060?text=🍼+育児',
    price: '¥2,480',
  },
  {
    genre: 'baby',
    title: '赤ちゃん 抱っこ紐 新生児対応 人気 メッシュ 通気性 腰ベルト付き 正規品',
    url: 'https://item.rakuten.co.jp/demo/baby-003/',
    imageUrl: 'https://placehold.co/300x300/d4f9e0/40a060?text=👶+育児',
    price: '¥8,980',
  },
  {
    genre: 'baby',
    title: 'オーガニック ベビーローション 150ml 乾燥肌 敏感肌 無添加 保湿 日本製',
    url: 'https://item.rakuten.co.jp/demo/baby-004/',
    imageUrl: 'https://placehold.co/300x300/d4f9e0/40a060?text=🌸+育児',
    price: '¥1,780',
  },
  {
    genre: 'baby',
    title: '出産祝いセット 名前入り タオル＋スタイ＋おもちゃ 3点セット ギフト箱付き',
    url: 'https://item.rakuten.co.jp/demo/baby-005/',
    imageUrl: 'https://placehold.co/300x300/d4f9e0/40a060?text=🎁+育児',
    price: '¥4,980',
  },
];

export function getDemoProducts(): Product[] {
  return DEMO_ITEMS.map((item, idx) => {
    const genreConfig = GENRES.find((g) => g.id === item.genre);
    return {
      rank: idx + 1,
      title: item.title,
      url: item.url,
      imageUrl: item.imageUrl,
      price: item.price,
      genre: item.genre,
      genreLabel: genreConfig?.label ?? item.genre,
      postText: generatePostText(item.title, item.genre),
      hashtags: generateHashtags(item.genre, genreConfig?.hashtagSeeds ?? []),
    };
  });
}
