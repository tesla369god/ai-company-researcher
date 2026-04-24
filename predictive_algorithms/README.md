# Predictive Algorithm Stack

This folder adds a curated predictive-modeling toolkit for Bettor.io-style forecasting, pricing, and staking workflows.

It does **not** vendor third-party source code into this repo. Instead, it provides:

- a pinned Python dependency file for production use;
- a GitHub manifest of top algorithm repositories;
- a script that can clone those repositories into `vendor/predictive_algorithms/` when you want local source copies;
- a lightweight betting-calculation engine for implied probability, no-vig pricing, EV, Kelly sizing, market blending, and risk haircuts.

## Recommended install

From the repo root:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -U pip wheel setuptools
pip install -r predictive_algorithms/requirements-predictive.txt
```

## Optional: clone upstream GitHub repositories

```bash
bash scripts/download_predictive_algorithms.sh
```

The clone script downloads source trees into `vendor/predictive_algorithms/`, which is ignored by git. This avoids committing large third-party repositories or mixing licenses directly into this project.

## Included model families

### Core tabular predictors
- scikit-learn
- XGBoost
- LightGBM
- CatBoost
- NGBoost
- Random forests / extra trees / linear models / calibration models

### Time-series and forecasting
- statsmodels
- sktime
- Darts
- StatsForecast
- MLForecast
- NeuralForecast
- GluonTS
- Prophet
- Chronos / TimesFM source references in the GitHub manifest

### AutoML / tuning / experiment governance
- Optuna
- FLAML
- AutoGluon
- MLflow

### Explainability and calibration
- SHAP
- InterpretML
- MAPIE
- conformal uncertainty wrappers

## Betting workflow fit

For sports betting, use these tools as an ensemble stack, not as a single hero model:

1. market-implied baseline;
2. sport-specific prior such as Elo, run-differential, xG, EPA, or player-usage model;
3. GBDT tabular model where historical feature tables exist;
4. time-series/sequence model only when real sequence data exists;
5. calibration and uncertainty layer;
6. EV / Kelly / portfolio and correlation controls.

No model creates edge by itself. The edge comes from calibrated probabilities, current market prices, clean timestamps, and disciplined no-bet filters.
