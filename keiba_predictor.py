
import pandas as pd
import numpy as np
import unicodedata
from sklearn.preprocessing import StandardScaler
from google.colab import drive

drive.mount("/content/drive")

# ── データ読込 ──
df = pd.read_csv("/content/drive/MyDrive/keiba_2021_2026.csv")

# ── 特徴量 ──
FEATURES = ["speed_index","jockey_winrate","popularity",
            "kinryo","weight_diff","distance","odds_win"]

# ── 学習/テスト分割 ──
df_train = df[df["year"] <= 2025].copy()
df_test  = df[df["year"] == 2026].copy()

scaler = StandardScaler()
df_train[FEATURES] = scaler.fit_transform(df_train[FEATURES])
df_test[FEATURES]  = scaler.transform(df_test[FEATURES])

# ── Plackett-Luceモデル ──
def train_plackett_luce(df, features, n_iter=50, lr=0.005):
    X = df[features].values
    y = df["finish_pos"].values
    race_ids = df.groupby(["date","venue","race_no"]).ngroup().values
    beta = np.zeros(len(features))
    for iteration in range(n_iter):
        grad = np.zeros(len(features))
        for race_id in np.unique(race_ids):
            mask = race_ids == race_id
            X_race, y_race = X[mask], y[mask]
            if len(X_race) < 2: continue
            order = np.argsort(y_race)
            X_sorted = X_race[order]
            scores = X_sorted @ beta
            n = len(scores)
            for k in range(n - 1):
                exp_scores = np.exp(scores[k:] - scores[k:].max())
                sum_exp = exp_scores.sum()
                weights = exp_scores / sum_exp
                grad += X_sorted[k] - (X_sorted[k:] * weights[:,None]).sum(axis=0)
        beta += lr * grad / len(np.unique(race_ids))
        if (iteration+1) % 10 == 0:
            print(f"iter {iteration+1}/{n_iter}")
    return beta

beta = train_plackett_luce(df_train, FEATURES)

# ── 予測 ──
def predict_race(df_test, features, beta):
    results = []
    for (date, venue, race_no), group in df_test.groupby(["date","venue","race_no"]):
        X = group[features].values
        scores = X @ beta
        probs = np.exp(scores) / np.exp(scores).sum()
        group = group.copy()
        group["win_prob"] = probs
        group["pred_rank"] = (-probs).argsort().argsort() + 1
        results.append(group)
    return pd.concat(results)

df_pred = predict_race(df_test, FEATURES, beta)

# ── Kelly基準 ──
def kelly_bet(win_prob, odds, bankroll=10000, fraction=0.25):
    b = odds - 1
    f = max(0, min((b * win_prob - (1-win_prob)) / b, 0.1))
    return round(bankroll * f * fraction)

print("✅ 完了！")
