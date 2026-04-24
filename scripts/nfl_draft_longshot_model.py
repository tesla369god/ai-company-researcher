#!/usr/bin/env python3
"""Starter workflow for identifying NFL draft longshot prop edges.

Usage:
  python scripts/nfl_draft_longshot_model.py --csv data/draft_props.csv

The CSV should include:
- target column: `won` (0/1)
- American odds column: `odds_american`
- feature columns: numeric/categorical predictors used for modeling
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass
from typing import Iterable

import numpy as np
import pandas as pd
from catboost import CatBoostClassifier
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from xgboost import XGBClassifier


@dataclass
class ModelResult:
    name: str
    oof_pred: np.ndarray


def american_to_implied_prob(odds: pd.Series) -> pd.Series:
    """Convert American odds to implied probability, ignoring vig adjustment."""
    odds = odds.astype(float)
    positive = odds > 0
    implied = pd.Series(index=odds.index, dtype=float)
    implied[positive] = 100.0 / (odds[positive] + 100.0)
    implied[~positive] = (-odds[~positive]) / ((-odds[~positive]) + 100.0)
    return implied


def train_xgb(
    X: pd.DataFrame,
    y: pd.Series,
    groups: pd.Series,
    cat_cols: Iterable[str],
    num_cols: Iterable[str],
) -> ModelResult:
    pre = ColumnTransformer(
        transformers=[
            (
                "num",
                Pipeline([("imputer", SimpleImputer(strategy="median"))]),
                list(num_cols),
            ),
            (
                "cat",
                Pipeline(
                    [
                        ("imputer", SimpleImputer(strategy="most_frequent")),
                        ("onehot", OneHotEncoder(handle_unknown="ignore")),
                    ]
                ),
                list(cat_cols),
            ),
        ]
    )

    model = XGBClassifier(
        n_estimators=400,
        max_depth=4,
        learning_rate=0.03,
        subsample=0.9,
        colsample_bytree=0.8,
        eval_metric="logloss",
        random_state=42,
    )

    pipeline = Pipeline([("pre", pre), ("model", model)])
    cv = GroupKFold(n_splits=5)
    oof = np.zeros(len(X))

    for train_idx, valid_idx in cv.split(X, y, groups=groups):
        pipeline.fit(X.iloc[train_idx], y.iloc[train_idx])
        oof[valid_idx] = pipeline.predict_proba(X.iloc[valid_idx])[:, 1]

    return ModelResult(name="xgboost", oof_pred=oof)


def train_catboost(
    X: pd.DataFrame,
    y: pd.Series,
    groups: pd.Series,
    cat_cols: Iterable[str],
) -> ModelResult:
    cv = GroupKFold(n_splits=5)
    oof = np.zeros(len(X))

    for train_idx, valid_idx in cv.split(X, y, groups=groups):
        model = CatBoostClassifier(
            depth=6,
            learning_rate=0.03,
            loss_function="Logloss",
            eval_metric="AUC",
            n_estimators=600,
            verbose=False,
            random_seed=42,
        )
        model.fit(
            X.iloc[train_idx],
            y.iloc[train_idx],
            cat_features=[X.columns.get_loc(c) for c in cat_cols],
        )
        oof[valid_idx] = model.predict_proba(X.iloc[valid_idx])[:, 1]

    return ModelResult(name="catboost", oof_pred=oof)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv", required=True, help="Path to training CSV")
    parser.add_argument("--group-col", default="draft_year", help="Time group column")
    parser.add_argument("--target-col", default="won", help="Binary target column")
    parser.add_argument(
        "--odds-col", default="odds_american", help="American odds column"
    )
    parser.add_argument("--edge-threshold", type=float, default=0.025)
    args = parser.parse_args()

    df = pd.read_csv(args.csv)
    y = df[args.target_col].astype(int)
    groups = df[args.group_col]

    feature_cols = [c for c in df.columns if c not in {args.target_col}]
    X = df[feature_cols].copy()

    cat_cols = [c for c in X.columns if X[c].dtype == "object"]
    num_cols = [c for c in X.columns if c not in cat_cols]

    xgb_result = train_xgb(X, y, groups, cat_cols, num_cols)
    cat_result = train_catboost(X, y, groups, cat_cols)

    blend = 0.5 * xgb_result.oof_pred + 0.5 * cat_result.oof_pred
    implied = american_to_implied_prob(df[args.odds_col])
    edge = blend - implied

    metrics = {
        "xgb_auc": roc_auc_score(y, xgb_result.oof_pred),
        "cat_auc": roc_auc_score(y, cat_result.oof_pred),
        "blend_auc": roc_auc_score(y, blend),
        "blend_brier": brier_score_loss(y, blend),
    }

    out = df.copy()
    out["model_prob"] = blend
    out["market_prob"] = implied
    out["edge"] = edge

    longshots = out[(out["market_prob"] <= 0.25) & (out["edge"] >= args.edge_threshold)]
    longshots = longshots.sort_values("edge", ascending=False)

    print("Model metrics:")
    for k, v in metrics.items():
        print(f"  {k}: {v:.4f}")

    print("\nTop longshot candidates:")
    cols = [args.group_col, args.odds_col, "market_prob", "model_prob", "edge"]
    cols = [c for c in cols if c in longshots.columns]
    if longshots.empty:
        print("  None passed filters.")
    else:
        print(longshots[cols].head(15).to_string(index=False))


if __name__ == "__main__":
    main()
