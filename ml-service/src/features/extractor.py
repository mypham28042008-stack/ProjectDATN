from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

FEATURE_NAMES: List[str] = [
    "hour_of_day",
    "day_of_week",
    "is_weekend",
    "is_night",
    "device_type",
    "os_type",
    "browser_type",
    "ua_length",
    "ua_is_bot",
    "asn_value",
    "asn_log_freq",
    "rtt_ms",
    "is_new_ip",
    "country_changed",
    "is_new_device",
    "time_since_last_login_h",
    "login_freq_24h",
    "failed_attempts_1h",
]


def parse_timestamp(value) -> Tuple[datetime, float]:
    if value is None or str(value).strip() == "":
        dt = datetime.now(timezone.utc)
        return dt, dt.timestamp()

    if isinstance(value, (int, float)):
        ts = float(value)
        if ts > 1e12:
            ts /= 1000.0
        dt = datetime.fromtimestamp(ts, tz=timezone.utc)
        return dt, ts

    text = str(value).strip()
    if text.replace(".", "", 1).isdigit():
        ts = float(text)
        if ts > 1e12:
            ts /= 1000.0
        dt = datetime.fromtimestamp(ts, tz=timezone.utc)
        return dt, ts

    cleaned = text.replace("Z", "+00:00")
    for fmt in (None, "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S"):
        try:
            if fmt is None:
                dt = datetime.fromisoformat(cleaned)
            else:
                dt = datetime.strptime(cleaned.split(".")[0], fmt)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return dt, dt.timestamp()
        except ValueError:
            continue

    dt = datetime.now(timezone.utc)
    return dt, dt.timestamp()


def parse_ua(ua: str) -> Tuple[int, int, int, int, int]:
    ua_str = str(ua or "")
    low = ua_str.lower()
    device_type = 1 if ("mobile" in low or "iphone" in low or "android" in low) else (2 if "ipad" in low or "tablet" in low else 0)
    if "windows" in low:
        os_type = 1
    elif "mac os" in low or "macintosh" in low:
        os_type = 2
    elif "android" in low:
        os_type = 3
    elif "iphone" in low or "ipad" in low or "ios" in low:
        os_type = 4
    elif "linux" in low:
        os_type = 5
    else:
        os_type = 0

    if "edg/" in low:
        browser_type = 4
    elif "chrome" in low or "crios" in low:
        browser_type = 1
    elif "firefox" in low:
        browser_type = 2
    elif "safari" in low:
        browser_type = 3
    else:
        browser_type = 0

    ua_is_bot = 1 if any(k in low for k in ("bot", "curl", "wget", "python-requests", "sqlmap", "nikto", "scanner")) else 0
    return device_type, os_type, browser_type, len(ua_str), ua_is_bot


class FeatureExtractor:
    def __init__(self, asn_freq_map: Optional[Dict[int, float]] = None):
        self.asn_freq_map = asn_freq_map or {}

    def extract(
        self,
        ip: str,
        ua: str,
        timestamp_str,
        asn: int = 0,
        country: str = "Unknown",
        rtt_ms: float = 0.0,
        user_history: Optional[dict] = None,
    ) -> List[float]:
        history = user_history or {}
        dt, ts = parse_timestamp(timestamp_str)

        hour = dt.hour
        day_of_week = dt.weekday()
        is_weekend = 1 if day_of_week >= 5 else 0
        is_night = 1 if (hour < 6 or hour >= 22) else 0

        device_type, os_type, browser_type, ua_length, ua_is_bot = parse_ua(ua)

        try:
            asn_int = int(asn or 0)
        except (TypeError, ValueError):
            asn_int = 0
        asn_log_freq = float(self.asn_freq_map.get(asn_int, 0.0))

        try:
            rtt_val = max(0.0, float(rtt_ms or 0.0))
        except (TypeError, ValueError):
            rtt_val = 0.0

        hist_ips = history.get("ips") or []
        hist_countries = history.get("countries") or []
        hist_devices = history.get("devices") or []
        last_login_ts = history.get("last_login")

        is_new_ip = 0 if (not hist_ips or ip in hist_ips) else 1
        last_country = hist_countries[0] if hist_countries else None
        country_changed = 1 if (last_country and country and country != "Unknown" and last_country != country) else 0
        is_new_device = 0 if (not hist_devices or ua in hist_devices) else 1

        if last_login_ts is not None:
            time_since_last_login_h = max(0.0, min(720.0, (ts - float(last_login_ts)) / 3600.0))
        else:
            time_since_last_login_h = 24.0

        login_freq_24h = float(history.get("login_freq_24h", len(hist_ips)))
        failed_attempts_1h = float(history.get("failed_attempts_1h", 0))

        return [
            float(hour),
            float(day_of_week),
            float(is_weekend),
            float(is_night),
            float(device_type),
            float(os_type),
            float(browser_type),
            float(ua_length),
            float(ua_is_bot),
            float(asn_int),
            asn_log_freq,
            rtt_val,
            float(is_new_ip),
            float(country_changed),
            float(is_new_device),
            time_since_last_login_h,
            login_freq_24h,
            failed_attempts_1h,
        ]
