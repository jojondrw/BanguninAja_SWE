"""Evidence for the minimum score and the score bands shown in the app.

Scores the points in model/training_points.csv with the stored model and prints,
per building profile, the median, the share of points in each band, and the share
of points above the minimum that sit on physically risky land. Reads only.

    python score_bands.py
"""

import numpy as np
import pandas as pd

from banguninaja_scoring import config
from banguninaja_scoring.model import Model, score

LOW_BELOW, MINIMUM, HIGH_FROM = 35, 50, 65
PHYSICAL_STUDY_BELOW = 34


def summarize(model: Model, rows: list, profile: str) -> dict:
    results = [score(model, row, profile) for row in rows]
    overall = np.array([result["overall_score"] for result in results])
    physical = np.array([result["dimension_scores"][0]["value"] for result in results])
    has_high_flag = np.array([any(flag["severity"] == "high" for flag in result["risk_flags"]) for result in results])
    passed = overall >= MINIMUM
    return {
        "median": float(np.median(overall)),
        "low": 100 * float(np.mean(overall < LOW_BELOW)),
        "below_minimum": 100 * float(np.mean((overall >= LOW_BELOW) & ~passed)),
        "adequate": 100 * float(np.mean(passed & (overall < HIGH_FROM))),
        "high": 100 * float(np.mean(overall >= HIGH_FROM)),
        "needs_study": 100 * float(np.mean(physical[passed] < PHYSICAL_STUDY_BELOW)),
        "high_flag": 100 * float(np.mean(has_high_flag[passed])),
    }


def main():
    model = Model.load()
    frame = pd.read_csv(config.MODEL_PATH.parent / "training_points.csv")
    rows = frame.astype(object).where(frame.notna(), None).to_dict("records")
    print(f"{len(rows)} titik")
    print("profil | median | <35 | 35-49 | 50-64 | >=65 | lolos tapi fisik <34 | lolos tapi ada penanda tinggi")
    for profile in config.PROFILES:
        result = summarize(model, rows, profile)
        print(profile, f"{result['median']:.0f}", *(f"{result[key]:.0f}%" for key in list(result)[1:]), sep=" | ")


if __name__ == "__main__":
    main()
