import type { ReactNode } from 'react';
import './i18n';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from './layouts/AdminLayout';
import AdminLogin from './pages/Login';
import AdminOverview from './pages/AdminOverview';
import Monitoring from './pages/Monitoring';
import Data from './pages/Data';
import Training from './pages/Training';
import Settings from './pages/Settings';
import Platform from './pages/Platform';
import { getToken } from './lib/api';

function Protected({ children }: { children: ReactNode }) {
  return getToken() ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<AdminLogin />} />
        <Route path="/admin" element={<Protected><AdminLayout><AdminOverview /></AdminLayout></Protected>} />
        <Route path="/admin/monitoring" element={<Protected><AdminLayout><Monitoring /></AdminLayout></Protected>} />
        <Route path="/admin/data" element={<Protected><AdminLayout><Data /></AdminLayout></Protected>} />
        <Route path="/admin/training" element={<Protected><AdminLayout><Training /></AdminLayout></Protected>} />
        <Route path="/admin/settings" element={<Protected><AdminLayout><Settings /></AdminLayout></Protected>} />
        <Route path="/admin/tenants" element={<Protected><AdminLayout><Platform /></AdminLayout></Protected>} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
