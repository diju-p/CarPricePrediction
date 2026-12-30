# AutoWorth: Indian Used-Car Price Estimator

Flask and scikit-learn web app that estimates Indian used-car listing prices directly in rupees.

## Live demo

Try the deployed app: **[Indian Used-Car Price Estimator](https://carpriceprediction-lbsg.onrender.com/)**

The app runs on Render's free instance, which may take around 50 seconds to wake after being idle.

## Dataset

`dataset/used_cars_india_2025.csv` contains 57,480 Indian used-car listings with make, model, year, kilometres driven, fuel, transmission, owners, city, and asking price. The dataset is published as CC0 on [Kaggle](https://www.kaggle.com/datasets/shashi0dev/indian-used-car-listings-57480-clean-records). Prices are already in INR; no currency conversion or live exchange-rate service is used.

After cleaning and normalizing make-prefixed model names, the model uses 57,233 listings and offers 673 supported make/model combinations. The older `used_cars_india.csv` and original US `used_cars.csv` files are retained but are not used by this model.

## Validation (held-out 20%)

| Model | R² | MAE | RMSE |
|---|---:|---:|---:|
| Random Forest | 0.85 | ₹1,30,770 | ₹6,25,167 |

The estimate range uses the 80th-percentile absolute percentage error on held-out listings (24.5%). This is a broad guide, not a guarantee of an individual car's sale price.

## Project layout

```text
car-price-prediction/
├── backend/       Flask API and app entry point
├── dataset/       India training data and retained older source data
├── docs/          Project screenshots and documentation
├── frontend/      Browser UI served by Flask
├── ml/            Data preprocessing and model training
├── models/        Trained pipeline and evaluation metrics
├── README.md
└── requirements.txt
```


Flask serves both the backend and frontend. Training data includes listings through model year 2025. The form allows model year 2026, but 2026 estimates are extrapolated from 2025 data because the dataset contains no 2026 listings. Estimates use the selected city and are guides based on listed prices, not guaranteed sale prices.

The frontend retains its interactive 3D car showroom, estimate form, comparison history, and model performance charts. Change the car details and select **Predict price** to get an INR estimate.


## Limitations

The model learns listed asking prices, not confirmed transaction prices. The source data is not a live feed and ends at model year 2025; 2026 output is extrapolated. Vehicle condition and service history are not available as model inputs.
