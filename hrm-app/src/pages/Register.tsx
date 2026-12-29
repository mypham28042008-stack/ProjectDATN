import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Card, Input, Button, Typography, Form, Checkbox, Tooltip, Row, Col, message } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined, SafetyCertificateOutlined, InfoCircleOutlined } from '@ant-design/icons';
import axios from 'axios';

const { Title, Text } = Typography;

const API_URL = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:3000/api`;
const API_KEY = import.meta.env.VITE_API_KEY || 'demo_tenant_key_a_2026';
const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{4,32}$/;
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

const labelWithTip = (text: string, tip: string) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600, fontSize: 13 }}>
    {text}
    <Tooltip title={tip}>
      <InfoCircleOutlined style={{ color: '#94a3b8', fontSize: 12.5, cursor: 'help' }} />
    </Tooltip>
  </span>
);

export default function Register() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleRegister = async (values: { username: string; email: string; password: string }) => {
    setLoading(true);
    try {
      await axios.post(
        `${API_URL}/register`,
        {
          username: values.username.trim(),
          email: values.email.trim().toLowerCase(),
          password: values.password,
        },
        { headers: { 'x-api-key': API_KEY } }
      );
      message.success('Đăng ký thành công.');
      navigate('/login');
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Đăng ký thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--hicas-bg)', padding: 16 }}>
      <Card className="hw-card" style={{ width: '100%', maxWidth: 640, padding: '8px 12px', borderRadius: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: 18 }}>
          <div style={{ display: 'inline-flex', background: 'var(--hicas-orange-soft)', padding: 10, borderRadius: '50%' }}>
            <SafetyCertificateOutlined style={{ fontSize: 26, color: 'var(--hicas-orange)' }} />
          </div>
          <div>
            <Title level={4} style={{ margin: 0, fontWeight: 800, lineHeight: 1.2 }}>
              Đăng ký <span style={{ color: 'var(--hicas-orange)' }}>HI HRM</span>
            </Title>
            <Text type="secondary" style={{ fontSize: 13 }}>Tạo tài khoản nhân viên</Text>
          </div>
        </div>

        <Form onFinish={handleRegister} layout="vertical" requiredMark={false}>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                style={{ marginBottom: 14 }}
                label={labelWithTip('Tên đăng nhập', '4–32 ký tự: a-z, A-Z, 0-9, dấu _ . - (không khoảng trắng)')}
                name="username"
                rules={[
                  { required: true, message: 'Vui lòng nhập tên đăng nhập.' },
                  { pattern: USERNAME_PATTERN, message: '4–32 ký tự không dấu, số hoặc _ . -' },
                ]}
              >
                <Input size="large" prefix={<UserOutlined />} placeholder="nguyenvana_01" autoComplete="username" />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                style={{ marginBottom: 14 }}
                label={labelWithTip('Email', 'Dùng để nhận mã OTP xác minh 2 lớp')}
                name="email"
                rules={[
                  { required: true, message: 'Vui lòng nhập email.' },
                  { type: 'email', message: 'Email không hợp lệ.' },
                ]}
              >
                <Input size="large" prefix={<MailOutlined />} placeholder="ten@congty.com" autoComplete="email" />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                style={{ marginBottom: 14 }}
                label={labelWithTip('Mật khẩu', 'Tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và số')}
                name="password"
                rules={[
                  { required: true, message: 'Vui lòng nhập mật khẩu.' },
                  { pattern: PASSWORD_PATTERN, message: '≥ 8 ký tự: chữ hoa, chữ thường và số' },
                ]}
              >
                <Input.Password size="large" prefix={<LockOutlined />} placeholder="Abc12345" autoComplete="new-password" />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                style={{ marginBottom: 14 }}
                label={<span style={{ fontWeight: 600, fontSize: 13 }}>Nhập lại mật khẩu</span>}
                name="confirmPassword"
                dependencies={['password']}
                rules={[
                  { required: true, message: 'Vui lòng nhập lại mật khẩu.' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('password') === value) return Promise.resolve();
                      return Promise.reject(new Error('Mật khẩu chưa khớp.'));
                    },
                  }),
                ]}
              >
                <Input.Password size="large" prefix={<LockOutlined />} placeholder="Nhập lại mật khẩu" autoComplete="new-password" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            style={{ marginBottom: 14 }}
            name="agreement"
            valuePropName="checked"
            rules={[{ validator: (_, value) => (value ? Promise.resolve() : Promise.reject(new Error('Cần đồng ý Chính sách bảo mật.'))) }]}
          >
            <Checkbox style={{ fontSize: 13 }}>
              Tôi đồng ý với <a href="/privacy" target="_blank" rel="noopener noreferrer">Chính sách bảo mật</a>
            </Checkbox>
          </Form.Item>

          <Button type="primary" htmlType="submit" loading={loading} block style={{ height: 42, fontSize: 15, fontWeight: 600, background: 'var(--hicas-orange)' }}>
            Đăng ký
          </Button>

          <div style={{ textAlign: 'center', marginTop: 12, fontSize: 13.5 }}>
            Đã có tài khoản? <Link to="/login" style={{ color: 'var(--hicas-orange)', fontWeight: 600 }}>Đăng nhập</Link>
          </div>
        </Form>
      </Card>
    </div>
  );
}
