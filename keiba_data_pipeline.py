"""
============================================================
 競馬データ収集・前処理パイプライン
 データソース: netkeiba.com (https://db.netkeiba.com)
============================================================

【必要ライブラリのインストール】
    pip install requests beautifulsoup4 pandas numpy lxml

【使い方】
    python keiba_data_pipeline.py

【注意事項】
- 個人の学習・研究目的の利用に限ります
- netkeiba の利用規約を必ず遵守してください
- サーバー負荷軽減のため、アクセス間隔を必ず確保します（デフォルト1.5秒）
- スクレイピング禁止の場合は中断してください

【出力ファイル】（keiba_data/ フォルダに保存）
- keiba_YYYY_学習用.csv  → 予測ツールの「過去レースデータ」欄に貼り付け
- keiba_YYYY_予測用.csv  → 予測ツールの「予測対象レース」欄に貼り付け
============================================================
"""

import requests
from bs4 import BeautifulSoup
import pandas as pd
import numpy as np
import time
import re
import os
from datetime import datetime, timedelta

# ==================== 設定 ====================

SLEEP_SEC   = 1.5          # リクエスト間隔（秒）— 短くしないこと
OUTPUT_DIR  = "keiba_data" # 出力先フォルダ
TARGET_YEAR = 2024         # ← 取得したい年
TARGET_MONTHS = [1, 2, 3]  # ← 取得したい月（例: [4,5,6] なら4〜6月）

# JRA 競馬場コード（race_id の 5〜6 文字目）
VENUE_CODES = {
    '01':'札幌','02':'函館','03':'福島','04':'新潟',
    '05':'東京','06':'中山','07':'中京','08':'京都',
    '09':'阪神','10':'小倉'
}

# 距離×馬場別の基準タイム（秒）— 平均的な1着タイムを元に設定
BASE_TIMES = {
    ('芝',1200):71.0, ('芝',1400):83.5, ('芝',1600):96.0,
    ('芝',1800):108.5,('芝',2000):121.0,('芝',2200):134.0,
    ('芝',2400):146.5,('芝',2500):153.0,('芝',3000):185.0,
    ('芝',3200):198.0,('芝',3600):225.0,
    ('ダ',1000):61.5, ('ダ',1150):70.5, ('ダ',1200):73.0,
    ('ダ',1400):86.0, ('ダ',1600):99.0, ('ダ',1700):105.0,
    ('ダ',1800):112.0,('ダ',2100):131.0,('ダ',2500):158.0,
}

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/121.0.0.0 Safari/537.36"
    )
}

os.makedirs(OUTPUT_DIR, exist_ok=True)


# ==================== ユーティリティ ====================

def safe_get(url: str, retries: int = 3) -> requests.Response | None:
    """リトライ付き HTTP GET"""
    for attempt in range(retries):
        try:
            res = requests.get(url, headers=HEADERS, timeout=15)
            res.encoding = 'EUC-JP'
            time.sleep(SLEEP_SEC)
            return res
        except Exception as e:
            print(f"    リトライ {attempt+1}/{retries}: {e}")
            time.sleep(SLEEP_SEC * 2)
    return None


def time_str_to_sec(s: str) -> float | None:
    """'1:34.5' → 94.5 秒"""
    s = str(s).strip()
    try:
        if ':' in s:
            m, sec = s.split(':')
            return float(m) * 60 + float(sec)
        return float(s)
    except:
        return None


# ==================== Step 1: レースID取得 ====================

def get_kaisai_dates(year: int, month: int) -> list[str]:
    """
    指定年月の開催日一覧を取得（YYYYMMDD 形式のリスト）
    URL例: https://race.netkeiba.com/top/calendar.html?year=2024&month=4
    """
    url = f"https://race.netkeiba.com/top/calendar.html?year={year}&month={month}"
    res = safe_get(url)
    if not res:
        return []

    soup = BeautifulSoup(res.text, 'lxml')
    dates = []

    # カレンダーのリンクから開催日を抽出
    for a in soup.find_all('a', href=re.compile(r'kaisai_date=(\d{8})')):
        m = re.search(r'kaisai_date=(\d{8})', a['href'])
        if m:
            dates.append(m.group(1))

    return list(set(dates))


def get_race_ids_for_date(kaisai_date: str) -> list[str]:
    """
    特定開催日のレースID一覧を取得
    URL例: https://race.netkeiba.com/top/race_list.html?kaisai_date=20240406
    """
    url = f"https://race.netkeiba.com/top/race_list.html?kaisai_date={kaisai_date}"
    res = safe_get(url)
    if not res:
        return []

    soup = BeautifulSoup(res.text, 'lxml')
    ids = []

    for a in soup.find_all('a', href=re.compile(r'/race/\d{12}')):
        m = re.search(r'/race/(\d{12})', a['href'])
        if m:
            ids.append(m.group(1))

    return list(set(ids))


# ==================== Step 2: レース結果スクレイピング ====================

def scrape_race(race_id: str) -> list[dict] | None:
    """
    1レース分の全出走馬データをスクレイピングして返す

    取得項目:
        race_id, horse_name, finish_position,
        speed_index（スピード指数）, jockey（騎手名）,
        kinryo（斤量）, odds（単勝オッズ）,
        surface（芝/ダ）, distance, condition（馬場状態）, date
    """
    url = f"https://db.netkeiba.com/race/{race_id}/"
    res = safe_get(url)
    if not res:
        return None

    soup = BeautifulSoup(res.text, 'lxml')

    # ── レース概要の取得 ──
    intro = soup.find('div', class_='data_intro')
    if not intro:
        return None

    info_text = intro.get_text(' ', strip=True)

    # 距離・馬場（例: "芝1600m" "ダ1200m"）
    dm = re.search(r'([芝ダ障])(\d{3,4})m', info_text)
    if not dm:
        return None
    surface_raw = dm.group(1)
    surface = '芝' if surface_raw == '芝' else 'ダ'
    distance = int(dm.group(2))

    # 馬場状態（良/稍重/重/不良）
    cond_m = re.search(r'(良|稍重|重|不良)', info_text)
    condition = cond_m.group(1) if cond_m else '良'

    # 開催日（race_id 先頭8文字から推定: YYYYMMDD ではなく YYYYVVKK なので別途）
    # race_id: YYYY(4) + venue(2) + kai(2) + day(2) + race(2)
    # → 開催日は出走表ページから取得するが、簡易的に race_id を日付IDとして使用
    date_str = race_id[:8]  # YYYYVVKK（開催基準ID として使用）

    # ── 結果テーブルの取得 ──
    table = soup.find('table', class_='race_table_01')
    if not table:
        return None

    rows = table.find_all('tr')[1:]  # ヘッダー行を除く

    results = []
    for tr in rows:
        tds = tr.find_all('td')
        if len(tds) < 13:
            continue

        try:
            # 着順
            pos_text = tds[0].get_text(strip=True)
            if not re.match(r'^\d+$', pos_text):
                continue  # 除外・中止などをスキップ
            finish_pos = int(pos_text)

            # 馬名
            horse_name = tds[3].get_text(strip=True)

            # 斤量
            try:
                kinryo = float(tds[5].get_text(strip=True))
            except:
                kinryo = 55.0

            # 騎手名
            jockey = tds[6].get_text(strip=True)

            # タイム
            time_sec = time_str_to_sec(tds[7].get_text(strip=True))

            # 単勝オッズ
            try:
                odds_col = tds[12].get_text(strip=True)
                odds = float(odds_col)
            except:
                odds = 0.0

            # 馬体重・増減（例: "486(-4)"）
            weight_text = tds[14].get_text(strip=True) if len(tds) > 14 else ''
            wm = re.search(r'(\d+)\(([+-]?\d+)\)', weight_text)
            horse_weight = int(wm.group(1)) if wm else None

            # スピード指数の計算
            speed_idx = compute_speed_index(time_sec, distance, surface, condition)

            results.append({
                'race_id':        race_id,
                'horse_name':     horse_name,
                'finish_position': finish_pos,
                'odds':           odds,
                'kinryo':         kinryo,
                '_jockey':        jockey,
                '_surface':       surface,
                '_distance':      distance,
                '_condition':     condition,
                '_date_id':       date_str,   # 開催基準ID（前走計算用）
                '_speed_raw':     speed_idx,
                '_time_sec':      time_sec,
                '_horse_weight':  horse_weight,
            })

        except Exception:
            continue

    return results if results else None


# ==================== Step 3: 特徴量エンジニアリング ====================

def compute_speed_index(
    time_sec: float | None,
    distance: int,
    surface: str,
    condition: str,
) -> float:
    """
    スピード指数 = 100 × (基準タイム / 実タイム)
    馬場状態補正（稍重：+0.5%、重：+1.5%、不良：+3%）を加味

    基準タイム（BASE_TIMES）は平均的な1着タイムを基準とするため、
    指数=100 付近が「平均的な強さ」を意味する。
    実際は独自の補正係数（斤量、コース補正等）の追加が望ましい。
    """
    if not time_sec or time_sec <= 0:
        return 85.0

    key = (surface, distance)
    base = BASE_TIMES.get(key)

    if base is None:
        # 最近傍距離で補間
        candidates = {k: v for k, v in BASE_TIMES.items() if k[0] == surface}
        if not candidates:
            return 85.0
        closest_key = min(candidates, key=lambda k: abs(k[1] - distance))
        base = candidates[closest_key] * (distance / closest_key[1])

    # 馬場状態補正
    adj = {'良': 0, '稍重': 0.005, '重': 0.015, '不良': 0.03}.get(condition, 0)
    adjusted_base = base * (1 + adj)

    raw_index = 100.0 * (adjusted_base / time_sec)
    return round(float(np.clip(raw_index, 60, 130)), 1)


def add_rest_days(df: pd.DataFrame) -> pd.DataFrame:
    """
    馬ごとに前走からの経過日数を計算する

    race_id の先頭8文字（YYYYVVKK）を出走基準IDとして使い、
    同一馬の連続出走間の差分を日数として近似する。

    ※ 厳密な日付は出馬表ページから取得すると精度が上がる
    """
    df = df.copy()
    df['_date_id'] = df['_date_id'].astype(str)

    # 馬ごとに race_id 昇順でソートし、前のレースとの差を計算
    df = df.sort_values(['horse_name', 'race_id'])
    df['_prev_race'] = df.groupby('horse_name')['race_id'].shift(1)

    # race_id の差 × 係数で日数を近似（同場・同開催は7日間隔が多い）
    # 実際にはカレンダーとの照合が精確だが、ここでは簡易近似
    df['_kai_diff'] = (
        df['race_id'].str[:8].astype(int) -
        df['_prev_race'].fillna(df['race_id'].str[:8]).astype(int)
    )

    # 開催基準IDの差が0→連闘（7日）、1差→中1週（14日）など近似
    # ここでは固定日数マップの代わりに一般的な間隔を使用
    def approx_days(row):
        if pd.isna(row['_prev_race']):
            return 21  # デビュー戦扱い
        diff = abs(row['_kai_diff'])
        if diff == 0:
            return 7    # 同一開催内（連闘相当）
        elif diff <= 2:
            return 14
        elif diff <= 5:
            return 21
        elif diff <= 10:
            return 28
        else:
            return 60
    
    df['rest_days'] = df.apply(approx_days, axis=1)
    return df


def add_jockey_winrate(df: pd.DataFrame) -> pd.DataFrame:
    """
    データセット内の騎手別勝率を計算して付与する

    ⚠️ 注意：本来は「予測時点より過去のデータのみ」で計算すべき。
    ここでは全データを使った事後計算（バックテスト用途向け）。
    """
    df = df.copy()
    jockey_stats = (
        df.groupby('_jockey')
          .agg(races=('finish_position', 'count'),
               wins=('finish_position', lambda x: (x == 1).sum()))
          .reset_index()
    )
    jockey_stats['jockey_winrate'] = (
        jockey_stats['wins'] / jockey_stats['races'].clip(lower=1)
    ).round(3)

    df = df.merge(jockey_stats[['_jockey', 'jockey_winrate']], on='_jockey', how='left')
    df['jockey_winrate'] = df['jockey_winrate'].fillna(0.05)
    return df


def add_surface_score(df: pd.DataFrame) -> pd.DataFrame:
    """
    各馬の馬場適性スコア = 
        その馬のその馬場での平均スピード指数 ÷ 全馬の同馬場平均スピード指数

    スコア > 1.0 → 平均より得意
    スコア < 1.0 → 平均より苦手
    """
    df = df.copy()

    # 馬場別の全馬平均スピード指数
    overall_avg = (
        df.groupby('_surface')['_speed_raw'].mean().rename('_global_avg')
    )
    # 馬×馬場別の平均スピード指数
    horse_avg = (
        df.groupby(['horse_name', '_surface'])['_speed_raw'].mean()
          .rename('_horse_avg').reset_index()
    )

    df = df.merge(horse_avg, on=['horse_name', '_surface'], how='left')
    df = df.merge(overall_avg, on='_surface', how='left')

    df['surface_score'] = (df['_horse_avg'] / df['_global_avg']).round(3)
    df['surface_score'] = df['surface_score'].clip(0.5, 1.3).fillna(0.75)

    return df


def add_weight_diff(df: pd.DataFrame) -> pd.DataFrame:
    """
    斤量偏差 = 実際の斤量 - 基準斤量（55.0kg）

    実際には性別・年齢別の基準斤量と比較すべきだが、
    ここでは55kgを一般的な基準として使用する。
    """
    df = df.copy()
    df['weight_diff'] = (df['kinryo'] - 55.0).round(1)
    return df


# ==================== Step 4: CSVとして保存 ====================

def finalize_and_save(df: pd.DataFrame, tag: str) -> tuple[pd.DataFrame, pd.DataFrame]:
    """
    特徴量を計算し、学習用・予測用CSVを出力する

    Returns:
        (df_train, df_predict)
    """
    print("\n[特徴量エンジニアリング]")
    print("  → 前走間隔を計算中...")
    df = add_rest_days(df)

    print("  → 騎手勝率を計算中...")
    df = add_jockey_winrate(df)

    print("  → 馬場適性スコアを計算中...")
    df = add_surface_score(df)

    print("  → 斤量偏差を計算中...")
    df = add_weight_diff(df)

    # スピード指数を最終確定（生データから）
    df['speed_index'] = df['_speed_raw']

    # 出力カラムを選択
    output_cols = [
        'race_id', 'horse_name',
        'speed_index', 'jockey_winrate', 'weight_diff',
        'surface_score', 'rest_days',
        'finish_position', 'odds'
    ]
    df_out = df[output_cols].dropna(subset=['odds', 'speed_index'])
    df_out = df_out[df_out['odds'] > 0].copy()

    # データ型の整理
    df_out['speed_index']    = df_out['speed_index'].round(1)
    df_out['jockey_winrate'] = df_out['jockey_winrate'].round(3)
    df_out['weight_diff']    = df_out['weight_diff'].round(1)
    df_out['surface_score']  = df_out['surface_score'].round(3)
    df_out['rest_days']      = df_out['rest_days'].fillna(21).astype(int)
    df_out['odds']           = df_out['odds'].round(1)

    # 最新1レースを予測用として分離
    latest_race_id = df_out['race_id'].max()
    df_train   = df_out[df_out['race_id'] < latest_race_id].copy()
    df_predict = df_out[df_out['race_id'] == latest_race_id][
        ['horse_name', 'speed_index', 'jockey_winrate',
         'weight_diff', 'surface_score', 'rest_days', 'odds']
    ].copy()

    # ファイル保存
    all_path  = os.path.join(OUTPUT_DIR, f"keiba_{tag}_全データ.csv")
    train_path = os.path.join(OUTPUT_DIR, f"keiba_{tag}_学習用.csv")
    pred_path  = os.path.join(OUTPUT_DIR, f"keiba_{tag}_予測用.csv")

    df_out.to_csv(all_path,   index=False, encoding='utf-8-sig')
    df_train.to_csv(train_path, index=False, encoding='utf-8-sig')
    df_predict.to_csv(pred_path, index=False, encoding='utf-8-sig')

    print(f"\n保存完了:")
    print(f"  全データ  → {all_path}  ({len(df_out)}行)")
    print(f"  学習用    → {train_path}  ({len(df_train)}行)")
    print(f"  予測用    → {pred_path}  ({len(df_predict)}行)")

    return df_train, df_predict


# ==================== メイン処理 ====================

def main():
    year   = TARGET_YEAR
    months = TARGET_MONTHS
    tag    = f"{year}_{'_'.join(str(m) for m in months)}月"

    print("=" * 55)
    print(f" 競馬データ収集パイプライン")
    print(f" 対象: {year}年 {months}月")
    print("=" * 55)

    # ── Phase 1: 開催日 → レースID の収集 ──
    print("\n[Phase 1] 開催日・レースIDを収集中...")
    all_race_ids = []

    for month in months:
        print(f"  {year}/{month:02d} カレンダーを取得...", end='', flush=True)
        dates = get_kaisai_dates(year, month)
        print(f" {len(dates)}日")

        for d in dates:
            ids = get_race_ids_for_date(d)
            all_race_ids.extend(ids)
            print(f"    {d}: {len(ids)}レース")

    all_race_ids = list(set(all_race_ids))
    print(f"\n合計 {len(all_race_ids)} レース")

    if not all_race_ids:
        print("レースIDを取得できませんでした。ネットワーク接続を確認してください。")
        return

    # ── Phase 2: レース結果のスクレイピング ──
    print("\n[Phase 2] レース結果をスクレイピング中...")
    all_rows = []

    for i, race_id in enumerate(sorted(all_race_ids)):
        print(f"  [{i+1:3d}/{len(all_race_ids)}] {race_id} ...", end='', flush=True)
        rows = scrape_race(race_id)
        if rows:
            all_rows.extend(rows)
            print(f" {len(rows)}頭")
        else:
            print(" スキップ")

    if not all_rows:
        print("データを取得できませんでした。")
        return

    df = pd.DataFrame(all_rows)
    print(f"\n取得完了: {len(df)}行 ({df['race_id'].nunique()}レース, {df['horse_name'].nunique()}頭)")

    # ── Phase 3: 特徴量計算 & 保存 ──
    df_train, df_predict = finalize_and_save(df, tag)

    # ── Phase 4: サマリー表示 ──
    print("\n" + "=" * 55)
    print(" 学習用データ（先頭5行）")
    print("=" * 55)
    print(df_train.head().to_string(index=False))

    print("\n" + "=" * 55)
    print(" 予測用レース（最新レース）")
    print("=" * 55)
    print(df_predict.to_string(index=False))

    print("""
============================================================
 完了！次のステップ:
 1. keiba_data/ フォルダの CSV ファイルを開く
 2. 「学習用.csv」の内容をコピー
    → 予測ツールの「過去レースデータ」欄に貼り付け
 3. 「予測用.csv」の内容をコピー
    → 予測ツールの「予測対象レース」欄に貼り付け
 4. 「学習・予測を実行する」をクリック
============================================================
""")


if __name__ == "__main__":
    main()
