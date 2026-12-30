"""Cleaning shared by training and prediction for Indian used-car listings."""
import pandas as pd

NUMERIC = ["model_year", "km_driven", "number_of_owners"]
CATEGORICAL = ["brand", "model", "fuel_type", "transmission", "city"]
FEATURES = NUMERIC + CATEGORICAL


def _number(series):
    """Parse numeric values that may include currency symbols, commas, or units."""
    return pd.to_numeric(series.astype(str).str.replace(r"[^0-9.]", "", regex=True), errors="coerce")


def clean(raw):
    """Normalize India-market listing columns into model features."""
    df = raw[FEATURES].copy()
    for column in NUMERIC:
        df[column] = _number(df[column])
    for column in CATEGORICAL:
        df[column] = df[column].astype(str).str.strip().str.casefold()
    return df[FEATURES]
