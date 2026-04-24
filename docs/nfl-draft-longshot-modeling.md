# NFL Draft Longshot Betting Workflow (XGBoost + CatBoost)

This guide shows how to build a **probability edge workflow** for NFL Draft props (especially longshots) with XGBoost and CatBoost.

## Objective

Find props where your model probability implies higher fair odds than the sportsbook price.

- `model_prob` = predicted probability of outcome
- `market_prob` = implied probability from betting odds
- `edge = model_prob - market_prob`
- Longshot candidates typically have positive edge at lower market probabilities.

## Data to collect

For each historical draft and prop market snapshot:

- Player profile: position, age, school, production metrics, athletic testing, injuries
- Consensus signals: mock draft rank, big board rank, media dispersion
- Team context: draft picks, team needs, positional spend, coaching/GM tendencies
- Market context: opening odds, movement, book-to-book disagreement, time to draft
- Label: whether outcome happened (binary for each prop)

## Modeling strategy

1. Train separate models by market type (e.g., first-round yes/no, over/under pick, first position drafted).
2. Use time-aware validation by draft year.
3. Calibrate probabilities (Platt/isotonic) after training.
4. Blend XGBoost and CatBoost to reduce variance.

## Edge and bet filtering

Use strict filters before considering a bet:

- minimum edge threshold (e.g., `>= 2.5%`)
- minimum expected value threshold
- stale line check (skip if line moved materially)
- liquidity/limits sanity check

## Bankroll note

Use conservative fractional Kelly (or flat stake) and cap exposure per market.

---

See `scripts/nfl_draft_longshot_model.py` for a starter CLI script.
