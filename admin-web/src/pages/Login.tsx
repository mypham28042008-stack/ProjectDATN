import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Lock, User, ExternalLink, Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api, setSession } from '../lib/api';

const ALLOWED_PORTAL_ROLES = new Set(['SUPER_ADMIN', 'TENANT_ADMIN', 'ADMIN']);
const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{4,32}$/;

export default function AdminLogin() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [requireOtp, setRequireOtp] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const finishLogin = (token: string, user: any) => {
    const role = String(user?.role || '').toUpperCase();
    if (!ALLOWED_PORTAL_ROLES.has(role)) {
      setError('Tài khoản nghiệp vụ (HRM/nhân viên) không có quyền truy cập cổng quản trị.');
      return;
    }
    setSession(token, user);
    navigate('/admin');
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim();
    if (!USERNAME_PATTERN.test(cleanUser)) {
      setError('Tên đăng nhập gồm 4–32 ký tự không dấu, số hoặc dấu _ . - (không khoảng trắng).');
      return;
    }
    if (!password) {
      setError('Vui lòng nhập mật khẩu.');
      return;
    }
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await api.post('/login', { username: cleanUser, password, client_type: 'admin' });
      if (res.data.require_otp) {
        setRequireOtp(true);
        setPreviewUrl(res.data.dev_preview_url || null);
        setInfo(res.data.message);
      } else if (res.data.token) {
        finishLogin(res.data.token, res.data.user);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || t('login.disconnect'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    const cleanOtp = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setError('Vui lòng nhập đúng mã OTP gồm 6 chữ số.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/verify-otp', {
        username: username.trim(),
        otp_code: cleanOtp,
        client_type: 'admin',
      });
      if (res.data.token) {
        finishLogin(res.data.token, res.data.user);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Mã OTP không đúng hoặc đã hết hạn.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/resend-otp', { username: username.trim() });
      setPreviewUrl(res.data.dev_preview_url || null);
      setInfo(res.data.message || 'Đã gửi lại mã OTP mới.');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không gửi lại được mã OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: 'var(--surf-bg)' }}>
      <div className="card" style={{ width: '100%', maxWidth: 440, padding: 30, borderTop: '3px solid var(--surf-navy)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <div className="kpi-icon navy" style={{ width: 44, height: 44 }}>
            <ShieldAlert size={22} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--surf-navy)' }}>
              {requireOtp ? t('login.otp_title') : t('login.title')}
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--surf-text-muted)' }}>
              {requireOtp ? t('login.otp_desc') : t('login.subtitle')}
            </p>
          </div>
        </div>

        {error && <div className="alert-box alert-error">{error}</div>}
        {info && <div className="alert-box alert-info">{info}</div>}
        {previewUrl && (
          <a href={previewUrl} target="_blank" rel="noreferrer" className="btn" style={{ width: '100%', marginBottom: 14 }}>
            <ExternalLink size={14} /> Mở hộp thư test OTP (Ethereal)
          </a>
        )}

        {!requireOtp ? (
          <form onSubmit={handleLogin} style={{ display: 'grid', gap: 15 }}>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 600 }}>
              {t('login.username')}
              <div style={{ position: 'relative' }}>
                <User size={15} style={{ position: 'absolute', left: 11, top: 12, color: 'var(--surf-text-muted)' }} />
                <input
                  className="input"
                  style={{ paddingLeft: 34 }}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ví dụ: platform_admin hoặc tenant_a_admin"
                  autoComplete="username"
                  required
                />
              </div>
              <span className="field-hint">4–32 ký tự: a-z, 0-9, _ . -</span>
            </label>

            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 600 }}>
              {t('login.password')}
              <div style={{ position: 'relative' }}>
                <Lock size={15} style={{ position: 'absolute', left: 11, top: 12, color: 'var(--surf-text-muted)' }} />
                <input
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  style={{ paddingLeft: 34, paddingRight: 38 }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu quản trị"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Hiện hoặc ẩn mật khẩu"
                  style={{ position: 'absolute', right: 7, top: 7, border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--surf-text-muted)', padding: 4 }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <span className="field-hint">Quyền quản trị (SUPER_ADMIN / TENANT_ADMIN)</span>
            </label>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', padding: '11px 16px', marginTop: 4 }}>
              {loading ? t('login.loading') : t('login.submit')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} style={{ display: 'grid', gap: 14 }}>
            <label style={{ display: 'grid', gap: 5, fontSize: 13.5, fontWeight: 600 }}>
              Mã OTP (6 chữ số)
              <input
                className="input mono"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                inputMode="numeric"
                style={{ textAlign: 'center', fontSize: 22, letterSpacing: 8 }}
                required
              />
              <span className="field-hint">6 chữ số gửi tới email của <strong>{username}</strong></span>
            </label>
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', padding: '11px 16px' }}>
              {loading ? t('login.loading') : t('login.otp_submit')}
            </button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" onClick={handleResend} disabled={loading} style={{ flex: 1 }}>
                {t('login.resend_otp')}
              </button>
              <button type="button" className="btn" onClick={() => { setRequireOtp(false); setOtpCode(''); setError(''); setPreviewUrl(null); }} style={{ flex: 1 }}>
                {t('login.back')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
