import os
import sys
from pathlib import Path
from typing import Optional

import joblib
import numpy as np
import pandas as pd
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from pydantic import BaseModel
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

BASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE_DIR))

from features.extractor import FEATURE_NAMES, FeatureExtractor

load_dotenv()

ML_API_KEY = os.getenv("ML_API_KEY", "")
if not ML_API_KEY:
    print("WARNING: ML_API_KEY is empty. Set ML_API_KEY in .env before production use.")

DEFAULT_LOW_THRESHOLD = float(os.getenv("LOW_RISK_THRESHOLD", "35"))
DEFAULT_HIGH_THRESHOLD = float(os.getenv("HIGH_RISK_THRESHOLD", "75"))
CSV_PATH = os.getenv("CSV_PATH", str(BASE_DIR.parent / "data" / "rba-dataset.csv"))
BUNDLE_PATH = BASE_DIR.parent / "models" / "model_bundle.pkl"
LEGACY_MODEL_PATH = BASE_DIR.parent / "models" / "lightgbm_model.pkl"


def key_func(request: Request):
    client_ip = get_remote_address(request)
    return "internal" if client_ip in ("127.0.0.1", "::1") else client_ip


limiter = Limiter(key_func=key_func, default_limits=[])
app = FastAPI(title="Adaptive Auth ML Service", version="2.0.0")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

model = None
model_name = "Unknown"
model_scaler = None
feature_names = FEATURE_NAMES
extractor = FeatureExtractor()
model_low_threshold = DEFAULT_LOW_THRESHOLD
model_high_threshold = DEFAULT_HIGH_THRESHOLD
is_legacy_model = False


def verify_api_key(x_api_key: Optional[str] = Header(None)):
    if not ML_API_KEY:
        return True
    if not x_api_key or x_api_key != ML_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid ML API key")
    return True


class LoginRequest(BaseModel):
    ip: str
    user_agent: str
    timestamp: str
    asn: int = 0
    country: str = "Unknown"
    rtt_ms: float = 0.0
    user_history: dict = {}
    low_threshold: Optional[float] = None
    high_threshold: Optional[float] = None


def to_legacy_20(features: list) -> list:
    hour, dow, is_weekend, is_night, dev, os_t, br_t, ua_len, is_bot = features[:9]
    _, _, _, is_new_ip, country_changed, is_new_dev, since_last, freq_24h, failed_1h = features[9:]
    asn_risk = 0.8 if is_new_ip else 0.1
    is_dc = 1.0 if (country_changed and dev == 0) else 0.0
    return [
        hour, dow, is_weekend, is_night,
        dev, os_t, br_t, ua_len, is_bot,
        is_new_ip, country_changed, asn_risk, is_dc,
        since_last, freq_24h, failed_1h, is_night,
        is_new_dev, 120.0, 0.8 if country_changed else 0.0,
    ]


@app.on_event("startup")
def load_model():
    global model, model_name, model_scaler, feature_names, extractor, model_low_threshold, model_high_threshold, is_legacy_model
    if BUNDLE_PATH.exists():
        bundle = joblib.load(BUNDLE_PATH)
        model = bundle["model"]
        model_name = bundle.get("model_name", "Unknown")
        model_scaler = bundle.get("scaler", None)
        feature_names = bundle.get("feature_names", FEATURE_NAMES)
        extractor = FeatureExtractor(asn_freq_map=bundle.get("asn_freq_map", {}))
        model_low_threshold = float(bundle.get("low_risk_threshold", DEFAULT_LOW_THRESHOLD))
        model_high_threshold = float(bundle.get("high_risk_threshold", DEFAULT_HIGH_THRESHOLD))
        is_legacy_model = False
        print("Loaded model_bundle.pkl")
    elif LEGACY_MODEL_PATH.exists():
        model = joblib.load(LEGACY_MODEL_PATH)
        expected = getattr(model, "n_features_in_", len(FEATURE_NAMES))
        is_legacy_model = expected == 20
        feature_names = [f"Column_{i}" for i in range(expected)] if is_legacy_model else FEATURE_NAMES
        print(f"Loaded legacy lightgbm_model.pkl (expected={expected})")
    else:
        print("WARNING: No model file found in models/. Run train.py to generate model_bundle.pkl.")


@app.get("/health")
def health_check():
    return {
        "status": "OK",
        "model_loaded": model is not None,
        "model_name": model_name,
        "legacy_model": is_legacy_model,
        "low_threshold": model_low_threshold,
        "high_threshold": model_high_threshold,
    }


@app.post("/predict", dependencies=[Depends(verify_api_key)])
@limiter.limit("60/minute")
def predict_risk(request: Request, login_data: LoginRequest):
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")

    features = extractor.extract(
        ip=login_data.ip,
        ua=login_data.user_agent,
        timestamp_str=login_data.timestamp,
        asn=login_data.asn,
        country=login_data.country,
        rtt_ms=login_data.rtt_ms,
        user_history=login_data.user_history,
    )

    model_input = to_legacy_20(features) if is_legacy_model else features
    if model_scaler is not None:
        model_input = model_scaler.transform([model_input])[0]
    probabilities = model.predict_proba([model_input])[0]
    risk_score = round(float(probabilities[1]) * 100.0, 2)

    low_thr = float(login_data.low_threshold) if login_data.low_threshold is not None else model_low_threshold
    high_thr = float(login_data.high_threshold) if login_data.high_threshold is not None else model_high_threshold

    if risk_score < low_thr:
        decision = "ALLOW"
    elif risk_score < high_thr:
        decision = "REQUIRE_OTP"
    else:
        decision = "BLOCK"

    return {
        "risk_score": risk_score,
        "decision": decision,
        "thresholds": {"low": low_thr, "high": high_thr},
        "features": dict(zip(FEATURE_NAMES, features)),
    }


@app.get("/feature-importances", dependencies=[Depends(verify_api_key)])
def get_feature_importances():
    if model is None:
        return {"features": []}
    if hasattr(model, "feature_importances_"):
        importances = np.asarray(model.feature_importances_, dtype=float)
    elif hasattr(model, "coef_"):
        importances = np.abs(np.asarray(model.coef_[0], dtype=float))
    else:
        return {"features": []}
    names = feature_names if len(feature_names) == len(importances) else [f"Column_{i}" for i in range(len(importances))]
    sorted_idx = importances.argsort()[::-1][:10]
    return {
        "features": [
            {"original": names[i], "importance": round(float(importances[i]), 4)}
            for i in sorted_idx
        ]
    }


@app.get("/dataset-stats", dependencies=[Depends(verify_api_key)])
def get_dataset_stats():
    if not os.path.exists(CSV_PATH):
        raise HTTPException(status_code=404, detail="Dataset CSV not found. Set CSV_PATH in .env")
    df = pd.read_csv(CSV_PATH, nrows=100000, low_memory=False)
    total = len(df)
    attack = int(df["Is Attack IP"].sum()) if "Is Attack IP" in df.columns else 0
    return {
        "total": total,
        "attack": attack,
        "normal": total - attack,
        "missing_values": int(df.isnull().sum().sum()),
        "num_features": max(0, len(df.columns) - 1),
    }


@app.get("/dataset-histogram", dependencies=[Depends(verify_api_key)])
def get_dataset_histogram():
    if not os.path.exists(CSV_PATH):
        raise HTTPException(status_code=404, detail="Dataset CSV not found. Set CSV_PATH in .env")
    df = pd.read_csv(CSV_PATH, nrows=100000, low_memory=False)
    result = {}
    for feat in ["ASN", "Round-Trip Time [ms]", "Login Timestamp"]:
        if feat not in df.columns:
            continue
        if pd.api.types.is_numeric_dtype(df[feat]):
            values = df[feat].dropna()
            if len(values) == 0:
                continue
            counts, bins = np.histogram(values, bins=10)
            result[feat] = {
                "bins": [f"{bins[i]:.1f}-{bins[i+1]:.1f}" for i in range(len(bins) - 1)],
                "counts": counts.tolist(),
            }
        else:
            hours = pd.to_datetime(df[feat], errors="coerce").dt.hour.dropna()
            hour_counts = hours.value_counts().sort_index()
            result[feat] = {
                "bins": [f"{int(h)}:00" for h in hour_counts.index],
                "counts": hour_counts.tolist(),
            }
    return result


@app.get("/dataset-sample", dependencies=[Depends(verify_api_key)])
def get_dataset_sample():
    if not os.path.exists(CSV_PATH):
        return []
    df = pd.read_csv(CSV_PATH, nrows=10, low_memory=False).astype(str)
    df = df.replace(["nan", "None", "<NA>", "NaT"], "")
    return df.to_dict(orient="records")
