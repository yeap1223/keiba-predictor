/**
 * ハッシュタグ生成
 * ジャンル・季節に応じて10個生成する
 */

const BASE_TAGS = [
  '#楽天ランキング',
  '#おすすめ',
  '#人気商品',
  '#買ってよかった',
  '#高評価',
  '#ギフト',
  '#プレゼント',
  '#売れ筋',
  '#話題の商品',
  '#楽天スーパーセール',
  '#楽天市場',
  '#楽天お買い物マラソン',
  '#楽天ROOM',
  '#お取り寄せ',
];

const GENRE_TAGS: Record<string, string[]> = {
  sweets: ['#スイーツ', '#お菓子', '#ご褒美スイーツ', '#おやつ', '#スイーツ好き', '#手土産', '#スイーツ部', '#甘いもの好き'],
  gourmet: ['#グルメ', '#お取り寄せグルメ', '#食品', '#美食', '#グルメ好き', '#ごはん', '#食べることが好き', '#おうちグルメ'],
  daily: ['#日用品', '#便利グッズ', '#生活用品', '#くらし', '#節約', '#暮らしを楽しむ', '#シンプルライフ', '#家事'],
  baby: ['#子育て', '#ベビー用品', '#ママ', '#育児グッズ', '#赤ちゃん', '#出産祝い', '#子育てグッズ', '#ベビーシャワー'],
};

function getSeason(): 'spring' | 'summer' | 'autumn' | 'winter' {
  const month = new Date().getMonth() + 1;
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

const SEASON_TAGS: Record<string, string[]> = {
  spring: ['#桜', '#新生活', '#お花見', '#春コーデ', '#春'],
  summer: ['#夏ギフト', '#暑さ対策', '#夏', '#サマー'],
  autumn: ['#敬老の日', '#秋スイーツ', '#ハロウィン', '#秋', '#秋の味覚'],
  winter: ['#クリスマス', '#お歳暮', '#冬ギフト', '#年末', '#お正月'],
};

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function generateHashtags(genre: string, extraSeeds: string[] = []): string[] {
  const season = getSeason();

  const genreTags = GENRE_TAGS[genre] ?? [];
  const seasonTags = SEASON_TAGS[season] ?? [];
  const seedTags = extraSeeds.map((s) => `#${s}`);

  // プールを作成してシャッフル
  const pool = [
    ...shuffle(BASE_TAGS).slice(0, 4),
    ...shuffle(genreTags).slice(0, 3),
    ...shuffle(seasonTags).slice(0, 2),
    ...shuffle(seedTags).slice(0, 1),
  ];

  // 重複除去して10件取得
  const unique = [...new Set(pool)];
  return unique.slice(0, 10);
}
