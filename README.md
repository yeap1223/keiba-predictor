# 🏇 競馬予測システム（Plackett-Luceモデル）

## 概要
JRA-VAN Data Lab.のデータを使った競馬予測システムです。

## 成績（2026年テスト）
- 単勝的中率：**46.5%**（ランダム比6.8倍）
- 回収率：**151.8%**
- 損益：**+58,160円**（1レース100円ベット）

## 使用データ
- 期間：2021〜2026年
- レース数：18,399レース
- 行数：251,706行

## 特徴量
| 特徴量 | β係数 | 説明 |
|--------|-------|------|
| speed_index | +0.7757 | スピード指数 |
| popularity | -0.3555 | 人気順位 |
| odds_win | -0.2035 | 単勝オッズ |
| jockey_winrate | +0.0706 | 騎手勝率 |
| kinryo | +0.0133 | 斤量 |
| weight_diff | -0.0075 | 馬体重増減 |

## 使い方
1. TARGET frontier JVでCSVをエクスポート
2. Google Driveに保存
3. Google Colabで`keiba_predictor.py`を実行

## 必要環境
- Google Colab
- JRA-VAN Data Lab.会員
- TARGET frontier JV
