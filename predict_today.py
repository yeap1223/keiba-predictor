"""
今日の競馬予想スクリプト（ローカル実行版）
使い方:
    python predict_today.py --csv keiba_2021_2026.csv [--date 260510]

依存:
    pip install pandas numpy scikit-learn
"""

import argparse
import sys
import numpy as np
import pandas as pd
from sklearn.preprocessing import StandardScaler

# ── NHKマイルカップ（東京11R, 2026-05-10）出走馬 ──
NHK_HORSES = [
    'リゾートアイランド', 'ユウファラオ', 'オルネーロ',
    'カヴァレリッツォ', 'ギリーズボール', 'ジーネキング',
    'ダイヤモンドノット', 'ロデオドライブ', 'サンダーストラック',
    'エコロアルバ', 'ハッピーエンジェル', 'アンドゥーリル',
    'フクチャンショウ', 'アスクイキゴミ', 'ブトンドール',
    'コスモウォーリア', 'ウォーターリヒト', 'バンドシェル',
]

FEATURES = [
    'speed_index', 'jockey_winrate', 'popularity',
    'kinryo', 'weight_diff', 'distance', 'odds_win',
]


# ── Plackett-Luceモデル ──────────────────────────────────

def train_pl(df: pd.DataFrame, features: list[str],
             n_iter: int = 50, lr: float = 0.005) -> np.ndarray:
    X = df[features].values
    y = df['finish_pos'].values
    race_ids = df.groupby(['date', 'venue', 'race_no']).ngroup().values
    beta = np.zeros(len(features))

    for it in range(n_iter):
        grad = np.zeros(len(features))
        for rid in np.unique(race_ids):
            mask = race_ids == rid
            Xr, yr = X[mask], y[mask]
            if len(Xr) < 2:
                continue
            Xs = Xr[np.argsort(yr)]
            sc = Xs @ beta
            for k in range(len(sc) - 1):
                es = np.exp(sc[k:] - sc[k:].max())
                w = es / es.sum()
                grad += Xs[k] - (Xs[k:] * w[:, None]).sum(axis=0)
        beta += lr * grad / len(np.unique(race_ids))
        if (it + 1) % 10 == 0:
            print(f"  iter {it+1}/{n_iter} 完了", flush=True)

    return beta


def predict_races(df_scaled: pd.DataFrame, df_orig: pd.DataFrame,
                  features: list[str], beta: np.ndarray,
                  target_date: int) -> pd.DataFrame:
    results = []
    for (date, venue, race_no), group in df_scaled.groupby(
            ['date', 'venue', 'race_no']):
        if date != target_date:
            continue
        X = group[features].values
        scores = X @ beta
        probs = np.exp(scores) / np.exp(scores).sum()
        g = group.copy()
        g['win_prob'] = probs
        g['pred_rank'] = (-probs).argsort().argsort() + 1
        results.append(g)

    if not results:
        return pd.DataFrame()

    df_pred = pd.concat(results)
    df_show = df_orig[df_orig['date'] == target_date].merge(
        df_pred[['date', 'venue', 'race_no', 'horse_name',
                 'pred_rank', 'win_prob']],
        on=['date', 'venue', 'race_no', 'horse_name'],
        how='inner',
    )
    return df_show


# ── Kelly基準 ────────────────────────────────────────────

def kelly_bet(win_prob: float, odds: float,
              bankroll: int = 10_000, fraction: float = 0.25) -> int:
    b = odds - 1
    f_star = (b * win_prob - (1 - win_prob)) / b
    f = max(0.0, min(f_star, 0.10))
    return round(bankroll * f * fraction)


# ── NHKマイルカップ 個別評価 ─────────────────────────────

def eval_nhk(df_all: pd.DataFrame) -> None:
    print("\n🏇 NHKマイルカップ（東京11R）出走馬の過去成績評価")
    print("=" * 65)

    rows = []
    for horse in NHK_HORSES:
        hd = df_all[df_all['horse_name'] == horse]
        if hd.empty:
            print(f"  ❓ {horse}: データなし")
            continue
        recent = hd.sort_values('date').tail(3)
        rows.append({
            'horse':      horse,
            'avg_speed':  recent['speed_index'].mean(),
            'last_speed': recent.iloc[-1]['speed_index'],
            'avg_pop':    recent['popularity'].mean(),
            'win_rate':   (hd['finish_pos'] == 1).mean(),
            'top3_rate':  (hd['finish_pos'] <= 3).mean(),
            'races':      len(hd),
        })

    if not rows:
        print("  過去データが見つかりません。")
        return

    df_r = pd.DataFrame(rows)
    df_r['score'] = (
        df_r['avg_speed']  * 0.5
        + df_r['last_speed'] * 0.3
        + df_r['win_rate']   * 10 * 0.2
    )
    df_r = df_r.sort_values('score', ascending=False).reset_index(drop=True)

    header = f"{'順位':<4} {'馬名':<18} {'直近速':<7} {'前走速':<7} {'勝率':<6} {'複勝率':<7} {'出走'}"
    print(header)
    print("-" * 65)
    for i, row in df_r.iterrows():
        mark = ['🥇', '🥈', '🥉'] + [f'{j+1}位' for j in range(3, 20)]
        print(
            f"{mark[i]:<4} {row['horse']:<18} "
            f"{row['avg_speed']:>5.1f}  "
            f"{row['last_speed']:>5.1f}  "
            f"{row['win_rate']:>5.1%} "
            f"{row['top3_rate']:>6.1%} "
            f"{int(row['races']):>4}走"
        )


# ── メイン ───────────────────────────────────────────────

def main() -> None:
    parser = argparse.ArgumentParser(description='今日の競馬予想（ローカル実行）')
    parser.add_argument('--csv',  default='keiba_2021_2026.csv',
                        help='学習データCSVのパス')
    parser.add_argument('--date', type=int, default=260510,
                        help='予測対象日付（例: 260510）')
    parser.add_argument('--iter', type=int, default=50,
                        help='学習イテレーション数')
    args = parser.parse_args()

    # ── データ読込 ──
    print(f"📂 データ読込: {args.csv}")
    try:
        df = pd.read_csv(args.csv)
    except FileNotFoundError:
        print(f"❌ ファイルが見つかりません: {args.csv}")
        print("   keiba_data_pipeline.py でデータを取得してからお試しください。")
        sys.exit(1)

    print(f"   {len(df):,}行 / {df['horse_name'].nunique():,}頭 読込完了")

    # ── 学習/テスト分割 ──
    df_train = df[df['year'] <= 2025].copy()
    df_test  = df[df['year'] == 2026].copy()
    print(f"   学習: {len(df_train):,}行  テスト(2026): {len(df_test):,}行")

    # 欠損補完
    for col in FEATURES:
        df_train[col] = df_train[col].fillna(df_train[col].median())
        df_test[col]  = df_test[col].fillna(df_train[col].median())

    # ── 正規化 ──
    scaler = StandardScaler()
    df_train_sc = df_train.copy()
    df_test_sc  = df_test.copy()
    df_train_sc[FEATURES] = scaler.fit_transform(df_train[FEATURES])
    df_test_sc[FEATURES]  = scaler.transform(df_test[FEATURES])

    # ── モデル学習 ──
    print(f"\n🔧 Plackett-Luceモデル学習中（{args.iter}イテレーション）...")
    beta = train_pl(df_train_sc, FEATURES, n_iter=args.iter)

    print("\n📈 学習済みβ係数（影響度順）:")
    for f, b in sorted(zip(FEATURES, beta), key=lambda x: abs(x[1]), reverse=True):
        bar = '█' * int(abs(b) * 10) + ('▶' if b > 0 else '◀')
        print(f"  {f:<20}: {b:+.4f}  {bar}")

    # ── 今日の予測 ──
    target_date = args.date
    print(f"\n🏇 本日の予測結果（{str(target_date)[:2]}年"
          f"{str(target_date)[2:4]}月{str(target_date)[4:]}日）")
    print("=" * 65)

    df_show = predict_races(df_test_sc, df_test, FEATURES, beta, target_date)

    if df_show.empty:
        print(f"⚠️  date={target_date} のデータが見つかりません。")
        print(f"   データ内の直近日付: "
              f"{sorted(df[df['year']==2026]['date'].unique())[-5:]}")
    else:
        total_kelly = 0
        for (venue, race_no), g in df_show.groupby(['venue', 'race_no']):
            top = g[g['pred_rank'] == 1].iloc[0]
            odds = top['odds_win']
            bet  = kelly_bet(top['win_prob'], odds)
            total_kelly += bet
            print(
                f"【{venue} {int(race_no):2d}R】"
                f" {top['horse_name']:<16}"
                f" オッズ:{odds:5.1f}倍"
                f" 予測勝率:{top['win_prob']:5.1%}"
                f" Kelly推奨:{bet:4d}円"
            )
        print(f"\n  合計推奨ベット額: {total_kelly:,}円（資金10,000円想定）")

    # ── NHKマイルカップ評価 ──
    eval_nhk(df)

    # ── 直近週の精度確認 ──
    dates_2026 = sorted(df[df['year'] == 2026]['date'].unique())
    prev_dates = [d for d in dates_2026 if d < target_date]
    if prev_dates:
        prev_date = prev_dates[-1]
        print(f"\n📊 前回（{prev_date}）の予測精度チェック")
        print("-" * 50)
        df_prev = predict_races(df_test_sc, df_test, FEATURES, beta, prev_date)
        if not df_prev.empty:
            hits = total_r = 0
            for (_, _), g in df_prev.groupby(['venue', 'race_no']):
                top = g[g['pred_rank'] == 1].iloc[0]
                hit = top['finish_pos'] == 1
                if hit:
                    hits += 1
                total_r += 1
                print(f"  {'✅' if hit else '❌'} "
                      f"{int(g['race_no'].iloc[0]):2d}R {top['horse_name']}"
                      f" → 実際{int(top['finish_pos'])}着")
            if total_r:
                print(f"  的中率: {hits}/{total_r} = {hits/total_r:.1%}")


if __name__ == '__main__':
    main()
