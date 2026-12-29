import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, Input, Button, Typography, Form } from 'antd';
import { UserOutlined, LockOutlined, SafetyCertificateOutlined, MailOutlined } from '@ant-design/icons';
import axios from 'axios';
import confetti from 'canvas-confetti';
import Toast from '../components/Toast';

const { Title, Text } = Typography;

const API_URL = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:3000/api`;
const API_KEY = import.meta.env.VITE_API_KEY || 'demo_tenant_key_a_2026';
const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{4,32}$/;

const roleMap: Record<string, string> = {
  SUPER_ADMIN: 'BGĐ',
  TENANT_ADMIN: 'HR',
  EMPLOYEE: 'Nhân viên',
  PM: 'PM',
  LEADER: 'Leader',
  HR: 'HR',
  BGD: 'BGĐ',
};

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [requireOtp, setRequireOtp] = useState(false);
  const [username, setUsername] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [messageText, setMessageText] = useState('');
  const [error, setError] = useState('');

  const completeSignIn = (data: any, msg: string) => {
    confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    localStorage.setItem('hicas_role', roleMap[data.user?.role] || 'Nhân viên');
    setMessageText(msg);
    setTimeout(() => { window.location.href = '/'; }, 1000);
  };

  const handleLogin = async (values: { username: string; password: string }) => {
    setLoading(true);
    setUsername(values.username.trim());
    setMessageText('');
    setError('');
    setPreviewUrl(null);
    try {
      const res = await axios.post(
        `${API_URL}/login`,
        { username: values.username.trim(), password: values.password },
        { headers: { 'x-api-key': API_KEY } }
      );
      if (res.data.require_otp) {
        setRequireOtp(true);
        setPreviewUrl(res.data.dev_preview_url || null);
        setMessageText(res.data.message || 'Nhập mã OTP 6 chữ số đã gửi về email.');
      } else if (res.data.success) {
        completeSignIn(res.data, 'Đăng nhập thành công.');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanOtp = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setError('Nhập đúng 6 chữ số OTP.');
      return;
    }
    setLoading(true);
    setError('');
    setMessageText('');
    try {
      const res = await axios.post(
        `${API_URL}/verify-otp`,
        { username, otp_code: cleanOtp },
        { headers: { 'x-api-key': API_KEY } }
      );
      if (res.data.success) completeSignIn(res.data, 'Xác thực OTP thành công.');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Mã OTP không đúng hoặc đã hết hạn.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.post(`${API_URL}/resend-otp`, { username }, { headers: { 'x-api-key': API_KEY } });
      setPreviewUrl(res.data.dev_preview_url || null);
      setMessageText(res.data.message || 'Đã gửi lại mã OTP.');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không gửi lại được mã OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--hicas-bg)', padding: 16 }}>
      {messageText && <Toast message={messageText} type="success" onClose={() => setMessageText('')} />}
      {error && <Toast message={error} type="error" onClose={() => setError('')} />}

      <Card className="hw-card" style={{ width: '100%', maxWidth: 400, padding: '8px 10px', borderRadius: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: 20 }}>
          <div style={{ display: 'inline-flex', background: 'var(--hicas-orange-soft)', padding: 10, borderRadius: '50%' }}>
            <SafetyCertificateOutlined style={{ fontSize: 26, color: 'var(--hicas-orange)' }} />
          </div>
          <div>
            <Title level={4} style={{ margin: 0, fontWeight: 800, lineHeight: 1.2 }}>
              HI <span style={{ color: 'var(--hicas-orange)' }}>HRM</span>
            </Title>
            <Text type="secondary" style={{ fontSize: 13 }}>{requireOtp ? 'Xác thực OTP' : 'Đăng nhập hệ thống'}</Text>
          </div>
        </div>

        {requireOtp ? (
          <Form onFinish={handleVerifyOtp} layout="vertical" requiredMark={false}>
            <Form.Item label={<span style={{ fontWeight: 600, fontSize: 13 }}>Mã OTP (6 chữ số)</span>} style={{ marginBottom: 14 }}>
              <Input
                size="large"
                prefix={<SafetyCertificateOutlined />}
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                maxLength={6}
                inputMode="numeric"
                style={{ letterSpacing: 6, fontWeight: 600, textAlign: 'center' }}
              />
            </Form.Item>
            {previewUrl && (
              <div style={{ marginBottom: 12, textAlign: 'center' }}>
                <a href={previewUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--hicas-orange)', fontSize: 13 }}>
                  <MailOutlined /> Mở hộp thư OTP
                </a>
              </div>
            )}
            <Button type="primary" htmlType="submit" loading={loading} block style={{ height: 42, fontSize: 15, fontWeight: 600, background: 'var(--hicas-orange)' }}>
              Xác nhận
            </Button>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
              <Button type="link" onClick={handleResendOtp} disabled={loading} style={{ padding: 0 }}>Gửi lại mã</Button>
              <Button type="link" onClick={() => { setRequireOtp(false); setOtpCode(''); setError(''); setPreviewUrl(null); }} style={{ padding: 0 }}>Quay lại</Button>
            </div>
          </Form>
        ) : (
          <Form onFinish={handleLogin} layout="vertical" requiredMark={false}>
            <Form.Item
              style={{ marginBottom: 14 }}
              label={<span style={{ fontWeight: 600, fontSize: 13 }}>Tên đăng nhập</span>}
              name="username"
              rules={[
                { required: true, message: 'Vui lòng nhập tên đăng nhập.' },
                { pattern: USERNAME_PATTERN, message: '4–32 ký tự không dấu, số hoặc _ . -' },
              ]}
            >
              <Input size="large" prefix={<UserOutlined />} placeholder="nhanvien_01" autoComplete="username" />
            </Form.Item>

            <Form.Item
              style={{ marginBottom: 16 }}
              label={<span style={{ fontWeight: 600, fontSize: 13 }}>Mật khẩu</span>}
              name="password"
              rules={[{ required: true, message: 'Vui lòng nhập mật khẩu.' }]}
            >
              <Input.Password size="large" prefix={<LockOutlined />} placeholder="Mật khẩu" autoComplete="current-password" />
            </Form.Item>

            <Button type="primary" htmlType="submit" loading={loading} block style={{ height: 42, fontSize: 15, fontWeight: 600, background: 'var(--hicas-orange)' }}>
              Đăng nhập
            </Button>

            <div style={{ textAlign: 'center', marginTop: 12, fontSize: 13.5 }}>
              Chưa có tài khoản? <Link to="/register" style={{ color: 'var(--hicas-orange)', fontWeight: 600 }}>Đăng ký</Link>
            </div>
          </Form>
        )}
      </Card>
    </div>
  );
}
