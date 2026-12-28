import { useState } from 'react';
import { Form, DatePicker, Select, Input, Button, message, Modal, Alert } from 'antd';
import { ArrowLeftOutlined, LaptopOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import { APPROVERS, type Role } from '../data/mock';
import { isWorkingDay } from '../utils/holidays';

export default function WFHCreat() {
  const nav = useNavigate();
  const [form] = Form.useForm();
  const [confirmModal, setConfirmModal] = useState(false);

  const currentRole = (localStorage.getItem('hicas_role') as Role) || 'Nhân viên';
  const isEmployee = currentRole === 'Nhân viên';
  const isBGD = currentRole === 'BGĐ';

  const handleSubmit = (isDraft: boolean) => {
    form.validateFields().then((values) => {
      if (isDraft) {
        message.success('Đã lưu nháp đơn WFH.');
        nav('/wfh'); return;
      }

      const diffDays = values.endDate.diff(values.startDate, 'day') + 1;
      if (diffDays > 3) {
        form.setFields([{ name: 'endDate', errors: ['Số ngày WFH tối đa trong 1 lần là 3 ngày.'] }]);
        return;
      }

      const usedThisMonth = 2;
      if (usedThisMonth + diffDays > 5) {
        form.setFields([{ name: 'endDate', errors: ['Số ngày WFH còn lại của bạn không đủ để thực hiện đơn này.'] }]);
        return;
      }

      setConfirmModal(true);
    }).catch(() => message.warning('Vui lòng điền đủ thông tin.'));
  };

  const onConfirm = () => {
    setConfirmModal(false);
    message.success(isBGD ? 'Đơn của BGĐ tự động duyệt thành công.' : 'Gửi đơn WFH thành công.');
    setTimeout(() => nav('/wfh'), 1000);
  };

  const disabledDate = (current: Dayjs) => {
    if (!current) return false;
    const d = current.startOf('day');
    if (d < dayjs().startOf('day')) return true;       // chặn quá khứ
    if (!isWorkingDay(d)) return true;                 // chặn T7, CN, lễ
    return false;
  };

  return (
    <div style={{ paddingBottom: 24, maxWidth: 640, margin: '0 auto' }}>
      <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => nav('/wfh')} style={{ marginBottom: 12, paddingLeft: 0, color: '#64626A', fontWeight: 600 }}>
        Quay lại
      </Button>

      <div className="hw-card" style={{ padding: 'clamp(18px, 3vw, 28px)' }}>
        <div className="flex items-center gap-3 mb-5">
          <div style={{ width: 42, height: 42, borderRadius: 12, background: '#FFF1E7', color: '#F37021', display: 'grid', placeItems: 'center', fontSize: 19, flexShrink: 0 }}>
            <LaptopOutlined />
          </div>
          <div>
            <h1 style={{ fontSize: 'clamp(18px, 2.8vw, 22px)', fontWeight: 800, color: '#232226', margin: 0, lineHeight: 1.25 }}>
              Tạo đơn WFH
            </h1>
            <p style={{ color: '#64626A', margin: '2px 0 0', fontSize: 13 }}>
              Đăng ký làm việc từ xa (tối đa 3 ngày/lần, 5 ngày/tháng)
            </p>
          </div>
        </div>

        {isBGD && (
          <Alert
            message="Bạn là Ban Giám đốc. Đơn của bạn sẽ được ghi nhận tự động (Không cần duyệt)."
            type="info"
            showIcon
            style={{ marginBottom: 20, borderRadius: 14, background: '#FFF8F2', border: '1px solid #F8C9A8' }}
          />
        )}

        <Form form={form} layout="vertical" requiredMark initialValues={{ approver: !isEmployee ? 'BGD' : undefined }}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Form.Item label={<span className="font-semibold text-[#232226]">Ngày bắt đầu</span>} name="startDate" rules={[{ required: true, message: 'Chọn ngày bắt đầu' }]}>
              <DatePicker size="large" style={{ width: '100%' }} format="DD/MM/YYYY" disabledDate={disabledDate} placeholder="Chọn ngày" />
            </Form.Item>
            <Form.Item label={<span className="font-semibold text-[#232226]">Ngày kết thúc</span>} name="endDate" rules={[{ required: true, message: 'Chọn ngày kết thúc' }]}>
              <DatePicker size="large" style={{ width: '100%' }} format="DD/MM/YYYY" disabledDate={disabledDate} placeholder="Chọn ngày" />
            </Form.Item>
          </div>

          {isEmployee && (
            <Form.Item label={<span className="font-semibold text-[#232226]">Người duyệt</span>} name="approver" rules={[{ required: true, message: 'Chọn người duyệt' }]}>
              <Select size="large" placeholder="Chọn Leader/PM quản lý trực tiếp" options={APPROVERS} />
            </Form.Item>
          )}

          <Form.Item
            label={<span className="font-semibold text-[#232226]">Lý do WFH</span>}
            name="reason"
            rules={[{ required: true, message: 'Vui lòng nhập lý do WFH' }]}
          >
            <Input.TextArea rows={3} placeholder="Nhập lý do chi tiết..." />
          </Form.Item>

          {isEmployee && (
            <div className="hw-soft-box" style={{ fontSize: 12.5, color: '#64626A', fontStyle: 'italic', marginBottom: 20, padding: '10px 14px' }}>
              * Hệ thống sẽ tự động gửi thông báo và CC cho HR và tất cả người quản lý của bạn.
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap', borderTop: '1px solid #EFECE6', paddingTop: 18 }}>
            <Button size="large" onClick={() => nav('/wfh')} style={{ flex: '1 1 95px', maxWidth: 140 }}>Hủy</Button>
            <Button size="large" onClick={() => handleSubmit(true)} style={{ flex: '1 1 115px', maxWidth: 160 }}>Lưu nháp</Button>
            <Button type="primary" size="large" onClick={() => handleSubmit(false)} style={{ flex: '1 1 140px', maxWidth: 200 }}>Gửi yêu cầu</Button>
          </div>
        </Form>
      </div>

      <Modal title={<span style={{ fontWeight: 800, color: '#232226' }}>Xác nhận gửi đơn</span>} open={confirmModal} onOk={onConfirm} onCancel={() => setConfirmModal(false)} okText="Gửi đơn" cancelText="Xem lại" centered>
        <p style={{ color: '#64626A', margin: 0 }}>{isBGD
          ? "Bạn có chắc chắn muốn ghi nhận đơn WFH này không?"
          : "Bạn có chắc chắn muốn gửi đơn WFH này không?"}</p>
      </Modal>
    </div>
  );
}