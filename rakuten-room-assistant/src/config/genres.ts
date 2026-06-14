import { GenreConfig } from '../types';

/**
 * 取得対象ジャンル設定
 * URLや取得件数はここで管理する
 */
export const GENRES: GenreConfig[] = [
  {
    id: 'sweets',
    label: 'スイーツ',
    url: 'https://ranking.rakuten.co.jp/daily/200162/',
    hashtagSeeds: ['スイーツ', 'お菓子', 'スイーツ好き', 'おやつ', 'ご褒美スイーツ'],
  },
  {
    id: 'gourmet',
    label: 'グルメ',
    url: 'https://ranking.rakuten.co.jp/daily/100227/',
    hashtagSeeds: ['グルメ', '食品', 'お取り寄せ', '食べ物', '美食'],
  },
  {
    id: 'daily',
    label: '日用品',
    url: 'https://ranking.rakuten.co.jp/daily/558885/',
    hashtagSeeds: ['日用品', '生活用品', '便利グッズ', 'くらし', '節約'],
  },
  {
    id: 'baby',
    label: '子育て用品',
    url: 'https://ranking.rakuten.co.jp/daily/215783/',
    hashtagSeeds: ['子育て', 'ベビー用品', 'ママ', 'パパ', '育児グッズ'],
  },
];

// 各ジャンルから何件取得するか（合計20件になるよう調整）
export const ITEMS_PER_GENRE = 5;
export const TOTAL_ITEMS = 20;
