# 🏇 競馬レース予測システム

Plackett-Luce モデルを用いた統計的競馬予測パイプラインです。

## システム概要

```
netkeiba.com → スクレイピング → 特徴量計算 → Plackett-Luceモデル → 勝率予測 → Kelly基準ベット戦略
```

### 予測に使う特徴量

| 特徴量 | 説明 |
|---|---|
| スピード指数 | 実タイムを基準タイムで正規化した能力指数 |
| 騎手勝率 | 過去データから算出した条件別勝率 |
| 斤量偏差 | 基準斤量(55kg)からの差 |
| 馬場適性 | 馬ごとの芝・ダート別パフォーマンス |
| 前走間隔 | 前走からの休養日数（最適は14〜35日） |

### 統計モデル

**Plackett-Luce モデル**により、レース内の相対的な強さを最尤推定します。

$$P(\text{馬}i\text{が1着}) = \frac{\exp(\mathbf{x}_i^\top \hat{\boldsymbol{\beta}})}{\sum_{j=1}^{n} \exp(\mathbf{x}_j^\top \hat{\boldsymbol{\beta}})}$$

**ハーフKelly基準**で資金管理：

$$f^* = \frac{1}{2} \cdot \frac{p \cdot \text{odds} - 1}{\text{odds} - 1}$$

## セットアップ

### 1. リポジトリをクローン

```bash
git clone https://github.com/YOUR_USERNAME/keiba-predictor.git
cd keiba-predictor
```

### 2. 仮想環境の作成（推奨）

```bash
python -m venv venv

# Mac / Linux
source venv/bin/activate

# Windows
venv\Scripts\activate
```

### 3. ライブラリをインストール

```bash
pip install -r requirements.txt
```

## 使い方

### Step 1: データ収集

`keiba_data_pipeline.py` の先頭の設定を編集します。

```python
TARGET_YEAR   = 2024        # 取得したい年
TARGET_MONTHS = [4, 5, 6]  # 取得したい月
```

実行：

```bash
python keiba_data_pipeline.py
```

`keiba_data/` フォルダに CSV が生成されます。

```
keiba_data/
├── keiba_2024_4_5_6月_全データ.csv
├── keiba_2024_4_5_6月_学習用.csv    ← 予測ツール「過去レースデータ」欄へ
└── keiba_2024_4_5_6月_予測用.csv    ← 予測ツール「予測対象レース」欄へ
```

### Step 2: ブラウザで予測を実行

生成された CSV を [Claude の予測ツール](#) に貼り付けて実行します。

## CSV フォーマット

### 学習用（過去レースデータ）

```
race_id,horse_name,speed_index,jockey_winrate,weight_diff,surface_score,rest_days,finish_position,odds
R001,アルテミス,95,0.18,-1,0.9,21,1,3.5
...
```

### 予測用（次のレース出走馬）

```
horse_name,speed_index,jockey_winrate,weight_diff,surface_score,rest_days,odds
アルテミス,96,0.18,0,0.9,14,3.0
...
```

## プロジェクト構成

```
keiba-predictor/
├── README.md
├── requirements.txt
├── .gitignore
├── keiba_data_pipeline.py   # データ収集・前処理
└── keiba_data/              # 生成データ（.gitignore 対象）
```

## 注意事項

- **利用規約**: netkeiba の利用規約に従い、個人の学習・研究目的のみに使用してください
- **アクセス間隔**: `SLEEP_SEC = 1.5` 以上を維持し、サーバーに負荷をかけないでください
- **免責**: 本ツールによる投資判断の結果について、作者は一切の責任を負いません

## ライセンス

MIT License
