import { useTranslation } from 'react-i18next';
import { useState, useEffect } from 'react';
import { Moon, Sun, Globe, Shield } from 'lucide-react';

export default function Header() {
  const { t, i18n } = useTranslation();
  const [isDark, setIsDark] = useState(false);
  const [fontSize, setFontSize] = useState(16);

  useEffect(() => {
    if (isDark) document.body.classList.add('dark-mode');
    else document.body.classList.remove('dark-mode');
  }, [isDark]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${fontSize}px`;
  }, [fontSize]);

  const toggleLanguage = () => {
    i18n.changeLanguage(i18n.language === 'vi' ? 'en' : 'vi');
  };

  return (
    <header className="global-header">
      <div className="logo-area"><Shield size={24} /> Capyvocab</div>
      <div className="controls-area">
        <button className="control-btn" onClick={() => setIsDark(!isDark)}>
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <button className="control-btn" onClick={toggleLanguage}>
          <Globe size={18} style={{ marginRight: 6 }} />
          {i18n.language === 'vi' ? 'VI' : 'EN'}
        </button>
        <div style={{ display: 'flex', gap: 4 }}>
          <button className="control-btn" onClick={() => setFontSize(prev => Math.max(12, prev - 1))}>A-</button>
          <button className="control-btn" onClick={() => setFontSize(prev => Math.min(24, prev + 1))}>A+</button>
        </div>
      </div>
    </header>
  );
}