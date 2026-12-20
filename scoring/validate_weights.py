"""Validate the learned weights on held-out points.

Usage (from the scoring directory):
    python validate_weights.py

Reads model/training_points.csv and does not write anything. For every split the
percentile tables and the weights are rebuilt from the training part only, so the
held-out part never influences the fit. Three checks per building profile:

1. 100 random 80/20 splits.
2. 5-fold cross-validation grouped by region (a region is never in both parts).
3. The same grouped check without the demografi_sosial dimension, because population
   appears in both the target and that dimension.
"""

import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import GroupKFold

from banguninaja_scoring import config
from banguninaja_scoring.model import QUANTILE_FEATURES, Model, dimension_values

POINTS_FILE = "model/training_points.csv"
RANDOM_SPLITS = 100
SEED = 42


def load_points() -> pd.DataFrame:
    frame = pd.read_csv(POINTS_FILE)
    usable = frame["pop_2km"].notna() & frame["hazard_multi"].notna() & (frame["pop_5km"] > 0)
    return frame[usable].reset_index(drop=True)


def build_model(frame: pd.DataFrame) -> Model:
    quantiles = {}
    for name in QUANTILE_FEATURES:
        values = pd.to_numeric(frame[name], errors="coerce").dropna().to_numpy()
        quantiles[name] = np.quantile(values, np.linspace(0, 1, 101))
    return Model(quantiles=quantiles, weights={}, meta={})


def dimension_matrix(model: Model, frame: pd.DataFrame, profile: str) -> np.ndarray:
    rows = frame.to_dict("records")
    return np.array([[dimension_values(model, row, profile)[code][0] for code in config.DIMENSIONS] for row in rows])


def target(frame: pd.DataFrame, profile: str) -> np.ndarray:
    return np.log1p(frame["pop_5km"].to_numpy() / (frame[f"competitors_5km_{profile}"].to_numpy() + 1))


def r_squared(actual: np.ndarray, predicted: np.ndarray) -> float:
    return 1 - ((actual - predicted) ** 2).sum() / ((actual - actual.mean()) ** 2).sum()


def held_out_r2(train: pd.DataFrame, test: pd.DataFrame, profile: str, columns=None) -> float:
    model = build_model(train)
    x_train, x_test = dimension_matrix(model, train, profile), dimension_matrix(model, test, profile)
    if columns is not None:
        x_train, x_test = x_train[:, columns], x_test[:, columns]
    regression = LinearRegression(positive=True).fit(x_train, target(train, profile))
    return r_squared(target(test, profile), regression.predict(x_test))


def main():
    frame = load_points()
    print(f"titik: {len(frame)}, wilayah: {frame['region'].nunique()}")
    without_demografi = [i for i, code in enumerate(config.DIMENSIONS) if code != "demografi_sosial"]
    print("profil | R2 latih | R2 uji acak 80/20 (rata-rata, sd) | R2 uji per wilayah (rata-rata, terendah) | tanpa demografi")
    for profile in config.PROFILES:
        model = build_model(frame)
        x, y = dimension_matrix(model, frame, profile), target(frame, profile)
        fitted = LinearRegression(positive=True).fit(x, y)
        r2_train = r_squared(y, fitted.predict(x))

        rng = np.random.default_rng(SEED)
        cut = int(0.8 * len(frame))
        random_scores = []
        for _ in range(RANDOM_SPLITS):
            order = rng.permutation(len(frame))
            random_scores.append(held_out_r2(frame.iloc[order[:cut]], frame.iloc[order[cut:]], profile))

        grouped, grouped_without = [], []
        for train_idx, test_idx in GroupKFold(5).split(frame, groups=frame["region"]):
            train, test = frame.iloc[train_idx], frame.iloc[test_idx]
            grouped.append(held_out_r2(train, test, profile))
            grouped_without.append(held_out_r2(train, test, profile, without_demografi))

        print(
            f"{profile:14s} {r2_train:.3f} | {np.mean(random_scores):.3f} +- {np.std(random_scores):.3f} | "
            f"{np.mean(grouped):.3f} (min {np.min(grouped):.3f}) | {np.mean(grouped_without):.3f}"
        )


if __name__ == "__main__":
    main()
