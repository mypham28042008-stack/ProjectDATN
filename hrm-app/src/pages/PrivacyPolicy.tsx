import { Card, Typography, Button, Divider } from 'antd';
import { useNavigate } from 'react-router-dom';
import { SafetyCertificateOutlined } from '@ant-design/icons';

const { Title, Paragraph, Text } = Typography;

export default function PrivacyPolicy() {
  const navigate = useNavigate();

  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '40px 20px',
        background: 'var(--hicas-bg)',
      }}
    >
      <Card
        style={{
          maxWidth: 700,
          width: '100%',
          borderRadius: 16,
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.06)',
          padding: '12px 16px',
        }}
      >
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <SafetyCertificateOutlined
            style={{ fontSize: 48, color: 'var(--hicas-orange)', marginBottom: 16 }}
          />
          <Title level={2} style={{ margin: '0 0 8px 0' }}>
            Chính sách Bảo mật
          </Title>
          <Text type="secondary">
            Cam kết bảo vệ dữ liệu và quyền riêng tư của người dùng
          </Text>
        </div>

        <Divider style={{ margin: '24px 0' }} />

        {/* Intro */}
        <Paragraph style={{ fontSize: '1rem', lineHeight: 1.8 }}>
          Chúng tôi tôn trọng quyền riêng tư của bạn và cam kết bảo vệ mọi thông tin cá nhân được cung cấp khi sử dụng hệ thống. Chính sách này giải thích minh bạch cách chúng tôi thu thập, lưu trữ và bảo mật dữ liệu của bạn.
        </Paragraph>

        {/* Section 1 */}
        <Title level={4} style={{ marginTop: 24 }}>
          1. Phạm vi và mục đích thu thập thông tin
        </Title>
        <Paragraph style={{ fontSize: '1rem', lineHeight: 1.8 }}>
          Để đảm bảo nguyên tắc thu thập dữ liệu tối thiểu, hệ thống chỉ yêu cầu và ghi nhận các thông tin cần thiết sau:
        </Paragraph>
        <ul style={{ fontSize: '1rem', lineHeight: 1.8, paddingLeft: 20 }}>
          <li>
            <Text strong>Địa chỉ Email:</Text> Được sử dụng duy nhất cho mục đích gửi mã xác thực một lần (OTP) và cảnh báo bảo mật khi phát hiện hoạt động đăng nhập bất thường.
          </li>
          <li>
            <Text strong>Địa chỉ IP (tự động):</Text> Được ghi nhận tạm thời nhằm phục vụ cơ chế bảo vệ tài khoản và phòng chống các truy cập trái phép.
          </li>
        </ul>

        {/* Section 2 */}
        <Title level={4} style={{ marginTop: 24 }}>
          2. Biện pháp bảo vệ và mã hóa dữ liệu
        </Title>
        <Paragraph style={{ fontSize: '1rem', lineHeight: 1.8 }}>
          Toàn bộ dữ liệu định danh (bao gồm Email và Địa chỉ IP) đều được mã hóa và lưu trữ theo các tiêu chuẩn an toàn thông tin nghiêm ngặt. Ngay cả trong trường hợp phát sinh sự cố an ninh mạng đối với hệ thống lưu trữ, dữ liệu của bạn vẫn ở trạng thái được mã hóa và không thể bị đọc hoặc khai thác trái phép.
        </Paragraph>

        {/* Section 3 */}
        <Title level={4} style={{ marginTop: 24 }}>
          3. Chính sách chia sẻ thông tin với bên thứ ba
        </Title>
        <Paragraph style={{ fontSize: '1rem', lineHeight: 1.8 }}>
          Chúng tôi <Text strong>không</Text> bán, trao đổi, cho thuê hoặc chia sẻ thông tin cá nhân của bạn cho bất kỳ bên thứ ba nào vì mục đích thương mại hay tiếp thị. Dữ liệu chỉ được tiết lộ trong trường hợp có yêu cầu bắt buộc bằng văn bản từ cơ quan nhà nước có thẩm quyền theo quy định của pháp luật.
        </Paragraph>

        {/* Commitment Box */}
        <div
          style={{
            marginTop: 32,
            padding: '16px 20px',
            background: 'var(--hicas-orange-soft)',
            borderRadius: 12,
            borderLeft: '4px solid var(--hicas-orange)',
          }}
        >
          <Text strong style={{ fontSize: '1rem' }}>
            Cam kết của chúng tôi
          </Text>
          <Paragraph style={{ margin: '8px 0 0 0', lineHeight: 1.7 }}>
            Bảo mật thông tin và an toàn tài khoản của bạn là ưu tiên hàng đầu trong quá trình vận hành hệ thống. Chúng tôi liên tục rà soát và nâng cấp các biện pháp kỹ thuật để duy trì sự tin tưởng của bạn.
          </Paragraph>
        </div>

        <Button
  type="primary"
  block
  onClick={() => navigate('/login')}
  style={{ marginTop: 28, height: 48, fontSize: 16, borderRadius: 10, fontWeight: 500 }}
>
  Đã hiểu và quay lại
</Button>
      </Card>
    </div>
  );
}