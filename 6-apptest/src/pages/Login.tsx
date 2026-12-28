import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Card, Input, Button, Typography, Form } from 'antd';
import { UserOutlined, LockOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import axios from 'axios';
import confetti from 'canvas-confetti';
import Toast from '../components/Toast';

const { Title, Text } = Typography;
const API_URL = import.meta.env.VITE_API_URL;
const API_KEY = import.meta.env.VITE_API_KEY;

export default function Login() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [requireOtp, setRequireOtp] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [messageText, setMessageText] = useState('');
  const [error, setError] = useState('');

  const roleMap: Record<string, string> = {
    'EMPLOYEE': 'Nhân viên',
    'PM': 'PM',
    'LEADER': 'Leader',
    'HR': 'HR',
    'BGD': 'BGĐ'
  };

  const handleLogin = async (values: any) => {
    setLoading(true);
    setUsername(values.username);
    setPassword(values.password);
    setMessageText('');
    setError('');

    try {
      const res = await axios.post(`${API_URL}/login`, values, {
        headers: { 'x-api-key': API_KEY }
      });
      
      if (res.data.require_otp) {
        setRequireOtp(true);
        setMessageText('Phát hiện thiết bị lạ. Vui lòng nhập mã OTP (xem Terminal Backend).');
      } else if (res.data.success) {
        confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('user', JSON.stringify(res.data.user));
        localStorage.setItem('hicas_role', roleMap[res.data.user.role] || 'Nhân viên');
        
        setMessageText("Đăng nhập thành công! Đang chuyển hướng...");
        setTimeout(() => { window.location.href = '/'; }, 2000);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (values: any) => {
    if (!otpCode) {
      setError("Vui lòng nhập mã OTP");
      return;
    }
    
    setLoading(true);
    setError('');
    setMessageText('');

    try {
      const res = await axios.post(`${API_URL}/verify-otp`, {
        username,
        otp_code: otpCode
      }, {
        headers: { 'x-api-key': API_KEY }
      });

      if (res.data.success) {
        confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('user', JSON.stringify(res.data.user));
        localStorage.setItem('hicas_role', roleMap[res.data.user.role] || 'Nhân viên');
        
        setMessageText("Xác thực OTP thành công! Đang chuyển hướng...");
        setTimeout(() => { window.location.href = '/'; }, 2000);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Mã OTP không đúng hoặc đã hết hạn');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--hicas-bg)', padding: 20 }}>
      {messageText && <Toast message={messageText} type="success" onClose={() => setMessageText('')} />}
      {error && <Toast message={error} type="error" onClose={() => setError('')} />}

      <Card style={{ width: '100%', maxWidth: 420, padding: '20px 10px', borderRadius: 20, boxShadow: '0 8px 24px rgba(0,0,0,0.05)' }}>
        <div style={{ textAlign: 'center', marginBottom: 30 }}>
          <div style={{ display: 'inline-flex', background: 'var(--hicas-orange-soft)', padding: 16, borderRadius: '50%', marginBottom: 16 }}>
            <SafetyCertificateOutlined style={{ fontSize: 40, color: 'var(--hicas-orange)' }} />
          </div>
          <Title level={3} style={{ margin: 0, fontWeight: 800 }}>HI <span style={{ color: 'var(--hicas-orange)' }}>HRM</span></Title>
          <Text type="secondary">{requireOtp ? 'Xác thực bảo mật 2 lớp' : 'Hệ thống quản trị nhân sự tập trung'}</Text>
        </div>

        {requireOtp ? (
          <Form onFinish={handleVerifyOtp} layout="vertical" size="large">
            <Form.Item label="Mã OTP (6 số)">
              <Input 
                prefix={<SafetyCertificateOutlined />} 
                placeholder="Nhập mã OTP..." 
                value={otpCode} 
                onChange={e => setOtpCode(e.target.value)} 
                maxLength={6}
              />
            </Form.Item>
            <Button 
              type="primary" 
              htmlType="submit" 
              loading={loading} 
              block 
              style={{ height: 48, fontSize: 16, background: 'var(--hicas-orange)' }}
            >
              Xác nhận OTP
            </Button>
            <Button 
              type="link" 
              block 
              onClick={() => { setRequireOtp(false); setOtpCode(''); setError(''); }} 
              style={{ marginTop: 10 }}
            >
              Quay lại
            </Button>
          </Form>
        ) : (
          <Form onFinish={handleLogin} layout="vertical" size="large">
            <Form.Item name="username" rules={[{ required: true, message: 'Vui lòng nhập tài khoản' }]}>
              <Input prefix={<UserOutlined />} placeholder="Tên đăng nhập" />
            </Form.Item>
            <Form.Item name="password" rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}>
              <Input.Password prefix={<LockOutlined />} placeholder="Mật khẩu" />
            </Form.Item>
            <Button 
              type="primary" 
              htmlType="submit" 
              loading={loading} 
              block 
              style={{ height: 48, fontSize: 16, background: 'var(--hicas-orange)' }}
            >
              Đăng nhập
            </Button>
            
            <div style={{ textAlign: 'center', marginTop: 15 }}>
              Chưa có tài khoản? <Link to="/register" style={{ color: 'var(--hicas-orange)', fontWeight: 600 }}>Đăng ký ngay</Link>
            </div>
          </Form>
        )}
      </Card>
    </div>
  );
}