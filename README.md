# HỆ THỐNG XÁC THỰC THÍCH ỨNG VÀ PHÁT HIỆN ĐĂNG NHẬP BẤT THƯỜNG

Dự án bao gồm 4 thành phần chính:
1. **Database (PostgreSQL)** chạy qua Docker.
2. **AI Service (Python/FastAPI)** xử lý mô hình LightGBM.
3. **Backend API (Node.js)** xử lý logic xác thực, rate limit, mã hóa.
4. **Frontend (React)** bao gồm Admin Web và Demo App.

---

## YÊU CẦU HỆ THỐNG
- Đã cài đặt **Docker Desktop** (đang chạy).
- Đã cài đặt **Node.js** (phiên bản 18+).
- Đã cài đặt **Python** (phiên bản 3.10+).

---

## HƯỚNG DẪN KHỞI CHẠY (MỞ 5 TERMINAL RIÊNG BIỆT)

### BƯỚC 1: Khởi động Database (Terminal 1)
```powershell
# Mở Terminal tại thư mục gốc của dự án
1. 
docker-compose up -d

2.

cd 3-ml-service

# Kích hoạt môi trường ảo (Windows)
.\venv\Scripts\activate

# Chạy FastAPI server
python -m uvicorn src.main:app --host 0.0.0.0 --port 8000 --reload

3.
cd 2-api-server
node src/server.js

4.
cd 4-admin-web
npm run dev

5.
cd 6-apptest
npm run dev

6.
cd 3-ml-service
.\venv\Scripts\activate
python src/algorithms/train.py

7.
DANH SÁCH TÀI KHOẢN TEST
(Mật khẩu mặc định cho tất cả tài khoản là: 123456)

Tài khoản quản lý:

hr_admin (Quyền: HR)

pm_admin (Quyền: PM)

leader_admin (Quyền: LEADER)

bgd_admin (Quyền: BGĐ)

Tài khoản nhân viên:

nhanvien_01 (Quyền: EMPLOYEE)

8.

MỘT SỐ LƯU Ý KHI CHẠY
Nếu Terminal báo lỗi thiếu thư viện (Node hoặc Python), hãy chạy npm install hoặc pip install -r requirements.txt tương ứng.

Nếu Web Admin báo "Mất kết nối Server", hãy kiểm tra xem file .env trong thư mục 4-admin-web đã trỏ đúng IP Backend chưa.