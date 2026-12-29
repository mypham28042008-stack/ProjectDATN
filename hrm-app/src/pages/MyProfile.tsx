import { useState, useEffect } from 'react';
import { Form, Select, Button, message, Alert, Tag, DatePicker } from 'antd';
import {
  ArrowLeftOutlined, UserOutlined, SaveOutlined, EditOutlined,
  CheckCircleFilled, PlusOutlined, MinusCircleOutlined, SafetyCertificateOutlined, TeamOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';

const PM_OPTIONS = [
  { value: 'Trần Thị B', label: 'Trần Thị B (PM Dự án Alpha)' },
  { value: 'Nguyễn Văn G', label: 'Nguyễn Văn G (PM Dự án Beta)' },
  { value: 'Lê Hoàng H', label: 'Lê Hoàng H (PM Dự án Gamma)' },
];

const LEADER_OPTIONS = [
  { value: 'Hoàng Văn E', label: 'Hoàng Văn E (Leader Team 1)' },
  { value: 'Nguyễn Văn F', label: 'Nguyễn Văn F (Leader Team 2)' },
  { value: 'Lý Thị K', label: 'Lý Thị K (Leader Team 3)' },
];

export default function MyProfile() {
  const nav = useNavigate();
  const [form] = Form.useForm();
  const currentRole = localStorage.getItem('hicas_role') || 'Nhân viên';

  const [profileData, setProfileData] = useState<{ pms: any[], leaders: any[] }>({
    pms: [{ name: 'Trần Thị B', startDate: '01/01/2026' }],
    leaders: [{ name: 'Hoàng Văn E', startDate: '01/01/2026' }],
  });
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    const savedData = localStorage.getItem('hicas_profile');
    if (savedData) setProfileData(JSON.parse(savedData));
  }, []);

  if (currentRole !== 'Nhân viên') {
    return (
      <div className="hw-card" style={{ padding: '60px 20px', textAlign: 'center', marginTop: 20 }}>
        <div style={{ width: 72, height: 72, borderRadius: 20, background: '#FAF9F6', border: '1px solid #E6E2DA', display: 'grid', placeItems: 'center', margin: '0 auto 16px' }}>
          <SafetyCertificateOutlined style={{ fontSize: 34, color: '#9E9A93' }} />
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: '#232226', margin: '0 0 8px' }}>Không có quyền truy cập</h2>
        <p style={{ color: '#64626A', fontSize: 14, margin: 0 }}>Tính năng khai báo người quản lý chỉ dành cho Nhân viên.</p>
      </div>
    );
  }

  const handleSave = () => {
    form.validateFields().then((values) => {
      const newPms = (values.pms || []).filter((p: any) => p && p.pmName).map((p: any) => ({ name: p.pmName, startDate: p.startDate.format('DD/MM/YYYY') }));
      const newLeaders = (values.leaders || []).filter((l: any) => l && l.leaderName).map((l: any) => ({ name: l.leaderName, startDate: l.startDate.format('DD/MM/YYYY') }));
      const newData = { pms: newPms, leaders: newLeaders };
      setProfileData(newData);
      localStorage.setItem('hicas_profile', JSON.stringify(newData));
      setIsEditing(false);
      message.success('Cập nhật danh sách người quản lý thành công.');
    }).catch(() => message.warning('Vui lòng điền đầy đủ thông tin.'));
  };

  const renderManagerRow = (field: any, remove: (index: number) => void, fieldsLength: number, type: 'pm' | 'leader') => {
    const { key, name, ...restField } = field;
    const nameKey = type === 'pm' ? 'pmName' : 'leaderName';
    const options = type === 'pm' ? PM_OPTIONS : LEADER_OPTIONS;
    const placeholder = type === 'pm' ? 'Chọn PM' : 'Chọn Leader';

    return (
      <div key={key} style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <Form.Item {...restField} name={[name, nameKey]} rules={[{ required: true, message: type === 'pm' ? 'Chọn PM' : 'Chọn Leader' }]} style={{ flex: '1 1 180px', minWidth: 0, marginBottom: 0 }}>
          <Select size="large" placeholder={placeholder} options={options} />
        </Form.Item>
        <Form.Item {...restField} name={[name, 'startDate']} rules={[{ required: true, message: 'Chọn ngày' }]} style={{ flex: '1 1 140px', minWidth: 0, marginBottom: 0 }}>
          <DatePicker size="large" placeholder="Ngày bắt đầu" style={{ width: '100%' }} format="DD/MM/YYYY" />
        </Form.Item>
        {fieldsLength > 1 && (
          <Button type="text" danger icon={<MinusCircleOutlined />} onClick={() => remove(name)} style={{ flexShrink: 0 }} />
        )}
      </div>
    );
  };

  return (
    <div style={{ paddingBottom: 24, maxWidth: 720, margin: '0 auto' }}>
      <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => nav(-1)} style={{ marginBottom: 12, paddingLeft: 0, color: '#64626A', fontWeight: 600 }}>
        Quay lại
      </Button>

      <div className="hw-card" style={{ padding: 'clamp(18px, 3vw, 28px)' }}>
        <div className="flex items-center gap-3 mb-5">
          <div style={{ width: 42, height: 42, borderRadius: 12, background: '#FFF1E7', color: '#F37021', display: 'grid', placeItems: 'center', fontSize: 19, flexShrink: 0 }}>
            <UserOutlined />
          </div>
          <div>
            <h1 style={{ fontSize: 'clamp(18px, 2.8vw, 22px)', fontWeight: 800, color: '#232226', margin: 0, lineHeight: 1.25 }}>
              Thông tin nhân sự
            </h1>
            <p style={{ color: '#64626A', margin: '3px 0 0', fontSize: 13 }}>
              Khai báo danh sách PM và Leader. Ngày bắt đầu giúp hệ thống xác định đúng người duyệt cho các đơn cũ.
            </p>
          </div>
        </div>

        {!isEditing ? (
          <div>
            <Alert
              message={<span style={{ fontWeight: 700, color: '#1E6F42' }}>Thông tin người quản lý hiện tại</span>}
              type="success"
              showIcon
              icon={<CheckCircleFilled />}
              style={{ marginBottom: 20, borderRadius: 14, background: '#F2FAF5', border: '1px solid #BBE4C9' }}
            />

            <div className="space-y-3 mb-6">
              <div className="hw-soft-box p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 font-bold text-[#232226] text-sm min-w-[200px]">
                  <TeamOutlined style={{ color: '#F37021' }} /> Quản lý dự án (PM)
                </div>
                <div className="flex gap-2 flex-wrap flex-1 sm:justify-end">
                  {profileData.pms.length > 0 ? profileData.pms.map((pm, index) => (
                    <Tag color="blue" key={index} style={{ padding: '5px 12px', fontSize: 13, margin: 0, borderRadius: 10, fontWeight: 600 }}>
                      {pm.name} <span style={{ opacity: 0.75, fontSize: 11.5, fontWeight: 400 }}>(Từ {pm.startDate})</span>
                    </Tag>
                  )) : <span style={{ color: '#9E9A93', fontSize: 13 }}>Chưa khai báo</span>}
                </div>
              </div>

              <div className="hw-soft-box p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 font-bold text-[#232226] text-sm min-w-[200px]">
                  <TeamOutlined style={{ color: '#F37021' }} /> Quản lý trực tiếp (Leader)
                </div>
                <div className="flex gap-2 flex-wrap flex-1 sm:justify-end">
                  {profileData.leaders.length > 0 ? profileData.leaders.map((ld, index) => (
                    <Tag color="orange" key={index} style={{ padding: '5px 12px', fontSize: 13, margin: 0, borderRadius: 10, fontWeight: 600 }}>
                      {ld.name} <span style={{ opacity: 0.75, fontSize: 11.5, fontWeight: 400 }}>(Từ {ld.startDate})</span>
                    </Tag>
                  )) : <span style={{ color: '#9E9A93', fontSize: 13 }}>Chưa khai báo</span>}
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="primary"
                size="large"
                icon={<EditOutlined />}
                className="w-full sm:w-auto"
                onClick={() => {
                  form.setFieldsValue({
                    pms: profileData.pms.map(p => ({ pmName: p.name, startDate: dayjs(p.startDate, 'DD/MM/YYYY') })),
                    leaders: profileData.leaders.map(l => ({ leaderName: l.name, startDate: dayjs(l.startDate, 'DD/MM/YYYY') }))
                  });
                  setIsEditing(true);
                }}
              >
                Cập nhật thông tin
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <Form form={form} layout="vertical">
              <div className="hw-soft-box" style={{ padding: '16px 16px 4px', marginBottom: 18, borderLeft: '4px solid #F37021' }}>
                <h3 style={{ fontSize: 15, fontWeight: 800, color: '#232226', marginBottom: 14 }}>Danh sách Quản lý dự án (PM)</h3>
                <Form.List name="pms">
                  {(fields, { add, remove }) => (
                    <>
                      {fields.map((field) => renderManagerRow(field, remove, fields.length, 'pm'))}
                      <Form.Item>
                        <Button type="dashed" size="large" onClick={() => add()} block icon={<PlusOutlined />}>Thêm PM khác</Button>
                      </Form.Item>
                    </>
                  )}
                </Form.List>
              </div>

              <div className="hw-soft-box" style={{ padding: '16px 16px 4px', marginBottom: 20, borderLeft: '4px solid #232226' }}>
                <h3 style={{ fontSize: 15, fontWeight: 800, color: '#232226', marginBottom: 14 }}>Danh sách Quản lý trực tiếp (Leader)</h3>
                <Form.List name="leaders">
                  {(fields, { add, remove }) => (
                    <>
                      {fields.map((field) => renderManagerRow(field, remove, fields.length, 'leader'))}
                      <Form.Item>
                        <Button type="dashed" size="large" onClick={() => add()} block icon={<PlusOutlined />}>Thêm Leader khác</Button>
                      </Form.Item>
                    </>
                  )}
                </Form.List>
              </div>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap', borderTop: '1px solid #EFECE6', paddingTop: 18 }}>
                <Button size="large" onClick={() => setIsEditing(false)} style={{ flex: '1 1 100px', maxWidth: 150 }}>Hủy</Button>
                <Button type="primary" size="large" icon={<SaveOutlined />} onClick={handleSave} style={{ flex: '1 1 150px', maxWidth: 210 }}>Lưu thông tin</Button>
              </div>
            </Form>
          </div>
        )}
      </div>
    </div>
  );
}