import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import Home from './pages/Home';

// Import các trang
import WFHList from './pages/WFHList';
import WFHCreat from './pages/WFHCreat';
import WFHDetail from './pages/WFHDetail';
import LeaveList from './pages/LeaveList';
import LeaveCreat from './pages/LeaveCreat';
import LeaveBalance from './pages/LeaveBalance';
import LeaveDetail from './pages/LeaveDetail';
import MyProfile from './pages/MyProfile';
import LateList from './pages/LateList';
import LateCreat from './pages/LateCreat';
import LateDetail from './pages/LateDetail';
import Approval from './pages/Approval';
import AdminSettings from './pages/AdminSettings';
import Timesheet from './pages/Timesheet';
import OrderManagement from './pages/OrderManagement';
import PrivacyPolicy from './pages/PrivacyPolicy';
// Import trang Login và Register
import Login from './pages/Login';
import Register from './pages/Register';

// Component kiểm tra quyền truy cập
const ProtectedRoute = () => {
  const token = localStorage.getItem('token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
};

export default function App() {
  return (
    <Routes>
      {/* 1. Các route công khai */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} /> {/* Đã thêm Route Đăng ký */}

      {/* 2. Các Route được bảo vệ (Phải đăng nhập mới vào được) */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/profile" element={<MyProfile />} />
          <Route path="/timesheet" element={<Timesheet />} />

          <Route path="/wfh" element={<WFHList />} />
          <Route path="/wfh/create" element={<WFHCreat />} />
          <Route path="/wfh/detail/:id" element={<WFHDetail />} />

          <Route path="/leave" element={<LeaveList />} />
          <Route path="/leave/create" element={<LeaveCreat />} />
          <Route path="/leave/balance" element={<LeaveBalance />} />
          <Route path="/leave/detail/:id" element={<LeaveDetail />} />

          <Route path="/late" element={<LateList />} />
          <Route path="/late/create" element={<LateCreat />} />
          <Route path="/late/detail/:id" element={<LateDetail />} />

          <Route path="/approval" element={<Approval />} />
          <Route path="/admin-settings" element={<AdminSettings />} />
          <Route path="/order-management" element={<OrderManagement />} />
        </Route>
      </Route>
      
      <Route path="/privacy" element={<PrivacyPolicy />} />
      {/* 3. Bất kỳ đường dẫn lạ nào cũng đá về trang chủ */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}