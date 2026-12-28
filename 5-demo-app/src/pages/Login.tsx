import { useState, useRef, useEffect } from 'react';
import type { MouseEvent } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Loader2, Sparkles, Sun, Moon, Globe, ShieldCheck, KeyRound, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import Toast from '../components/Toast';
import './Login.css';

// BẠN NHỚ ĐỔI IP TẠI ĐÂY NẾU TEST TRÊN ĐIỆN THOẠI
const API_URL = 'http://172.16.41.106:3000/api'; 

export default function Login() {
  const { t, i18n } = useTranslation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isShaking, setIsShaking] = useState(false);
  
  // --- STATE CHO OTP ---
  const [requireOtp, setRequireOtp] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpArray, setOtpArray] = useState(['', '', '', '', '', '']);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [isDark, setIsDark] = useState(document.body.classList.contains('dark-mode'));

  const cardRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [isHovering, setIsHovering] = useState(false);
  const [isTouching, setIsTouching] = useState(false);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    setIsHovering(true);
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rotateX = ((y - centerY) / centerY) * -8;
    const rotateY = ((x - centerX) / centerX) * 8;
    setTilt({ x: rotateX, y: rotateY });
  };

  const handleMouseLeave = () => {
    setIsHovering(false);
    setTilt({ x: 0, y: 0 });
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    setIsTouching(true);
    const touch = e.touches[0];
    const rect = cardRef.current.getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rotateX = ((y - centerY) / centerY) * -15;
    const rotateY = ((x - centerX) / centerX) * 15;
    setTilt({ x: rotateX, y: rotateY });
  };

  const handleTouchEnd = () => {
    setIsTouching(false);
    setTilt({ x: 0, y: 0 });
  };

  const toggleTheme = () => {
    const newDark = !isDark;
    setIsDark(newDark);
    if (newDark) document.body.classList.add('dark-mode');
    else document.body.classList.remove('dark-mode');
  };

  const toggleLanguage = () => {
    i18n.changeLanguage(i18n.language === 'vi' ? 'en' : 'vi');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(''); setMessage('');

    try {
      const response = await axios.post(`${API_URL}/login`, { username, password });
      const data = response.data;
      
      if (data.require_otp) {
        setRequireOtp(true);
        setOtpArray(['', '', '', '', '', '']);
        setMessage("Yêu cầu xác thực OTP. Vui lòng kiểm tra Terminal Backend!");
        setTimeout(() => inputRefs.current[0]?.focus(), 100);
      } else if (data.success) {
        confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
        setMessage("Đăng nhập thành công! Đang chuyển hướng...");
        setTimeout(() => { window.location.href = '/'; }, 2500);
      }
    } catch (err: any) {
      if (err.response && err.response.data) {
        setError(err.response.data.message || "Sai tài khoản hoặc mật khẩu");
      } else {
        setError("Mất kết nối Server.");
      }
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 500);
    } finally {
      setLoading(false);
    }
  };

  // Xử lý nhập 6 ô OTP
  const handleOtpChange = (index: number, value: string) => {
    if (isNaN(Number(value))) return; // Chỉ cho nhập số

    const newOtp = [...otpArray];
    newOtp[index] = value.substring(value.length - 1); // Chỉ lấy ký tự cuối
    setOtpArray(newOtp);
    setOtpCode(newOtp.join(''));

    // Tự động chuyển sang ô tiếp theo
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpArray[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length < 6) {
      setError('Vui lòng nhập đủ 6 số OTP');
      return;
    }
    setLoading(true); setError(''); setMessage('');

    try {
      const response = await axios.post(`${API_URL}/verify-otp`, { username, otp_code: otpCode });
      
      if (response.data.success) {
        confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
        setMessage("Xác thực OTP thành công! Đang chuyển hướng...");
        setTimeout(() => { window.location.href = '/'; }, 2500);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Mã OTP không đúng hoặc đã hết hạn');
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 500);
      // Xóa trắng các ô để nhập lại
      setOtpArray(['', '', '', '', '', '']);
      setOtpCode('');
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const isInteracting = isHovering || isTouching;

  return (
    <div className="world-3d-container">
      {message && <Toast message={message} type="success" onClose={() => setMessage('')} />}
      {error && <Toast message={error} type="error" onClose={() => setError('')} />}

      <div className="mobile-controls">
        <button onClick={toggleTheme}>{isDark ? <Sun size={18} /> : <Moon size={18} />}</button>
        <button onClick={toggleLanguage}><Globe size={18} /><span style={{fontSize: '0.7rem', marginLeft: '4px', fontWeight: 'bold'}}>{i18n.language === 'vi' ? 'VI' : 'EN'}</span></button>
        <button onClick={() => { const size = parseInt(document.documentElement.style.fontSize || '16'); if (size > 12) document.documentElement.style.fontSize = `${size - 1}px`; }}>A-</button>
        <button onClick={() => { const size = parseInt(document.documentElement.style.fontSize || '16'); if (size < 24) document.documentElement.style.fontSize = `${size + 1}px`; }}>A+</button>
      </div>

      <div className="ambient-light light-1"></div>
      <div className="ambient-light light-2"></div>
      <div className="parallax-layer bg-layer"><div className="obj-3d cloud obj-cloud-1"></div><div className="obj-3d cloud obj-cloud-2"></div></div>
      <div className="parallax-layer fg-layer">
        <div className="obj-3d book-3d"><div className="book-cover"></div><div className="book-pages"></div></div>
        <div className="obj-3d globe-3d"><div className="globe-inner"></div></div>
        <div className="obj-3d star-3d"><Sparkles size={40} color="#fbbf24" /></div>
      </div>

      <div className="capy-img-runner">
        <div className="capy-sprite-wrapper">
          <img src="/images/capy-1.png" alt="capy1" className="capy-frame frame-1" />
          <img src="/images/capy-2.png" alt="capy2" className="capy-frame frame-2" />
        </div>
      </div>

      <div className={`tilt-card-wrapper ${isShaking ? 'shake' : ''} ${!isInteracting ? 'idle-float' : ''}`} ref={cardRef} onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd} style={{ transform: isInteracting ? `perspective(1000px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` : undefined }}>
        <div className="card-content">
          
          {requireOtp ? (
            /* --- GIAO DIỆN OTP MỚI --- */
            <div className="otp-container fade-in">
              <div className="header" style={{ marginBottom: '20px' }}>
                <div className="icon-wrapper" style={{ display: 'flex', justifyContent: 'center', marginBottom: '15px' }}>
                  <div style={{ background: 'rgba(139, 92, 246, 0.1)', padding: '16px', borderRadius: '50%' }}>
                    <ShieldCheck size={40} color="var(--primary)" />
                  </div>
                </div>
                <h2 style={{ fontSize: '1.5rem', marginBottom: '8px' }}>Xác thực 2 lớp</h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: '1.4' }}>
                  Hệ thống phát hiện thiết bị lạ. Vui lòng nhập mã OTP 6 số đã được gửi đến bạn.
                </p>
              </div>

              <form onSubmit={handleVerifyOtp} className="form">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '25px' }}>
                  {otpArray.map((digit, index) => (
                    <input
                      key={index}
                      ref={el => { inputRefs.current[index] = el; }}
                      type="text"
                      value={digit}
                      onChange={e => handleOtpChange(index, e.target.value)}
                      onKeyDown={e => handleOtpKeyDown(index, e)}
                      maxLength={1}
                      style={{
                        width: '45px', height: '55px', fontSize: '1.5rem', textAlign: 'center',
                        fontWeight: 'bold', borderRadius: '10px', border: '2px solid var(--border-color)',
                        background: 'var(--bg-page)', color: 'var(--text-main)', outline: 'none',
                        transition: 'all 0.2s', caretColor: 'var(--primary)'
                      }}
                      onFocus={(e) => e.target.style.borderColor = 'var(--primary)'}
                      onBlur={(e) => e.target.style.borderColor = 'var(--border-color)'}
                    />
                  ))}
                </div>
                
                <button type="submit" className="submit-btn" disabled={loading || otpCode.length < 6}>
                  {loading ? <Loader2 className="spinner" size={24} /> : 'Xác nhận'}
                </button>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '20px', fontSize: '0.85rem' }}>
                  <button 
                    type="button" 
                    onClick={() => { setRequireOtp(false); setOtpArray(['', '', '', '', '', '']); }}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <ArrowLeft size={14} /> Quay lại
                  </button>
                  <span style={{ color: 'var(--text-muted)' }}>Chưa nhận được mã?</span>
                </div>
              </form>
            </div>
          ) : (
            /* --- GIAO DIỆN ĐĂNG NHẬP CŨ --- */
            <>
              <div className="header">
                <h2>{t('login.title')}</h2>
                <p>Chinh phục những điều mới!</p>
              </div>

              <form onSubmit={handleLogin} className="form">
                <div className="input-group">
                  <label>{t('login.username')}</label>
                  <input type="text" value={username} onChange={e => setUsername(e.target.value)} required placeholder="Nhập tên đăng nhập" />
                </div>
                <div className="input-group">
                  <label>{t('login.password')}</label>
                  <div className="password-wrapper">
                    <input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} required placeholder="Nhập mật khẩu" />
                    <button type="button" className="eye-btn" onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={20} /> : <Eye size={20} />}</button>
                  </div>
                </div>
                <button type="submit" className="submit-btn" disabled={loading}>{loading ? <Loader2 className="spinner" size={24} /> : t('login.submit')}</button>
              </form>
              
              <div style={{ textAlign: 'center', marginTop: '15px', fontSize: '0.9rem' }}>
                Chưa có tài khoản? <Link to="/register" style={{ color: 'var(--primary)' }}>Đăng ký ngay</Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}