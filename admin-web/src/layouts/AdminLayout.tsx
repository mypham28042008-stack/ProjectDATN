import { type ReactNode, useState } from 'react';
import {
  LayoutDashboard,
  Database,
  BrainCircuit,
  Activity,
  Settings,
  Building2,
  ShieldAlert,
  Sun,
  Moon,
  Globe,
  LogOut,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, clearSession, getUser } from '../lib/api';
import './AdminLayout.css';

export default function AdminLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [isDark, setIsDark] = useState(document.body.classList.contains('dark-mode'));
  const [fontSize, setFontSize] = useState(14.5);

  const user = getUser();
  const isPlatformOwner = String(user?.role || '').toUpperCase() === 'SUPER_ADMIN';

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.body.classList.toggle('dark-mode', next);
  };

  const adjustFont = (delta: number) => {
    const next = Math.max(12.5, Math.min(18.5, fontSize + delta));
    setFontSize(next);
    document.documentElement.style.setProperty('--base-font-size', `${next}px`);
  };

  const toggleLanguage = () => {
    i18n.changeLanguage(i18n.language === 'vi' ? 'en' : 'vi');
  };

  const handleLogout = async () => {
    try {
      await api.post('/logout');
    } catch {
      // ignore network error on sign out
    }
    clearSession();
    navigate('/login');
  };

  const menuItems = [
    { path: '/admin', label: t('admin.nav.overview'), icon: <LayoutDashboard size={15} /> },
    { path: '/admin/monitoring', label: t('admin.nav.monitoring'), icon: <Activity size={15} /> },
    { path: '/admin/data', label: t('admin.nav.data'), icon: <Database size={15} /> },
    { path: '/admin/training', label: t('admin.nav.training'), icon: <BrainCircuit size={15} /> },
    { path: '/admin/settings', label: t('admin.nav.settings'), icon: <Settings size={15} /> },
    ...(isPlatformOwner
      ? [{ path: '/admin/tenants', label: 'Khách hàng', icon: <Building2 size={15} /> }]
      : []),
  ];

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="topbar-left">
          <Link to="/admin" className="brand-mark">
            <ShieldAlert size={18} />
            <span>Administrator</span>
          </Link>
          <nav className="topbar-nav">
            {menuItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`nav-link ${location.pathname === item.path ? 'active' : ''}`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
        </div>

        <div className="topbar-right">
          {user?.role && (
            <span className={`badge ${isPlatformOwner ? 'badge-block' : 'badge-navy'}`}>
              {isPlatformOwner ? 'Chủ nền tảng' : 'Quản trị tổ chức'}
            </span>
          )}
          <div className="admin-font-controls">
            <button type="button" className="icon-btn" onClick={() => adjustFont(-1)} aria-label="Thu nhỏ chữ">A-</button>
            <button type="button" className="icon-btn" onClick={() => adjustFont(1)} aria-label="Phóng to chữ">A+</button>
          </div>
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Đổi giao diện">
            {isDark ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <button type="button" className="icon-btn" onClick={toggleLanguage}>
            <Globe size={14} />
            <span>{i18n.language === 'vi' ? 'VI' : 'EN'}</span>
          </button>
          <button type="button" className="icon-btn" onClick={handleLogout} title={user?.username || 'Admin'}>
            <LogOut size={14} />
            <span>{t('admin.nav.logout')}</span>
          </button>
        </div>
      </header>
      <main className="admin-main">{children}</main>
    </div>
  );
}
