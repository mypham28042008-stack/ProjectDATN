import math
from datetime import datetime

class FeatureExtractor:
    def extract(self, ip, ua, timestamp_str, asn, country, user_history=None):
        if user_history is None:
            user_history = {}
            
        try:
            # Parse chuỗi thời gian thật
            dt = datetime.strptime(str(timestamp_str).split('.')[0], "%Y-%m-%d %H:%M:%S")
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

        # =========================================================
        # XỬ LÝ LỊCH SỬ NGƯỜI DÙNG (USER HISTORY)
        # =========================================================
        # Lấy danh sách IP cũ, quốc gia cũ, thiết bị cũ từ Node.js gửi sang
        hist_ips = user_history.get('ips', [])
        hist_countries = user_history.get('countries', [])
        hist_devices = user_history.get('devices', [])
        last_login_timestamp = user_history.get('last_login')

        # 1. Kiểm tra IP mới (nếu IP hiện tại không nằm trong lịch sử)
        is_new_ip = 1 if ip not in hist_ips else 0
        
        # 2. Kiểm tra đổi quốc gia (nếu quốc gia hiện tại khác quốc gia đăng nhập gần nhất)
        last_country = hist_countries[0] if hist_countries else None
        ip_changed_country = 1 if last_country and last_country != country else 0
        
        # 3. Tính ASN Risk (Nếu IP mới thì rủi ro cao hơn)
        asn_risk = 0.8 if is_new_ip else 0.1 
        
        # 4. Datacenter (Dựa trên country và device, đây là rule tĩnh)
        is_datacenter = 1 if country in ['US', 'DE', 'NL', 'SG'] and device_type == 0 else 0

        # 5. Tính thời gian từ lần đăng nhập trước (tính bằng giờ)
        if last_login_timestamp:
            time_since_last_login = max(0, (timestamp - float(last_login_timestamp)) / 3600.0)
        else:
            time_since_last_login = 24.0 # Mặc định là 24h nếu chưa từng đăng nhập

        # Các đặc trưng tĩnh khác (sẽ được cập nhật nếu bạn muốn nâng cấp sau này)
        login_freq_24h = len(hist_ips) # Ước lượng tần suất bằng số IP trong lịch sử
        failed_attempts_1h = 0
        is_unusual_hour = 1 if hour not in [8, 9, 10, 14, 15, 20, 21] else 0 # Khung giờ làm việc phổ biến
        
        # 6. Kiểm tra thiết bị mới (nếu User-Agent hiện tại không có trong lịch sử)
        is_new_device = 1 if ua not in hist_devices else 0
        
        session_duration_avg = 120.0
        risk_history_score = 0.0

        # Vector 20 đặc trưng (Phải khớp chính xác thứ tự với lúc train mô hình)
        features = [
            hour, day_of_week, is_weekend, is_night,
            device_type, os_type, browser_type, ua_length, ua_is_bot,
            is_new_ip, ip_changed_country, asn_risk, is_datacenter,
            time_since_last_login, login_freq_24h, failed_attempts_1h, is_unusual_hour,
            is_new_device, session_duration_avg, risk_history_score
        ]
        return features