import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Card, Input, Button, Typography, message, Form, Checkbox } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import axios from 'axios';

const { Title, Text } = Typography;
const API_URL = import.meta.env.VITE_API_URL;
const API_KEY = import.meta.env.VITE_API_KEY;

export default function Register() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleRegister = async (values: any) => {
    setLoading(true);
    try {
      await axios.post(`${API_URL}/register`, values, {
        headers: { 'x-api-key': API_KEY }
      });
      message.success('Đăng ký thành công! Vui lòng đăng nhập.');
      navigate('/login');
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Đăng ký thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--hicas-bg)', padding: 20 }}>
      <Card className="hw-card" style={{ width: '100%', maxWidth: 420, padding: '20px 10px' }}>
        <div style={{ textAlign: 'center', marginBottom: 30 }}>
          <div className="anim-pulse-soft" style={{ display: 'inline-flex', background: 'var(--hicas-orange-soft)', padding: 16, borderRadius: '50%', marginBottom: 16 }}>
            <SafetyCertificateOutlined style={{ fontSize: 40, color: 'var(--hicas-orange)' }} />
          </div>
          <Title level={3} style={{ margin: 0, fontWeight: 800 }}>Đăng ký <span style={{ color: 'var(--hicas-orange)' }}>HI</span></Title>
          <Text type="secondary">Tạo tài khoản nhân viên mới</Text>
        </div>
        
        <Form onFinish={handleRegister} layout="vertical" size="large">
          <Form.Item name="username" rules={[{ required: true, message: 'Vui lòng nhập tài khoản' }]}>
            <Input prefix={<UserOutlined />} placeholder="Tên đăng nhập" />
          </Form.Item>
          
          <Form.Item name="email" rules={[{ required: true, message: 'Vui lòng nhập Email' }, { type: 'email', message: 'Email không hợp lệ' }]}>
            <Input prefix={<MailOutlined />} placeholder="Địa chỉ Email (để nhận OTP)" />
          </Form.Item>
          
          <Form.Item name="password" rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }, { min: 8, message: 'Mật khẩu phải dài ít nhất 8 ký tự' }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="Mật khẩu (ít nhất 8 ký tự)" />
          </Form.Item>
          
          <Form.Item name="agreement" valuePropName="checked" rules={[{ validator: (_, value) => value ? Promise.resolve() : Promise.reject(new Error('Bạn phải đồng ý với điều khoản!')) }]}>
            <Checkbox style={{ fontSize: '0.85rem' }}>
              Tôi đồng ý với <a href="/privacy" target="_blank" rel="noopener noreferrer">Chính sách bảo mật</a>.
            </Checkbox>
          </Form.Item>

          <Button type="primary" htmlType="submit" loading={loading} block style={{ height: 48, fontSize: 16 }}>
            Đăng ký
          </Button>
          
          <div style={{ textAlign: 'center', marginTop: 15 }}>
            Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
          </div>
        </Form>
      </Card>
    </div>
  );
}