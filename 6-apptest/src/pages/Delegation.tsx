import { useState, useEffect } from 'react';
import { Form, Select, Button, Input, message, Alert, DatePicker, Table, Tag } from 'antd';
import { SafetyCertificateOutlined, UserSwitchOutlined } from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { APPROVERS, type Role } from '../data/mock';

const mockHistory = [
  { id: '1', delegatorId: 'PM001', delegator: 'Trần Thị B (PM)', delegatee: 'Hoàng Văn E (Leader)', from: '01/11/2026', to: '05/11/2026', status: 'Hết hiệu lực' },
  { id: '2', delegatorId: 'PM001', delegator: 'Trần Thị B (PM)', delegatee: 'Nguyễn Văn F (Leader)', from: '10/11/2026', to: '15/11/2026', status: 'Đang hiệu lực' },
  { id: '3', delegatorId: 'LD001', delegator: 'Hoàng Văn E (Leader)', delegatee: 'Nguyễn Văn F (Leader)', from: '20/11/2026', to: '22/11/2026', status: 'Đang hiệu lực' },
];

export default function Delegation() {
  const [currentRole, setCurrentRole] = useState<Role>('Nhân viên');
  const [currentUserId, setCurrentUserId] = useState('NV001');
  const [form] = Form.useForm();

  useEffect(() => {
    const savedRole = localStorage.getItem('hicas_role') as Role;
    const savedId = localStorage.getItem('hicas_userId');
    if (savedRole) setCurrentRole(savedRole);
    if (savedId) setCurrentUserId(savedId);
  }, []);

  if (!['PM', 'Leader'].includes(currentRole)) {
    return (
      <div style={{ padding: '60px 20px', textAlign: 'center', background: '#fff', borderRadius: 14, marginTop: 20 }}>
        <SafetyCertificateOutlined style={{ fontSize: 48, color: '#a7acb3', marginBottom: 16 }} />
        <h2 style={{ fontSize: 20, fontWeight: 600, color: '#14233C', margin: '0 0 8px' }}>Không có quyền truy cập</h2>
        <p style={{ color: '#687384', fontSize: 14 }}>
          Tính năng ủy quyền duyệt chỉ dành cho PM và Leader. <br />
          (Ban Giám đốc không sử dụng tính năng này).
        </p>
      </div>
    );
  }

  const handleSave = () => {
    form.validateFields().then(() => {
      message.success('Đã lưu cấu hình ủy quyền thành công.');
      form.resetFields();
    }).catch(() => message.warning('Vui lòng điền đủ thông tin.'));
  };

  const disabledDate = (current: Dayjs) => {
    return current && current < dayjs().startOf('day');
  };

  const myHistory = mockHistory.filter(h => h.delegatorId === currentUserId);

  const historyColumns = [
    { title: 'Người nhận ủy quyền', dataIndex: 'delegatee', key: 'delegatee', width: 180 },
    { title: 'Từ ngày', dataIndex: 'from', key: 'from', width: 120 },
    { title: 'Đến ngày', dataIndex: 'to', key: 'to', width: 120 },
    { title: 'Trạng thái', dataIndex: 'status', key: 'status', width: 140, render: (s: string) => <Tag color={s === 'Đang hiệu lực' ? 'green' : 'default'}>{s}</Tag> },
  ];

  const availableApprovers = APPROVERS.filter(a => a.value !== localStorage.getItem('hicas_role'));

  return (
    <div style={{ paddingBottom: 24, maxWidth: 800, margin: '0 auto' }}>
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, color: '#14233C', margin: 0 }}>Cấu hình ủy quyền duyệt</h1>
        <p style={{ color: '#687384', margin: '4px 0 0', fontSize: 13 }}>Chỉ định người duyệt thay trong thời gian bạn đi vắng</p>
      </div>

      <div className="hw-card" style={{ padding: 24, marginBottom: 24 }}>
        <Alert
          message="Lưu ý quan trọng"
          description="Trong thời gian ủy quyền, người được ủy quyền sẽ nhận được thông báo và có quyền duyệt/từ chối các đơn thuộc thẩm quyền của bạn."
          type="info"
          showIcon
          style={{ marginBottom: 20 }}
        />

        <Form form={form} layout="vertical">
          <Form.Item label="Người nhận ủy quyền" name="delegatee" rules={[{ required: true, message: 'Chọn người nhận ủy quyền' }]}>
            <Select placeholder="Chọn PM/Leader có quyền duyệt" options={availableApprovers} />
          </Form.Item>

          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <Form.Item label="Từ ngày" name="from" rules={[{ required: true, message: 'Chọn ngày' }]} style={{ flex: '1 1 200px', minWidth: 0 }}>
              <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" disabledDate={disabledDate} />
            </Form.Item>
            <Form.Item label="Đến ngày" name="to" rules={[{ required: true, message: 'Chọn ngày' }]} style={{ flex: '1 1 200px', minWidth: 0 }}>
              <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" disabledDate={disabledDate} />
            </Form.Item>
          </div>

          <Form.Item label="Ghi chú lý do" name="note">
            <Input.TextArea rows={2} placeholder="Ví dụ: Tôi đi công tác từ ngày..." />
          </Form.Item>

          <Button type="primary" icon={<UserSwitchOutlined />} onClick={handleSave} style={{ marginTop: 8 }}>
            Lưu cấu hình ủy quyền
          </Button>
        </Form>
      </div>

      <div className="hw-card" style={{ padding: '16px 20px' }}>
        <h3 style={{ fontSize: 16, fontWeight: 600, color: '#14233C', margin: '0 0 16px' }}>Lịch sử ủy quyền của tôi</h3>
        {myHistory.length > 0 ? (
          <Table dataSource={myHistory} columns={historyColumns} rowKey="id" pagination={false} size="small" scroll={{ x: 600 }} />
        ) : (
          <div style={{ textAlign: 'center', padding: '20px 0', color: '#687384' }}>Bạn chưa có lịch sử ủy quyền nào.</div>
        )}
      </div>
    </div>
  );
}