import os
import sys
import joblib
import pandas as pd
import numpy as np
from fastapi import FastAPI, HTTPException, Header, Depends, Request
from pydantic import BaseModel
from datetime import datetime
from dotenv import load_dotenv
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

# Thêm đường dẫn để import các module khác
sys.path.append(os.path.abspath(os.path.dirname(__file__)))
from features.extractor import FeatureExtractor

# Load biến môi trường
load_dotenv()
ML_API_KEY = os.getenv("ML_API_KEY", "key_ml_service_bimat_2026")

# KHẮC PHỤC LỖI RATE LIMIT: Bỏ qua kiểm tra đối với localhost (Backend gọi nội bộ)
def custom_key_func(request: Request):
    client_ip = get_remote_address(request)
    # Nếu là localhost (gọi từ Node.js), trả về một key đặc biệt để không bị đếm
    if client_ip in ["127.0.0.1", "::1"]:
        return "internal_backend"
    return client_ip

limiter = Limiter(key_func=custom_key_func, default_limits=[]) # Bỏ default limits
app = FastAPI(title="Capyvocab ML Service", description="API dự đoán rủi ro đăng nhập")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Đường dẫn tới file model
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "..", "models", "lightgbm_model.pkl")
CSV_PATH = r"D:\Data train\rba-dataset.csv"

# Biến toàn cục lưu model
model = None
extractor = FeatureExtractor()

# Hàm kiểm tra API Key
def verify_api_key(x_api_key: str = Header(None)):
    if not x_api_key or x_api_key != ML_API_KEY:
        raise HTTPException(status_code=401, detail="Truy cập bị từ chối. Thiếu hoặc sai API Key.")
    return x_api_key

# 1. Định nghĩa cấu trúc dữ liệu đầu vào
class LoginRequest(BaseModel):
    ip: str
    user_agent: str
    timestamp: str
    asn: int = 0
    country: str = "Unknown"
    user_history: dict = {}

# 2. Sự kiện khởi động: Load model
@app.on_event("startup")
def load_model():
    global model
    if not os.path.exists(MODEL_PATH):
        raise FileNotFoundError(f"Khong tim thay file model tai {MODEL_PATH}.")
    model = joblib.load(MODEL_PATH)
    print("✅ Da load thanh cong model LightGBM!")

# 3. API Health Check
@app.get("/health")
def health_check():
    return {"status": "OK", "model_loaded": model is not None}

# 4. API Dự đoán rủi ro (Rate Limit: 20 request/phút, nhưng bỏ qua nếu là backend)
@app.post("/predict", dependencies=[Depends(verify_api_key)])
@limiter.limit("20/minute")
def predict_risk(request: Request, login_data: LoginRequest):
    print(f"📥 Nhận request từ IP: {login_data.ip} | Country: {login_data.country}")
    
    if model is None:
        raise HTTPException(status_code=500, detail="Model chua duoc load")
    
    try:
        features = extractor.extract(
            ip=login_data.ip,
            ua=login_data.user_agent,
            timestamp_str=login_data.timestamp,
            asn=login_data.asn,
            country=login_data.country,
            user_history=login_data.user_history
        )
        
        probabilities = model.predict_proba([features])[0]
        risk_score = float(probabilities[1]) * 100
        
        if risk_score < 30:
            decision = "ALLOW"
        elif risk_score < 70:
            decision = "REQUIRE_OTP"
        else:
            decision = "REQUIRE_OTP" 
            
        return {
            "risk_score": round(risk_score, 2),
            "decision": decision,
            "raw_features": features
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail="Đã xảy ra lỗi, vui lòng thử lại sau.")

# 5. API Lấy Feature Importances
@app.get("/feature-importances", dependencies=[Depends(verify_api_key)])
def get_feature_importances():
    if model is None:
        raise HTTPException(status_code=500, detail="Model chưa load")
    
    try:
        importances = model.feature_importances_
        
        if hasattr(model, 'feature_name_'):
            feature_names = model.feature_name_
        else:
            feature_names = [f"Column_{i}" for i in range(len(importances))]
        
        sorted_idx = importances.argsort()[::-1]
        
        result = []
        for idx in sorted_idx[:10]:
            result.append({
                "original": feature_names[idx],
                "importance": int(importances[idx])
            })
        
        return {"features": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail="Đã xảy ra lỗi, vui lòng thử lại sau.")

# 6. API lấy thống kê Dataset
@app.get("/dataset-stats", dependencies=[Depends(verify_api_key)])
def get_dataset_stats():
    try:
        if not os.path.exists(CSV_PATH):
            raise HTTPException(status_code=404, detail="Không tìm thấy file dataset")
        
        df = pd.read_csv(CSV_PATH, nrows=100000)
        
        total = len(df)
        attack_count = int(df['Is Attack IP'].sum()) if 'Is Attack IP' in df.columns else 0
        normal_count = total - attack_count
        missing_values = int(df.isnull().sum().sum())
        num_features = len(df.columns) - 1
        
        return {
            "total": total,
            "attack": attack_count,
            "normal": normal_count,
            "missing_values": missing_values,
            "num_features": num_features
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail="Đã xảy ra lỗi, vui lòng thử lại sau.")

# 7. API lấy histogram
@app.get("/dataset-histogram", dependencies=[Depends(verify_api_key)])
def get_dataset_histogram():
    try:
        if not os.path.exists(CSV_PATH):
            raise HTTPException(status_code=404, detail="Không tìm thấy file dataset")
        
        df = pd.read_csv(CSV_PATH, nrows=100000)
        features = ['ASN', 'Round-Trip Time [ms]', 'Login Timestamp']
        result = {}
        
        for feat in features:
            if feat in df.columns:
                if df[feat].dtype in ['int64', 'float64']:
                    counts, bins = np.histogram(df[feat].dropna(), bins=10)
                    result[feat] = {
                        "bins": [f"{bins[i]:.1f}-{bins[i+1]:.1f}" for i in range(len(bins)-1)],
                        "counts": counts.tolist()
                    }
                elif 'timestamp' in feat.lower():
                    df['hour'] = pd.to_datetime(df[feat], errors='coerce').dt.hour
                    hour_counts = df['hour'].value_counts().sort_index()
                    result[feat] = {
                        "bins": [f"{h}:00" for h in hour_counts.index],
                        "counts": hour_counts.tolist()
                    }
        
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail="Đã xảy ra lỗi, vui lòng thử lại sau.")

# 8. API lấy 10 dòng mẫu
@app.get("/dataset-sample", dependencies=[Depends(verify_api_key)])
def get_dataset_sample():
    try:
        if not os.path.exists(CSV_PATH):
            return []
        
        df = pd.read_csv(CSV_PATH, nrows=10)
        df = df.astype(str)
        df = df.replace(['nan', 'None', '<NA>', 'NaT'], '')
        return df.to_dict(orient='records')
    except Exception as e:
        print(f"Lỗi đọc mẫu dữ liệu: {e}")
        return []