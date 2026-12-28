import { useState } from 'react';
import { Form, DatePicker, Select, Input, Button, message, Modal, Radio, Alert } from 'antd';
import { ArrowLeftOutlined, InfoCircleOutlined, CalendarOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import { LEAVE_TYPES, type Role } from '../data/mock';
import { countWorkingDays } from '../utils/holidays';

export default function LeaveCreat() {
  const nav = useNavigate();
  const [form] = Form.useForm();
  const [confirmModal, setConfirmModal] = useState(false);

  const currentRole = (localStorage.getItem('hicas_role') as Role) || 'Nhân viên';
  const isBGD = currentRole === 'BGĐ';

  const leaveType = Form.useWatch('leaveType', form);
  const startDate = Form.useWatch('startDate', form);
  const endDate = Form.useWatch('endDate', form);

  const isSingleDay = startDate && endDate && startDate.isSame(endDate, 'day');
  const showHalfDay = isSingleDay;
  const showMedicalDoc = leaveType === 'Nghỉ ốm';
  const isDeductFromBalance = ['Phép năm'].includes(leaveType);

  const previewDays = startDate && endDate && !endDate.isBefore(startDate, 'day')
    ? countWorkingDays(startDate, endDate)
    : 0;

  const handleSubmit = (isDraft: boolean) => {
    form.validateFields().then((values) => {
      if (isDraft) {
        message.success('Đã lưu nháp đơn nghỉ phép.');
        nav('/leave');
        return;
      }

      const currentLeaveBalance = 12;
      let calcDays = countWorkingDays(values.startDate, values.endDate);
      if (values.halfDay === 'morning' || values.halfDay === 'afternoon') calcDays = 0.5;

      if (calcDays === 0) {
        form.setFields([{ name: 'endDate', errors: ['Khoảng ngày đã chọn không có ngày làm việc nào (chỉ có T7/CN/lễ).'] }]);
        return;
      }

      if (isDeductFromBalance && calcDays > currentLeaveBalance) {
        form.setFields([{ name: 'endDate', errors: [`Số ngày phép còn lại không đủ (Cần ${calcDays} ngày, bạn chỉ còn ${currentLeaveBalance} ngày).`] }]);
        return;
      }

      setConfirmModal(true);
    }).catch(() => message.warning('Vui lòng điền đầy đủ thông tin.'));
  };

  const onConfirmSubmit = () => {
    setConfirmModal(false);
    message.success(isBGD ? 'Đơn của BGĐ tự động duyệt thành công.' : 'Gửi đơn nghỉ phép thành công.');
    setTimeout(() => nav('/leave'), 1000);
  };

  const disabledDate = (current: Dayjs) => {
    if (!current) return false;
    const today = dayjs().startOf('day');
    if (leaveType === 'Nghỉ ốm') {
      const yesterday = dayjs().subtract(1, 'day').startOf('day');
      return current < yesterday;
    }
    return current < today;
  };

  return (
    <div style={{ paddingBottom: 24, maxWidth: 640, margin: '0 auto' }}>
      <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => nav('/leave')} style={{ marginBottom: 12, paddingLeft: 0, color: '#64626A', fontWeight: 600 }}>
        Quay lại
      </Button>

      <div className="hw-card" style={{ padding: 'clamp(18px, 3vw, 28px)' }}>
        <div className="flex items-center gap-3 mb-5">
          <div style={{ width: 42, height: 42, borderRadius: 12, background: '#FFF1E7', color: '#F37021', display: 'grid', placeItems: 'center', fontSize: 19, flexShrink: 0 }}>
            <CalendarOutlined />
          </div>
          <div>
            <h1 style={{ fontSize: 'clamp(18px, 2.8vw, 22px)', fontWeight: 800, color: '#232226', margin: 0, lineHeight: 1.25 }}>
              Tạo đơn nghỉ phép
            </h1>
            <p style={{ color: '#64626A', margin: '2px 0 0', fontSize: 13 }}>
              Điền thông tin loại nghỉ và khoảng thời gian nghỉ của bạn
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

        <Form form={form} layout="vertical" requiredMark initialValues={{ leaveType: 'Phép năm', halfDay: 'full' }}>
          <Form.Item
            label={<span className="font-semibold text-[#232226]">Loại ngày nghỉ</span>}
            name="leaveType"
            rules={[{ required: true }]}
            extra={
              leaveType && (
                <span style={{ color: isDeductFromBalance ? '#F37021' : '#1E8E54', fontSize: 12.5, fontWeight: 600, marginTop: 6, display: 'block' }}>
                  <InfoCircleOutlined /> {isDeductFromBalance ? `Loại nghỉ này sẽ trừ vào quỹ phép năm của bạn.` : `Loại nghỉ này không trừ vào quỹ phép năm.`}
                </span>
              )
            }
          >
            <Select size="large" options={LEAVE_TYPES} />
          </Form.Item>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Form.Item label={<span className="font-semibold text-[#232226]">Từ ngày</span>} name="startDate" rules={[{ required: true, message: 'Chọn ngày' }]}>
              <DatePicker size="large" style={{ width: '100%' }} format="DD/MM/YYYY" disabledDate={disabledDate} placeholder="Chọn ngày" />
            </Form.Item>
            <Form.Item label={<span className="font-semibold text-[#232226]">Đến ngày</span>} name="endDate" rules={[{ required: true, message: 'Chọn ngày' }]}>
              <DatePicker size="large" style={{ width: '100%' }} format="DD/MM/YYYY" disabledDate={disabledDate} placeholder="Chọn ngày" />
            </Form.Item>
          </div>

          {startDate && endDate && !endDate.isBefore(startDate, 'day') && (
            <div style={{ marginTop: -4, marginBottom: 16, padding: '10px 14px', background: '#FFF8F2', borderRadius: 12, border: '1px solid #F8C9A8', fontSize: 13, color: '#232226' }}>
              <InfoCircleOutlined style={{ color: '#F37021', marginRight: 6 }} />
              Số ngày làm việc thực tế: <strong style={{ color: '#F37021' }}>{previewDays} ngày</strong> (đã bỏ T7, CN, ngày lễ)
            </div>
          )}

          {showHalfDay && (
            <Form.Item label={<span className="font-semibold text-[#232226]">Thời gian nghỉ</span>} name="halfDay">
              <Radio.Group className="flex flex-wrap gap-3">
                <Radio value="full">Cả ngày (1 ngày)</Radio>
                <Radio value="morning">Buổi sáng (0.5 ngày)</Radio>
                <Radio value="afternoon">Buổi chiều (0.5 ngày)</Radio>
              </Radio.Group>
            </Form.Item>
          )}

          {showMedicalDoc && (
            <div style={{ background: '#FFFBEB', padding: 14, borderRadius: 12, border: '1px solid #FDE68A', marginBottom: 16 }}>
              <Form.Item
                label={<span className="font-semibold text-[#232226]">Tên giấy tờ y tế (Bắt buộc)</span>}
                name="medicalDoc"
                rules={[{ required: true, message: 'Vui lòng nhập tên giấy tờ y tế' }]}
                style={{ margin: 0 }}
                extra="Vui lòng nhập tên giấy tờ (Ví dụ: Giấy chứng nhận nghỉ việc hưởng BHXH, Đơn thuốc...)"
              >
                <Input size="large" placeholder="Ví dụ: Giấy chứng nhận nghỉ việc hưởng BHXH..." />
              </Form.Item>
            </div>
          )}

          <Form.Item label={<span className="font-semibold text-[#232226]">Lý do nghỉ</span>} name="reason" rules={[{ required: true, message: 'Nhập lý do' }]}>
            <Input.TextArea rows={3} placeholder="Nhập lý do chi tiết..." />
          </Form.Item>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap', borderTop: '1px solid #EFECE6', paddingTop: 18 }}>
            <Button size="large" onClick={() => nav('/leave')} style={{ flex: '1 1 95px', maxWidth: 140 }}>Hủy</Button>
            <Button size="large" onClick={() => handleSubmit(true)} style={{ flex: '1 1 115px', maxWidth: 160 }}>Lưu nháp</Button>
            <Button type="primary" size="large" onClick={() => handleSubmit(false)} style={{ flex: '1 1 140px', maxWidth: 200 }}>Gửi yêu cầu</Button>
          </div>
        </Form>
      </div>

      <Modal title={<span style={{ fontWeight: 800, color: '#232226' }}>Xác nhận gửi đơn</span>} open={confirmModal} onOk={onConfirmSubmit} onCancel={() => setConfirmModal(false)} okText="Gửi đơn" cancelText="Xem lại" centered>
        <p style={{ color: '#64626A', margin: 0 }}>{isBGD
          ? "Bạn có chắc chắn muốn ghi nhận đơn nghỉ phép này không?"
          : "Bạn có chắc chắn muốn gửi đơn nghỉ phép này không?"}</p>
      </Modal>
    </div>
  );
}