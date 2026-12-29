import { Modal, Button, Input, message } from 'antd';
import { CheckOutlined, CloseOutlined, LinkOutlined, SlackOutlined, TeamOutlined } from '@ant-design/icons';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

interface Props {
  open: boolean;
  order: any;
  type?: 'leave' | 'wfh' | 'late';
  onClose: () => void;
  onSuccess: () => void;
}

export default function SlackPreview({ open, order, type = 'leave', onClose, onSuccess }: Props) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const nav = useNavigate();

  useEffect(() => {
    if (open) { setRejecting(false); setReason(''); }
  }, [open]);

  if (!order) return null;

  const handleApprove = () => { message.success('Đã phê duyệt đơn trực tiếp trên Slack.'); onSuccess(); onClose(); };
  const handleReject = () => {
    if (!rejecting) { setRejecting(true); return; }
    if (!reason.trim()) return message.error('Vui lòng nhập lý do từ chối để nhân viên được biết.');
    message.success('Đã từ chối đơn trực tiếp trên Slack.'); onSuccess(); onClose();
  };

  // Khung SLA đồng bộ với quy trình mới
  const getSlaText = () => {
    if (type === 'late') return 'Trước 17:00 sau 3 ngày làm việc kể từ ngày tạo đơn';

    if (type === 'wfh') {
      if (order.status === 'Chờ BGĐ duyệt') return 'Trước 17:00 hôm nay (BGĐ)';
      return 'Trước 12:30 hôm nay (Cấp 1)';
    }

    // Nghỉ phép
    if (order.status === 'Chờ BGĐ duyệt') return 'Trước 17:00 ngày làm việc tiếp theo (BGĐ)';
    if (order.status === 'Chờ Leader duyệt') return 'Trước 17:00 hôm nay (Leader)';
    return 'Trước 12:30 hôm nay (PM)';
  };

  const getTitle = () => {
    if (type === 'late') return 'Đơn đi muộn mới cần duyệt';
    if (type === 'wfh') return 'Đơn WFH mới cần duyệt';
    return 'Đơn nghỉ phép mới cần duyệt';
  };

  return (
    <Modal title={<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><SlackOutlined style={{ color: '#4A154B', fontSize: 20 }} /><span>Xem trước thông báo trên Slack</span></div>} open={open} onCancel={onClose} footer={null} width={500}>
      <div style={{ background: '#f8f8f8', padding: 16, borderRadius: 8, border: '1px solid #ddd', marginTop: 12 }}>
        <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 4, background: '#0065DA', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 'bold' }}>H</div>
          <div><div style={{ fontWeight: 700, color: '#1d1c1d' }}>Hawee HRM Bot <span style={{ fontSize: 11, background: '#e8e8e8', padding: '1px 4px', borderRadius: 3, marginLeft: 4, fontWeight: 400, color: '#666' }}>APP</span></div><div style={{ fontSize: 12, color: '#616061' }}>Hôm nay lúc 09:15</div></div>
        </div>

        <div style={{ color: '#1d1c1d', fontSize: 14, lineHeight: 1.6 }}>
          <p style={{ fontWeight: 700, margin: '0 0 8px' }}>{getTitle()}</p>
          <div style={{ paddingLeft: 12, borderLeft: '4px solid #e8e8e8', marginBottom: 12 }}>
            <div><strong>Tên nhân viên:</strong> {order.empName}</div>
            {type === 'late' ? (
              <><div><strong>Ngày đi muộn:</strong> {order.date}</div><div><strong>Số phút:</strong> {order.minutes} phút</div></>
            ) : (
              <div><strong>Thời gian:</strong> {order.date ? order.date : `${order.startDate} - ${order.endDate}`}</div>
            )}
            <div><strong>Lý do:</strong> {order.reason}</div>
            <div><strong>Hạn chót duyệt:</strong> <span style={{ color: '#E01E5A' }}>{getSlaText()}</span></div>
          </div>

          <div style={{ fontSize: 13, color: '#616061', fontStyle: 'italic', marginBottom: 12, padding: '8px', background: '#f0f0f0', borderRadius: 4 }}><TeamOutlined /> CC: HR và các Leader/PM khác quản lý nhân viên.</div>

          {rejecting && (<div style={{ marginBottom: 12 }}><Input.TextArea placeholder="Nhập lý do từ chối (Bắt buộc)..." rows={2} value={reason} onChange={e => setReason(e.target.value)} autoFocus /></div>)}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button style={{ background: '#2BAC76', color: '#fff', border: 'none', fontWeight: 600 }} icon={<CheckOutlined />} onClick={handleApprove}>Duyệt</Button>
            <Button style={{ background: '#E01E5A', color: '#fff', border: 'none', fontWeight: 600 }} icon={<CloseOutlined />} onClick={handleReject}>{rejecting ? 'Xác nhận từ chối' : 'Từ chối'}</Button>
            <Button style={{ border: '1px solid #ddd', color: '#1d1c1d', fontWeight: 600 }} icon={<LinkOutlined />} onClick={() => { onClose(); nav('/approval'); }}>Mở App</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}