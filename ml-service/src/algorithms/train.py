import argparse
import json
import math
import os
import sys
import time
import uuid
from collections import Counter, defaultdict, deque
from pathlib import Path

import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
import requests
import xgboost as xgb
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.neighbors import KNeighborsClassifier
from sklearn.preprocessing import StandardScaler
from tabulate import tabulate

BASE_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE_DIR))

from features.extractor import FEATURE_NAMES, FeatureExtractor, parse_timestamp

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")


REQUIRED_COLS = {"IP Address", "User Agent String", "Login Timestamp", "Country", "Is Attack IP"}


def _validate_columns(cols):
    missing = REQUIRED_COLS - set(cols)
    if missing:
        raise ValueError(f"Missing required columns in CSV: {sorted(missing)}")


def load_dataset(csv_path: str, limit_rows: int, scan_all: bool = False, chunk_size: int = 250000) -> pd.DataFrame:
    if not scan_all:
        df = pd.read_csv(csv_path, nrows=limit_rows, low_memory=False)
        _validate_columns(df.columns)
        return df

    file_size = os.path.getsize(csv_path)
    keep_chunks = []
    total_scanned = 0
    stride = None

    with open(csv_path, "rb") as f:
        header_line = f.readline()
        sample_lines = [f.readline() for _ in range(2000)]
    non_empty = [ln for ln in sample_lines if ln]
    avg_bytes = (sum(len(ln) for ln in non_empty) / max(1, len(non_empty))) if non_empty else 250.0
    est_rows = max(1, int((file_size - len(header_line)) / max(1.0, avg_bytes)))
    stride = max(1, int(round(est_rows / max(1, limit_rows))))
    print(f"Ước tính ~{est_rows:,} dòng ({file_size / (1024**3):.2f} GB) → lấy đều mỗi {stride} dòng (~{limit_rows:,} mẫu).")

    for chunk in pd.read_csv(csv_path, chunksize=chunk_size, low_memory=False):
        if total_scanned == 0:
            _validate_columns(chunk.columns)
        offset = (-total_scanned) % stride
        sampled = chunk.iloc[offset::stride]
        if len(sampled) > 0:
            keep_chunks.append(sampled)
        total_scanned += len(chunk)
        if total_scanned % 2000000 < chunk_size:
            kept = sum(len(c) for c in keep_chunks)
            print(f"  Đã quét {total_scanned:,} dòng · giữ lại {kept:,} mẫu...")

    df = pd.concat(keep_chunks, ignore_index=True) if keep_chunks else pd.DataFrame()
    print(f"Hoàn tất quét toàn bộ file: {total_scanned:,} dòng gốc → {len(df):,} mẫu đều theo thời gian.")
    return df


def build_feature_matrix(df: pd.DataFrame):
    parsed_ts = [parse_timestamp(v) for v in df["Login Timestamp"]]
    df = df.copy()
    df["_ts"] = [item[1] for item in parsed_ts]
    df = df.sort_values("_ts").reset_index(drop=True)

    asn_series = pd.to_numeric(df["ASN"], errors="coerce").fillna(0).astype(int) if "ASN" in df.columns else pd.Series([0] * len(df))
    rtt_series = pd.to_numeric(df["Round-Trip Time [ms]"], errors="coerce").fillna(0.0) if "Round-Trip Time [ms]" in df.columns else pd.Series([0.0] * len(df))
    has_user_id = "User ID" in df.columns
    has_success = "Login Successful" in df.columns

    train_cutoff = int(len(df) * 0.7)
    asn_counts = Counter(asn_series.iloc[:train_cutoff].tolist())
    asn_freq_map = {int(k): round(math.log1p(v), 6) for k, v in asn_counts.items()}

    extractor = FeatureExtractor(asn_freq_map=asn_freq_map)
    user_ips = defaultdict(lambda: deque(maxlen=10))
    user_devices = defaultdict(lambda: deque(maxlen=10))
    user_last_country = {}
    user_last_ts = {}
    user_login_times = defaultdict(deque)
    user_fail_times = defaultdict(deque)

    features = []
    labels = []

    ts_arr = df["_ts"].to_numpy()
    user_arr = df["User ID"].astype(str).tolist() if has_user_id else df["IP Address"].astype(str).tolist()
    ip_arr = df["IP Address"].astype(str).tolist()
    ua_arr = df["User Agent String"].fillna("").astype(str).tolist()
    country_arr = df["Country"].fillna("Unknown").astype(str).tolist()
    asn_arr = asn_series.to_numpy()
    rtt_arr = rtt_series.to_numpy()
    attack_arr = df["Is Attack IP"].astype(str).str.strip().str.lower().isin(["true", "1", "yes"]).to_numpy()
    success_arr = (
        df["Login Successful"].astype(str).str.strip().str.lower().isin(["true", "1", "yes"]).to_numpy()
        if has_success
        else np.ones(len(df), dtype=bool)
    )

    for i in range(len(df)):
        ts = float(ts_arr[i])
        user_key = user_arr[i]
        ip = ip_arr[i]
        ua = ua_arr[i]
        country = country_arr[i]
        asn = int(asn_arr[i])
        rtt_ms = float(rtt_arr[i])

        login_times = user_login_times[user_key]
        while login_times and ts - login_times[0] > 86400:
            login_times.popleft()
        fail_times = user_fail_times[user_key]
        while fail_times and ts - fail_times[0] > 3600:
            fail_times.popleft()

        history = {
            "ips": list(user_ips[user_key]),
            "countries": [user_last_country[user_key]] if user_key in user_last_country else [],
            "devices": list(user_devices[user_key]),
            "last_login": user_last_ts.get(user_key),
            "login_freq_24h": len(login_times),
            "failed_attempts_1h": len(fail_times),
        }

        features.append(
            extractor.extract(
                ip=ip,
                ua=ua,
                timestamp_str=ts,
                asn=asn,
                country=country,
                rtt_ms=rtt_ms,
                user_history=history,
            )
        )

        labels.append(1 if attack_arr[i] else 0)
        is_success = bool(success_arr[i])

        if is_success:
            user_ips[user_key].appendleft(ip)
            user_devices[user_key].appendleft(ua)
            user_last_country[user_key] = country
            user_last_ts[user_key] = ts
            login_times.append(ts)
        else:
            fail_times.append(ts)

    return np.asarray(features, dtype=np.float32), np.asarray(labels, dtype=np.int32), asn_freq_map


def find_best_threshold(y_true, y_probs):
    if len(np.unique(y_true)) < 2:
        return 0.5
    precisions, recalls, thresholds = precision_recall_curve(y_true, y_probs)
    f1s = (2 * precisions * recalls) / (precisions + recalls + 1e-10)
    idx = int(np.argmax(f1s))
    return float(thresholds[idx]) if idx < len(thresholds) else 0.5


def safe_roc_auc(y_true, y_probs):
    if len(np.unique(y_true)) < 2:
        return 0.0
    return float(roc_auc_score(y_true, y_probs))


def evaluate_predictions(name, y_true, y_probs, threshold, train_time):
    y_pred = (y_probs >= threshold).astype(int)
    fn = int(np.sum((y_true == 1) & (y_pred == 0)))
    fp = int(np.sum((y_true == 0) & (y_pred == 1)))
    pos = max(1, int(np.sum(y_true == 1)))
    neg = max(1, int(np.sum(y_true == 0)))
    return {
        "model_name": name,
        "threshold": round(float(threshold), 4),
        "precision_score": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall_score": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "pr_auc": round(float(average_precision_score(y_true, y_probs)), 4) if len(np.unique(y_true)) > 1 else 0.0,
        "roc_auc": round(safe_roc_auc(y_true, y_probs), 4),
        "fn_rate": round(fn / pos, 4),
        "fp_rate": round(fp / neg, 4),
        "train_time_seconds": round(float(train_time), 3),
        "is_selected": False,
    }


def static_rule_score(X):
    idx = {name: i for i, name in enumerate(FEATURE_NAMES)}
    score = (
        0.35 * X[:, idx["ua_is_bot"]]
        + 0.25 * X[:, idx["country_changed"]]
        + 0.20 * X[:, idx["is_new_ip"]]
        + 0.10 * X[:, idx["is_new_device"]]
        + 0.10 * (X[:, idx["failed_attempts_1h"]] >= 3).astype(np.float32)
    )
    return np.clip(score, 0.0, 1.0)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv", default=os.getenv("CSV_PATH", ""))
    parser.add_argument("--limit", type=int, default=300000)
    parser.add_argument("--scan-all", action="store_true", help="Quet toan bo file CSV theo tung khoi va lay mau deu theo thoi gian")
    parser.add_argument("--select-model", default="", help="Ep chon mo hinh cu the; bo trong de tu dong chon theo validation PR-AUC")
    parser.add_argument("--api-url", default=os.getenv("TRAIN_REPORT_API_URL", "http://localhost:3000/api/internal/training-result"))
    parser.add_argument("--ml-api-key", default=os.getenv("ML_API_KEY", ""))
    parser.add_argument("--no-gui", action="store_true")
    args = parser.parse_args()

    csv_path = args.csv
    if not csv_path and not args.no_gui:
        try:
            import tkinter as tk
            from tkinter import filedialog
            root = tk.Tk()
            root.withdraw()
            csv_path = filedialog.askopenfilename(title="Chọn file dữ liệu RBA (.csv)", filetypes=[("CSV Files", "*.csv")])
        except Exception:
            csv_path = ""

    if not csv_path or not os.path.exists(csv_path):
        raise SystemExit("Không tìm thấy file CSV. Bỏ --no-gui để mở hộp thoại chọn file hoặc truyền --csv đường/dẫn/file.csv")

    mode_text = f"quét toàn bộ file, lấy đều ~{args.limit:,} mẫu" if args.scan_all else f"đọc {args.limit:,} dòng đầu"
    print(f"Đang {mode_text} từ {csv_path}...")
    df = load_dataset(csv_path, args.limit, scan_all=args.scan_all)
    X, y, asn_freq_map = build_feature_matrix(df)
    pos_count = int(y.sum())
    neg_count = int(len(y) - pos_count)
    print(f"Phân bố nhãn: bình thường={neg_count:,}, tấn công={pos_count:,} ({pos_count / max(1, len(y)) * 100:.2f}%)")

    n = len(X)
    train_end = int(n * 0.70)
    val_end = int(n * 0.85)
    X_train, y_train = X[:train_end], y[:train_end]
    X_val, y_val = X[train_end:val_end], y[train_end:val_end]
    X_test, y_test = X[val_end:], y[val_end:]

    scale_pos = float(np.sum(y_train == 0)) / max(1.0, float(np.sum(y_train == 1)))

    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_val_scaled = scaler.transform(X_val)
    X_test_scaled = scaler.transform(X_test)

    results = []
    trained_artifacts = {}

    baseline_start = time.time()
    base_val = static_rule_score(X_val)
    base_test = static_rule_score(X_test)
    base_thr = find_best_threshold(y_val, base_val)
    results.append(evaluate_predictions("Static Rules (Baseline)", y_test, base_test, base_thr, time.time() - baseline_start))

    knn_cap = min(len(X_train_scaled), 50000)
    models = {
        "LightGBM": lgb.LGBMClassifier(
            n_estimators=400,
            learning_rate=0.05,
            num_leaves=31,
            subsample=0.8,
            colsample_bytree=0.8,
            scale_pos_weight=scale_pos,
            random_state=42,
            verbose=-1,
        ),
        "XGBoost": xgb.XGBClassifier(
            n_estimators=300,
            learning_rate=0.05,
            max_depth=6,
            subsample=0.8,
            colsample_bytree=0.8,
            scale_pos_weight=scale_pos,
            eval_metric="aucpr",
            random_state=42,
            n_jobs=-1,
        ),
        "Logistic Regression": LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42),
        "KNN": KNeighborsClassifier(n_neighbors=7, n_jobs=-1),
    }

    for name, model in models.items():
        print(f"Đang huấn luyện {name}...")
        start = time.time()
        use_scaler = name in ("KNN", "Logistic Regression")
        if name == "KNN":
            model.fit(X_train_scaled[-knn_cap:], y_train[-knn_cap:])
            val_probs = model.predict_proba(X_val_scaled)[:, 1]
            test_probs = model.predict_proba(X_test_scaled)[:, 1]
        elif name == "Logistic Regression":
            model.fit(X_train_scaled, y_train)
            val_probs = model.predict_proba(X_val_scaled)[:, 1]
            test_probs = model.predict_proba(X_test_scaled)[:, 1]
        else:
            model.fit(X_train, y_train)
            val_probs = model.predict_proba(X_val)[:, 1]
            test_probs = model.predict_proba(X_test)[:, 1]
        elapsed = time.time() - start

        thr = find_best_threshold(y_val, val_probs)
        val_pr_auc = float(average_precision_score(y_val, val_probs)) if len(np.unique(y_val)) > 1 else 0.0
        val_f1 = float(f1_score(y_val, (val_probs >= thr).astype(int), zero_division=0))

        metrics = evaluate_predictions(name, y_test, test_probs, thr, elapsed)
        results.append(metrics)
        trained_artifacts[name] = {
            "model": model,
            "scaler": scaler if use_scaler else None,
            "threshold": thr,
            "val_pr_auc": val_pr_auc,
            "val_f1": val_f1,
        }

    # Objective selection based on validation PR-AUC (tie-break: validation F1)
    if args.select_model and args.select_model in trained_artifacts:
        selected_name = args.select_model
        selection_reason = f"manual (--select-model={selected_name})"
    else:
        selected_name = max(
            trained_artifacts.keys(),
            key=lambda k: (trained_artifacts[k]["val_pr_auc"], trained_artifacts[k]["val_f1"]),
        )
        selection_reason = "best validation PR-AUC (tie-break F1)"

    for row in results:
        if row["model_name"] == selected_name:
            row["is_selected"] = True

    selected = trained_artifacts[selected_name]
    best_thr = selected["threshold"]

    models_dir = BASE_DIR.parent / "models"
    models_dir.mkdir(parents=True, exist_ok=True)
    low_thr = max(15, min(60, int(round(best_thr * 100 * 0.6))))
    high_thr = max(low_thr + 15, min(95, int(round(best_thr * 100 * 1.25))))
    bundle = {
        "model": selected["model"],
        "model_name": selected_name,
        "scaler": selected["scaler"],
        "feature_names": FEATURE_NAMES,
        "asn_freq_map": asn_freq_map,
        "best_threshold": best_thr,
        "low_risk_threshold": low_thr,
        "high_risk_threshold": high_thr,
        "dataset_name": os.path.basename(csv_path),
        "num_samples": n,
        "selection_reason": selection_reason,
    }
    joblib.dump(bundle, models_dir / "model_bundle.pkl")

    run_id = str(uuid.uuid4())[:8]
    report = {
        "run_id": run_id,
        "dataset_name": os.path.basename(csv_path),
        "num_samples": n,
        "selected_model": selected_name,
        "selection_reason": selection_reason,
        "results": results,
    }
    report_path = models_dir / "training_report.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(f"\nMô hình được chọn ({selection_reason}): {selected_name}")
    print(tabulate(pd.DataFrame(results), headers="keys", tablefmt="github", showindex=False))

    print(f"Đã lưu báo cáo cục bộ: {report_path}")

    if not args.ml_api_key:
        print("CẢNH BÁO: Chưa truyền --ml-api-key nên kết quả CHƯA được gửi lên web admin.")
        print("Để đẩy báo cáo này lên web sau khi train: python src/algorithms/push_report.py --ml-api-key <ML_API_KEY>")
        return

    pushed = 0
    for row in results:
        payload = {
            **row,
            "run_id": run_id,
            "dataset_name": os.path.basename(csv_path),
            "num_samples": n,
        }
        try:
            resp = requests.post(
                args.api_url,
                json=payload,
                headers={"x-ml-api-key": args.ml_api_key},
                timeout=10,
            )
            if 200 <= resp.status_code < 300:
                pushed += 1
            else:
                print(f"LỖI HTTP {resp.status_code} khi gửi {row['model_name']}: {resp.text[:200]}")
        except Exception as err:
            print(f"Không gửi được kết quả {row['model_name']}: {err}")
    print(f"Đã đẩy {pushed}/{len(results)} kết quả lên web admin ({args.api_url}).")


if __name__ == "__main__":
    main()
