import { ReactNode, useState } from 'react';
import { LayoutDashboard, Database, BrainCircuit, ShieldAlert, Bell, User, Sun, Moon, Globe } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import StickmanBackground from '../components/StickmanBackground'; // <-- Import
import './AdminLayout.css';

export default function AdminLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const [isDark, setIsDark] = useState(document.body.classList.contains('dark-mode'));

  const toggleTheme = () => {
    const newDark = !isDark;
    setIsDark(newDark);
    if (newDark) document.body.classList.add('dark-mode');
    else document.body.classList.remove('dark-mode');
  };

  const toggleLanguage = () => {
    i18n.changeLanguage(i18n.language === 'vi' ? 'en' : 'vi');
  };

  const menuItems = [
    { path: '/admin', label: t('admin.nav.overview'), icon: <LayoutDashboard size={18} /> },
    { path: '/admin/data', label: t('admin.nav.data'), icon: <Database size={18} /> },
    { path: '/admin/training', label: t('admin.nav.training'), icon: <BrainCircuit size={18} /> },
    { path: '/admin/monitoring', label: t('admin.nav.monitoring'), icon: <ShieldAlert size={18} /> },
  ];

  return (
    <div className="admin-layout-wrapper">
      {/* LỚP NỀN HOẠT HÌNH */}
      <StickmanBackground />

      <header className="admin-topbar">
        <div className="topbar-left">
          <div className="logo-area">
            <ShieldAlert size={24} className="logo-icon" />
            <span className="logo-text">Administrator</span>
          </div>
          <nav className="topbar-nav">
            {menuItems.map((item) => (
              <Link 
                key={item.path} to={item.path}
                className={`nav-link ${location.pathname === item.path ? 'active' : ''}`}
              >
                {item.icon}<span>{item.label}</span>
              </Link>
            ))}
          </nav>
        </div>

        <div className="topbar-right">
          <button className="admin-control-btn" onClick={toggleTheme}>{isDark ? <Sun size={18} /> : <Moon size={18} />}</button>
          <button className="admin-control-btn lang-btn" onClick={toggleLanguage}>
            <Globe size={16} /><span>{i18n.language === 'vi' ? 'VI' : 'EN'}</span>
          </button>
          <div className="admin-font-controls">
            <button className="admin-control-btn" onClick={() => { const size = parseInt(document.documentElement.style.fontSize || '16'); if (size > 12) document.documentElement.style.fontSize = `${size - 1}px`; }}>A-</button>
            <button className="admin-control-btn" onClick={() => { const size = parseInt(document.documentElement.style.fontSize || '16'); if (size < 24) document.documentElement.style.fontSize = `${size + 1}px`; }}>A+</button>
          </div>
          <button className="admin-control-btn"><Bell size={18} /></button>
          <div className="user-profile"><div className="avatar"><User size={16} /></div><span className="username">Admin</span></div>
        </div>
      </header>

      <main className="admin-content">
        {children}
      </main>
    </div>
  );
}