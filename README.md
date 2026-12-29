# Hệ thống Xác thực Thích ứng & Phát hiện Đăng nhập Bất thường

## Cấu trúc thư mục
- `api-server/` — Backend Node.js + Express + WebSocket (xác thực thích ứng, mã hóa AES-256-GCM + RSA-OAEP, HMAC blind index, gửi email OTP, quản trị đa tổ chức).
- `ml-service/` — Dịch vụ AI Python/FastAPI + LightGBM (18 đặc trưng đồng bộ giữa huấn luyện và suy luận, trả về `ALLOW` / `REQUIRE_OTP` / `BLOCK`).
- `admin-web/` — Giao diện quản trị React (tổng quan, giám sát realtime, kiểm tra mã hóa, mô hình ML, cấu hình ngưỡng).
- `hrm-app/` — Ứng dụng HRM demo tích hợp đăng nhập/đăng ký/OTP.
- `docker-compose.yml` — Khởi chạy PostgreSQL, ML Service, API Server và Admin Web.

## 1. Khởi tạo khóa & biến môi trường
```bash
cd api-server
cp .env.example .env
npm install
npm run gen-keys
```
Dán các khóa sinh ra vào `api-server/.env`, và dán cùng `ML_API_KEY` vào `ml-service/.env`.

## 2. Cấu hình Gmail gửi mã OTP
Tài khoản gửi mặc định trong `.env.example` là `mypham20041978@gmail.com`:
1. Bật xác minh 2 bước trong tài khoản Google.
2. Tạo **App Password** 16 ký tự cho ứng dụng Mail.
3. Điền vào `SMTP_PASS` trong `api-server/.env` (không commit file `.env` lên GitHub).

Nếu để trống/chưa cấu hình mật khẩu ứng dụng, hệ thống tự động chuyển sang hộp thư test **Ethereal** (`USE_ETHEREAL_FALLBACK=true`).

## 3. Chạy bằng Docker Compose
```bash
docker compose up -d --build
docker compose exec api-server node scripts/seed-users.js
```
Chạy app HRM:
```bash
cd hrm-app
npm install
npm run dev -- --port 5174
```

## 4. Huấn luyện lại mô hình ML
```bash
cd ml-service
pip install -r requirements.txt
python src/algorithms/train.py --csv ./data/rba-dataset.csv --limit 300000 --no-gui
```

## 5. Cách thu thập địa chỉ IP
`api-server` bật `app.set('trust proxy', true)` và đọc IP theo thứ tự:
- Qua reverse proxy/cloud (Render, Cloudflare, Nginx): Express đọc từ header `X-Forwarded-For`.
- Trực tiếp (local/LAN): đọc từ `req.socket.remoteAddress`, tự cắt tiền tố `::ffff:`.
- Trên môi trường local/LAN (`127.0.0.1`, `192.168.x.x`), IP là địa chỉ nội bộ nên không tra được quốc gia/ASN công cộng; khi triển khai sau proxy trên Internet sẽ nhận IP public thật của người dùng.
