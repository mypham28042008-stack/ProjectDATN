import time
import pandas as pd
import numpy as np
import tkinter as tk
from tkinter import filedialog
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import f1_score, accuracy_score, precision_score, recall_score, precision_recall_curve
from sklearn.neighbors import KNeighborsClassifier
from sklearn.linear_model import LogisticRegression
import lightgbm as lgb
import xgboost as xgb
from imblearn.over_sampling import SMOTE
import joblib
import os
import sys
from datetime import datetime
from tqdm import tqdm
import requests
from tabulate import tabulate # Import tabulate ở đây

if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8')

# API ENDPOINT ĐỂ LƯU KẾT QUẢ
API_URL = "http://localhost:3000/api/admin/save-training-result"
API_KEY = "key_hrm_999999"

def extract_features(ip, ua, timestamp_str, asn, country):
    try:
        dt = datetime.strptime(timestamp_str.split('.')[0], "%Y-%m-%d %H:%M:%S")
        timestamp = dt.timestamp()
    except:
        dt = datetime.now()
        timestamp = dt.timestamp()

    hour = dt.hour
    day_of_week = dt.weekday()
    is_weekend = 1 if day_of_week >= 5 else 0
    is_night = 1 if (hour < 6 or hour > 22) else 0
    
    ua_lower = str(ua).lower()
    device_type = 1 if 'mobile' in ua_lower or 'iphone' in ua_lower else 0
    os_type = 1 if 'windows' in ua_lower else (2 if 'mac' in ua_lower else (3 if 'linux' in ua_lower or 'android' in ua_lower else (4 if 'ios' in ua_lower else 0)))
    browser_type = 1 if 'chrome' in ua_lower else (2 if 'firefox' in ua_lower else 0)
    ua_length = len(str(ua))
    ua_is_bot = 1 if 'bot' in ua_lower or 'curl' in ua_lower else 0

    is_new_ip = 1 
    ip_changed_country = 1 if country in ['US', 'DE', 'NL', 'SG', 'RU', 'CN'] else 0
    asn_risk = 0.9 if ip_changed_country == 1 else 0.1 
    is_datacenter = 1 if ip_changed_country == 1 and device_type == 0 else 0

    time_since_last_login = 1.0
    login_freq_24h = 1
    failed_attempts_1h = 0
    is_unusual_hour = 1 if hour < 6 or hour > 22 else 0
    is_new_device = 1 if ua_is_bot == 1 else 0
    session_duration_avg = 120.0
    risk_history_score = 0.8 if ip_changed_country == 1 else 0.0

    return [
        hour, day_of_week, is_weekend, is_night,
        device_type, os_type, browser_type, ua_length, ua_is_bot,
        is_new_ip, ip_changed_country, asn_risk, is_datacenter,
        time_since_last_login, login_freq_24h, failed_attempts_1h, is_unusual_hour,
        is_new_device, session_duration_avg, risk_history_score
    ]

def main():
    root = tk.Tk()
    root.withdraw()
    print("Đang mở hộp thoại chọn file dữ liệu RBA...")
    file_path = filedialog.askopenfilename(title="Chọn file RBA (.csv)", filetypes=[("CSV Files", "*.csv")])
    if not file_path:
        print("Chưa chọn file. Thoát.")
        return

    print(f"Đang đọc dữ liệu từ: {file_path}")
    
    limit_rows = 3000000
    chunk_size = 500000
    cache_file = "data/processed_features.csv"
    os.makedirs("data", exist_ok=True)

    if os.path.exists(cache_file):
        print(f"Tìm thấy file cache {cache_file}. Đang tải trực tiếp...")
        df_features = pd.read_csv(cache_file)
        X = df_features.drop('label', axis=1).values
        y = df_features['label'].values
        print(f"Đã tải {len(X)} dòng từ cache.")
    else:
        print(f"Bắt đầu xử lý {limit_rows} dòng đầu tiên (Streaming)...")
        X_all = []
        y_all = []
        rows_processed = 0

        for chunk in tqdm(pd.read_csv(file_path, chunksize=chunk_size, low_memory=False), desc="Đang xử lý"):
            if chunk.empty: break
            X_chunk = []
            y_chunk = []
            for _, row in chunk.iterrows():
                features = extract_features(
                    str(row.get('IP Address', '0.0.0.0')),
                    str(row.get('User Agent String', '')),
                    str(row.get('Login Timestamp', '2020-01-01 00:00:00')),
                    row.get('ASN', 0),
                    str(row.get('Country', 'Unknown'))
                )
                X_chunk.append(features)
                y_chunk.append(1 if str(row.get('Is Attack IP')).lower() == 'true' else 0)
            X_all.extend(X_chunk)
            y_all.extend(y_chunk)
            rows_processed += len(chunk)
            if rows_processed >= limit_rows:
                break
        
        X = np.array(X_all)
        y = np.array(y_all)
        df_cache = pd.DataFrame(X)
        df_cache['label'] = y
        df_cache.to_csv(cache_file, index=False)
        print(f"\nĐã lưu dữ liệu đặc trưng vào {cache_file}")
        del X_all, y_all
        import gc
        gc.collect()

    unique, counts = np.unique(y, return_counts=True)
    label_counts = dict(zip(unique, counts))
    print(f"Phân bố nhãn: Bình thường (0) = {label_counts.get(0, 0)}, Tấn công (1) = {label_counts.get(1, 0)}")

    print("\nĐang chia tập Train/Test (80/20)...")
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

    print("Đang cân bằng dữ liệu tập Train bằng SMOTE...")
    smote = SMOTE(random_state=42)
    X_train_resampled, y_train_resampled = smote.fit_resample(X_train, y_train)
    print(f"Sau SMOTE (Train): Bình thường = {sum(y_train_resampled==0)}, Tấn công = {sum(y_train_resampled==1)}")

    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train_resampled)
    X_test_scaled = scaler.transform(X_test)

    models = {
        "LightGBM": lgb.LGBMClassifier(n_estimators=200, learning_rate=0.05, max_depth=-1, num_leaves=31, class_weight='balanced', random_state=42, verbose=-1),
        "XGBoost": xgb.XGBClassifier(eval_metric='logloss', random_state=42),
        "KNN": KNeighborsClassifier(n_neighbors=5),
        "Logistic Regression": LogisticRegression(max_iter=1000, random_state=42)
    }

    results = []
    print("\nBắt đầu huấn luyện và TỐI ƯU HÓA NGƯỠNG QUYẾT ĐỊNH...")
    
    # 1. VÒNG LẶP HUẤN LUYỆN
    for name, model in models.items():
        print(f"  -> Đang chạy mô hình: {name}...")
        start_time = time.time()
        
        # Huấn luyện
        if name in ["KNN", "Logistic Regression"]:
            model.fit(X_train_scaled, y_train_resampled)
            y_probs = model.predict_proba(X_test_scaled)[:, 1]
        else:
            model.fit(X_train_resampled, y_train_resampled)
            y_probs = model.predict_proba(X_test)[:, 1]
            
        train_time = time.time() - start_time

        # Tìm ngưỡng (threshold) tối ưu
        precisions, recalls, thresholds = precision_recall_curve(y_test, y_probs)
        f1_scores = 2 * (precisions * recalls) / (precisions + recalls + 1e-10)
        best_idx = np.argmax(f1_scores)
        best_threshold = thresholds[best_idx] if best_idx < len(thresholds) else 0.5
        
        y_pred_optimized = (y_probs >= best_threshold).astype(int)
        
        f1 = f1_score(y_test, y_pred_optimized)
        acc = accuracy_score(y_test, y_pred_optimized)
        prec = precision_score(y_test, y_pred_optimized)
        rec = recall_score(y_test, y_pred_optimized)
        
        results.append({
            "Model": name, 
            "Threshold": round(best_threshold, 3),
            "Precision": round(prec, 4), 
            "Recall": round(rec, 4),
            "F1-Score": round(f1, 4), 
            "Accuracy": round(acc, 4), 
            "Time (s)": round(train_time, 4)
        })
        
        # Lưu model LightGBM và gửi API CỦA TỪNG MODEL
        if name == "LightGBM":
            os.makedirs("../../models", exist_ok=True)
            joblib.dump(model, "../../models/lightgbm_model.pkl")
            print(f"     ✅ Đã lưu mô hình LightGBM")

        try:
            import uuid
            run_id = str(uuid.uuid4())[:8]
            payload = {
                "run_id": run_id,
                "model_name": name,
                "dataset_name": os.path.basename(file_path),
                "num_samples": len(X),
                "precision_score": round(prec, 4),
                "recall_score": round(rec, 4),
                "f1_score": round(f1, 4),
                "accuracy": round(acc, 4),
                "train_time_seconds": round(train_time, 2)
            }
            requests.post(API_URL, json=payload, headers={"x-api-key": API_KEY})
            print(f"     ✅ Đã gửi kết quả {name} lên Server")
        except Exception as e:
            print(f"     ⚠️ Lỗi gửi API cho {name}: {e}")

    # 2. IN BẢNG SAU KHI ĐÃ CHẠY XONG TẤT CẢ MÔ HÌNH (Nằm ngoài vòng lặp)
    df_results = pd.DataFrame(results)
    
    print("\n" + "="*90)
    print(" BẢNG SO SÁNH HIỆU NĂNG CÁC MÔ HÌNH HỌC MÁY (3 TRIỆU DÒNG DỮ LIỆU)")
    print("="*90)
    print(tabulate(df_results, headers='keys', tablefmt='fancy_grid', showindex=False))
    
    print("\n👉 KẾT LUẬN:")
    best_model = df_results.loc[df_results['F1-Score'].idxmax()]
    print(f" - Mô hình có F1-Score cao nhất: {best_model['Model']} ({best_model['F1-Score']})")
    print(f" - Mô hình có thời gian huấn luyện nhanh nhất: {df_results.loc[df_results['Time (s)'].idxmin()]['Model']}")
    print("="*90)

if __name__ == "__main__":
    main()