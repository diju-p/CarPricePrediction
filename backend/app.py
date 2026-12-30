"""Run from the project root:  python -m backend.app"""
import json
import os
from pathlib import Path

import joblib
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

from ml.preprocessing import clean

ROOT = Path(__file__).resolve().parent.parent
app = Flask(__name__, static_folder=str(ROOT / "frontend"), static_url_path="")
CORS(app, origins=os.getenv("ALLOWED_ORIGINS", "*").split(","))
model = joblib.load(ROOT / "models" / "car_price_pipeline.joblib")
META = json.loads((ROOT / "models" / "metrics.json").read_text(encoding="utf-8"))


def validate(data):
    """Return (row, None) or (None, error message)."""
    if not isinstance(data, dict):
        return None, "Send the car details as a JSON object."
    brand, name = data.get("brand"), data.get("model")
    if not isinstance(brand, str) or brand not in META["models_by_brand"]:
        return None, "Choose a brand from the list."
    if not isinstance(name, str) or name not in META["models_by_brand"][brand]:
        return None, "Choose a model from the list."
    choices = {"fuel_type": META["fuels"], "transmission": META["transmissions"]}
    for key, allowed in choices.items():
        if data.get(key) not in allowed:
            return None, f"Choose a valid {key.replace('_', ' ')}."
    city = data.get("city")
    if not isinstance(city, str) or not city.strip() or len(city.strip()) > 80:
        return None, "Enter a valid city."

    ranges = {"model_year": (META["year_min"], 2026), "km_driven": (0, 1_000_000),
              "number_of_owners": (1, 6)}
    nums = {}
    for key, (low, high) in ranges.items():
        try:
            nums[key] = float(data.get(key))
        except (TypeError, ValueError):
            return None, f"Enter a number for {key.replace('_', ' ')}."
        if not low <= nums[key] <= high:
            return None, f"{key.replace('_', ' ').capitalize()} must be between {low} and {high}."
        if key in {"model_year", "number_of_owners"} and not nums[key].is_integer():
            return None, f"{key.replace('_', ' ').capitalize()} must be a whole number."

    return {
        "brand": brand,
        "model": name,
        "model_year": int(nums["model_year"]),
        "km_driven": nums["km_driven"],
        "number_of_owners": int(nums["number_of_owners"]),
        "fuel_type": data["fuel_type"],
        "transmission": data["transmission"],
        "city": city.strip(),
    }, None


@app.get("/")
def home():
    return app.send_static_file("index.html")


@app.get("/meta")
def meta():
    return jsonify(META)


@app.post("/predict")
def predict():
    row, error = validate(request.get_json(silent=True))
    if error:
        return jsonify(error=error), 400
    price = float(model.predict(clean(pd.DataFrame([row])))[0])
    spread = price * META["range_error_pct"] / 100
    return jsonify(price=round(price), low=round(max(0, price - spread)),
                   high=round(price + spread), currency="INR",
                   extrapolated=row["model_year"] > META["year_max"],
                   training_year_max=META["year_max"])


@app.errorhandler(Exception)
def failed(error):
    if isinstance(error, HTTPException):
        return jsonify(error=error.description), error.code
    app.logger.exception(error)
    return jsonify(error="The server could not make a prediction. Check the server log."), 500


if __name__ == "__main__":
    app.run(port=int(os.getenv("PORT", 5000)), debug=os.getenv("FLASK_DEBUG") == "1")
