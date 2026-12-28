import './App.css';
import './i18n';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from './layouts/AdminLayout';
import AdminOverview from './pages/AdminOverview';
import Monitoring from './pages/Monitoring';
import Data from './pages/Data';
import Training from './pages/Training';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/admin" element={
          <AdminLayout>
            <AdminOverview />
          </AdminLayout>
        } />
        <Route path="/admin/data" element={<AdminLayout><Data /></AdminLayout>} />
        <Route path="/admin/training" element={<AdminLayout><Training /></AdminLayout>} />
        <Route path="/admin/monitoring" element={<AdminLayout><Monitoring /></AdminLayout>} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;