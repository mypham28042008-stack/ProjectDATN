import { useState } from 'react';
import axios from 'axios';
import { Eye, EyeOff, Loader2, UserPlus, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import Toast from '../components/Toast';
import "./Login.css";

// THAY ĐỔI IP TẠI ĐÂY
const API_URL = 'http://172.16.41.106:3000/api';

export default function Register() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isShaking, setIsShaking] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(''); setMessage('');

    try {
      const response = await axios.post(`${API_URL}/register`, {
        username, password, email: `${username}@capyvocab.com`
      });
      if (response.status === 201 || response.status === 200) {
        confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
        setMessage("Đăng ký thành công! Đang chuyển hướng...");
        setTimeout(() => navigate('/login'), 2500);
      }
    } catch (err: any) {
      if (err.response && err.response.data) {
        setError(err.response.data.message || "Lỗi đăng ký");
      } else {
        setError("Mất kết nối Server.");
      }
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 500);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="world-3d-container">
      {message && <Toast message={message} type="success" onClose={() => setMessage('')} />}
      {error && <Toast message={error} type="error" onClose={() => setError('')} />}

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

      <div className={`tilt-card-wrapper ${isShaking ? 'shake' : ''}`}>
        <div className="card-content">
          <div className="header">
            <UserPlus size={40} color="var(--primary)" style={{ marginBottom: '10px' }} />
            <h2>Đăng ký tài khoản</h2>
            <p>Tạo tài khoản mới để trải nghiệm</p>
          </div>

          <form onSubmit={handleRegister} className="form">
            <div className="input-group">
              <label>Tên đăng nhập</label>
              <input type="text" value={username} onChange={e => setUsername(e.target.value)} required placeholder="Nhập tên đăng nhập" />
            </div>
            
            <div className="input-group">
              <label>Mật khẩu</label>
              <div className="password-wrapper">
                <input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} required placeholder="Nhập mật khẩu" />
                <button type="button" className="eye-btn" onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>
            
            <button type="submit" className="submit-btn" disabled={loading}>
              {loading ? <Loader2 className="spinner" size={24} /> : 'Đăng ký'}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '15px', fontSize: '0.9rem' }}>
            Đã có tài khoản? <Link to="/login" style={{ color: 'var(--primary)' }}>Đăng nhập</Link>
          </div>
        </div>
      </div>
    </div>
  );
}