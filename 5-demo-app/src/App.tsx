import './App.css';
import './i18n';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import Header from './components/Header';
import Dashboard from './pages/Dashboard';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={
          <div className="login-layout-wrapper">
            <Header />
            <Login />
          </div>
        } />
        <Route path="/register" element={
          <div className="login-layout-wrapper">
            <Header />
            <Register />
          </div>
        } />
        <Route path="*" element={<Navigate to="/login" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;