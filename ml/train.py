"""Train the India-market used-car estimator from the project root."""
import json

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

from ml.preprocessing import CATEGORICAL, FEATURES, NUMERIC, _number, clean


def build():
    prep = ColumnTransformer([
        ("num", Pipeline([("fill", SimpleImputer(strategy="median"))]), NUMERIC),
        ("cat", Pipeline([("fill", SimpleImputer(strategy="most_frequent")),
                          ("onehot", OneHotEncoder(handle_unknown="infrequent_if_exist", min_frequency=5))]),
         CATEGORICAL),
    ])
    forest = RandomForestRegressor(n_estimators=200, min_samples_leaf=3, max_features=0.5,
                                   random_state=42, n_jobs=-1)
    return TransformedTargetRegressor(
        Pipeline([("prep", prep), ("model", forest)]),
        func=np.log1p,
        inverse_func=np.expm1,
    )


def _strip_make(name, brand):
    if pd.isna(name):
        return name
    value = " ".join(str(name).split())
    prefixes = [str(brand).strip(), str(brand).strip().split()[0]]
    for prefix in dict.fromkeys(prefixes):
        if value.casefold().startswith(f"{prefix.casefold()} "):
            return " ".join(value[len(prefix):].split())
    return value


def main():
    source = pd.read_csv("dataset/used_cars_india_2025.csv", low_memory=False)
    brand_label = source["brand"].astype("string").str.strip()
    brand = brand_label.str.casefold()
    maruti = brand.isin(["maruti", "maruti suzuki"])
    brand_label = brand_label.mask(maruti, "Maruti Suzuki")
    brand = brand.mask(brand == "maruti", "maruti suzuki")
    model_label = pd.Series(
        [_strip_make(name, make) for name, make in zip(source["model"], brand_label)],
        index=source.index,
        dtype="string",
    )
    data = pd.DataFrame({
        "brand_label": brand_label,
        "model_label": model_label,
        "city_label": source["city"].astype("string").str.strip(),
        "brand": brand,
        "model": model_label.str.casefold(),
        "model_year": pd.to_numeric(source["manufacturing_year"], errors="coerce"),
        "km_driven": _number(source["km_driven"]),
        "number_of_owners": pd.to_numeric(source["number_of_owners"], errors="coerce"),
        "fuel_type": source["fuel_type"].astype("string").str.strip().str.casefold(),
        "transmission": source["transmission_type"].astype("string").str.strip().str.casefold(),
        "city": source["city"].astype("string").str.strip().str.casefold(),
        "price": _number(source["price"]),
    })
    valid = (
        data["model_year"].between(2003, 2025)
        & data["km_driven"].between(0, 1_000_000)
        & data["number_of_owners"].between(1, 6)
        & data["price"].between(15_000, 100_000_000)
        & data[CATEGORICAL].notna().all(axis=1)
        & data[CATEGORICAL].ne("").all(axis=1)
    )
    data = data.loc[valid].drop_duplicates(subset=FEATURES + ["price"]).reset_index(drop=True)
    if data.empty:
        raise ValueError("No valid Indian used-car listings remain after data cleaning.")

    X, y = clean(data[FEATURES]), data["price"].astype(float)
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    pipe = build().fit(X_train, y_train)
    pred = pipe.predict(X_test)
    errors = np.abs(pred - y_test.to_numpy()) / y_test.to_numpy()
    mse = mean_squared_error(y_test, pred)

    sample_idx = np.random.RandomState(42).choice(len(X_test), min(1000, len(X_test)), replace=False)
    importance = permutation_importance(
        pipe, X_test.iloc[sample_idx], y_test.iloc[sample_idx],
        n_repeats=3, random_state=42, scoring="neg_mean_absolute_error", n_jobs=1,
    )
    order = np.argsort(importance.importances_mean)[::-1][:8]
    scatter_idx = np.random.RandomState(1).choice(len(y_test), min(200, len(y_test)), replace=False)

    brand_labels = data.groupby("brand")["brand_label"].agg(lambda values: values.mode().iloc[0]).to_dict()
    models_by_brand = {}
    for brand, group in data.groupby("brand"):
        model_counts = group["model"].value_counts()
        model_labels = group.drop_duplicates("model").set_index("model")["model_label"].to_dict()
        supported = [model_labels[name] for name, count in model_counts.items() if count >= 5]
        if supported:
            models_by_brand[brand_labels[brand]] = sorted(set(supported), key=str.casefold)

    city_labels = data.groupby("city")["city_label"].agg(lambda values: values.mode().iloc[0]).to_dict()
    top_city_keys = data["city"].value_counts().head(100).index
    metrics = {
        "best": "Random Forest",
        "results": [{
            "model": "Random Forest",
            "r2": float(r2_score(y_test, pred)),
            "mae": float(mean_absolute_error(y_test, pred)),
            "mse": float(mse),
            "rmse": float(np.sqrt(mse)),
        }],
        "typical_error_pct": float(np.median(errors) * 100),
        "range_error_pct": float(np.quantile(errors, 0.8) * 100),
        "importance": [[FEATURES[index], float(importance.importances_mean[index])] for index in order],
        "scatter": [[float(y_test.iloc[index]), float(pred[index])] for index in scatter_idx],
        "models_by_brand": models_by_brand,
        "fuels": sorted(data["fuel_type"].unique().tolist()),
        "transmissions": sorted(data["transmission"].unique().tolist()),
        "owners": sorted(data["number_of_owners"].astype(int).unique().tolist()),
        "cities": [city_labels[city] for city in top_city_keys],
        "listings": int(len(data)),
        "year_min": int(data["model_year"].min()),
        "year_max": int(data["model_year"].max()),
        "sklearn_version": sklearn.__version__,
    }
    joblib.dump(pipe, "models/car_price_pipeline.joblib", compress=3)
    with open("models/metrics.json", "w", encoding="utf-8") as file:
        json.dump(metrics, file, indent=2)
    model_count = sum(len(models) for models in models_by_brand.values())
    print("Trained rows:", len(data), "| brands:", len(models_by_brand), "| models:", model_count,
          "| years:", metrics["year_min"], "-", metrics["year_max"],
          "| R²:", round(metrics["results"][0]["r2"], 3),
          "| 80th percentile error %:", round(metrics["range_error_pct"], 1))


if __name__ == "__main__":
    main()
