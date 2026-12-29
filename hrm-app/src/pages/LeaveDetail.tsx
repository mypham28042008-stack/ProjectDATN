import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Descriptions, Timeline, Button, Tag, Divider, Modal, Input, message, Alert, Form, Space, Select } from 'antd';
import { ArrowLeftOutlined, CheckCircleTwoTone, StopOutlined, WarningOutlined, ClockCircleOutlined, CheckOutlined, CloseOutlined, EditOutlined, HistoryOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { useState } from 'react';
import dayjs from 'dayjs';
import StatusTag from '../components/StatusTag';
import { leaveOrders } from '../data/mock';
import { getProxyOrders } from '../utils/proxyOrders';

export default function LeaveDetail() {
  const nav = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isHRAdjustAction = searchParams.get('action') === 'hr-adjust';
  const fromApproval = searchParams.get('from') === 'approval';

  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isHRAdjustModalOpen, setIsHRAdjustModalOpen] = useState(false);

  const [reason, setReason] = useState('');
  const [adjustDecision, setAdjustDecision] = useState<'Đã duyệt (Hợp thức hóa)' | 'Từ chối' | 'Hủy'>('Đã duyệt (Hợp thức hóa)');
  const [adjustNote, setAdjustNote] = useState('');

  const allLeaveOrders = [...leaveOrders, ...getProxyOrders('leave')];
  const order = allLeaveOrders.find(o => o.id === id) || leaveOrders[0];

  const currentRole = localStorage.getItem('hicas_role') || 'Nhân viên';
  const currentUserId = localStorage.getItem('hicas_userId') || 'NV001';

  const isOwner = order?.empId === currentUserId;
  const isHR = currentRole === 'HR';
  const canHRAdjust = isHR && isHRAdjustAction && !isOwner;

  const canCancel = isOwner && ['Lưu tạm', 'Chờ duyệt'].includes(order?.status);

  const canApproveHere = fromApproval && !isOwner && (
    (currentRole === 'PM' && order?.status === 'Chờ duyệt') ||
    (currentRole === 'Leader' && order?.status === 'Chờ duyệt') ||
    (currentRole === 'BGĐ' && order?.status === 'Chờ duyệt')
  );

  const shouldShowSlaBanner = (
    (currentRole === 'PM' && order?.status === 'Chờ duyệt') ||
    (currentRole === 'Leader' && order?.status === 'Chờ duyệt') ||
    (currentRole === 'BGĐ' && order?.status === 'Chờ duyệt')
  );

  const getSlaBannerText = () => {
    if (order?.status === 'Chờ duyệt') {
      if (currentRole === 'Leader') return 'Hạn chót duyệt: 17:00 hôm nay';
      if (currentRole === 'BGĐ') return 'Hạn chót duyệt: 17:00 ngày làm việc tiếp theo';
      return 'Hạn chót duyệt: 12:30 hôm nay';
    }
    return '';
  };

  const handleBack = () => { nav(-1); };
  const handleCancel = () => { message.success('Đã hủy đơn.'); setIsCancelModalOpen(false); handleBack(); };
  const handleApprove = () => { message.success('Đã duyệt đơn.'); nav('/approval'); };
  const handleReject = () => {
    if (!reason.trim()) return message.error('Vui lòng nhập lý do từ chối.');
    message.error('Đã từ chối đơn.'); setIsRejectModalOpen(false); nav('/approval');
  };

  const handleHRAdjustDecision = () => {
    if (!adjustNote.trim()) {
      return message.error('Vui lòng nhập lý do chỉnh sửa để lưu vào lịch sử.');
    }
    const logEntry = {
      orderId: order.id,
      oldStatus: order.status,
      newStatus: adjustDecision,
      note: adjustNote,
      adjustedBy: 'HR',
      adjustedAt: dayjs().format('DD/MM/YYYY HH:mm'),
    };
    console.log('📝 Log chỉnh sửa quyết định:', logEntry);
    message.success(`Đã cập nhật quyết định thành "${adjustDecision}" và lưu log.`);
    setIsHRAdjustModalOpen(false);
    setAdjustNote('');
    nav('/complaint');
  };

  const getTimelineItems = () => {
    if (!order) return [];

    let items: any[] = [
      { id: '1', title: 'Tạo đơn', time: '03/11/2026 08:30', user: `${order.empName} (${order.empId})`, color: '#64626A' },
      { id: '2', title: 'Gửi yêu cầu duyệt', time: '03/11/2026 09:15', user: `${order.empName} (${order.empId})`, color: '#FAAD14' },
    ];

    if (order.isProxy) {
      items.unshift({
        id: 'proxy_create',
        title: 'HR/Admin tạo đơn hộ',
        time: order.createdAt || '--',
        user: order.createdBy || 'HR',
        note: `Ghi chú: ${order.proxyNote || 'Nhân viên quên khai báo, HR/Admin tạo hộ.'}`,
        color: '#722ED1'
      });
    }

    const isManagerCreated = order.empId.startsWith('PM') || order.empId.startsWith('LD') || order.empId.startsWith('HR') || order.empId.startsWith('AD');

    if (order.status === 'Từ chối') {
      const rejectUser = isManagerCreated ? 'Ban Giám đốc' : (order.approver || 'Quản lý trực tiếp');
      items.push({ id: 'reject', title: 'Từ chối đơn', time: '03/11/2026 10:30', user: rejectUser, rejectReason: 'Khối lượng công việc trong tuần cao, cần nhân viên có mặt tại văn phòng để phối hợp.', color: '#F5222D' });
    } else {
      if (!isManagerCreated) {
        if (['Đã duyệt'].includes(order.status)) {
          items.push({ id: 'pm_approve', title: 'Phê duyệt', time: '03/11/2026 10:00', user: 'Trần Thị B (PM)', note: 'Đã xem xét, đồng ý cho nhân viên nghỉ phép.', color: '#52C41A' });
          items.push({ id: 'leader_approve', title: 'Phê duyệt', time: '03/11/2026 15:00', user: 'Hoàng Văn E (Leader)', note: 'Đã xem xét và đồng ý duyệt đơn.', color: '#52C41A' });
          if (order.days >= 3) {
            items.push({ id: 'bgd_approve', title: 'Phê duyệt', time: '04/11/2026 14:00', user: 'Ban Giám đốc', note: 'Đã xem xét và duyệt đơn.', color: '#52C41A' });
          }
        }
      } else {
        if (['Đã duyệt'].includes(order.status)) {
          items.push({ id: 'bgd_approve', title: 'Phê duyệt', time: '03/11/2026 10:00', user: 'Ban Giám đốc', note: 'Đã xem xét và duyệt đơn.', color: '#52C41A' });
        }
      }

      if (order.status === 'Chờ duyệt') {
        items.push({ id: 'pending_approval', title: 'Chờ duyệt', time: '--', user: isManagerCreated ? 'Ban Giám đốc' : (order.approver || 'Quản lý trực tiếp'), color: '#FAAD14' });
      }
    }

    if (isHRAdjustAction && order.status === 'Đã duyệt (Hợp thức hóa)') {
      items.push({
        id: 'hr_adjust',
        title: 'HR chỉnh sửa quyết định',
        time: '05/11/2026 14:20',
        user: 'Lê Thị H (HR)',
        note: `Đổi trạng thái: "${order.status}" → "Đã duyệt (Hợp thức hóa)". Lý do: Nhân viên cung cấp đủ minh chứng trao đổi với quản lý trước khi nghỉ.`,
        color: '#722ED1'
      });
    }
    return items;
  };

  if (!order) return <div>Không tìm thấy đơn.</div>;
  const timelineItems = getTimelineItems();

  return (
    <div style={{ paddingBottom: 24, maxWidth: 820, margin: '0 auto' }}>
      <Button type="text" icon={<ArrowLeftOutlined />} onClick={handleBack} style={{ marginBottom: 12, paddingLeft: 0, color: '#64626A', fontWeight: 600 }}>
        Quay lại
      </Button>

      <div className="hw-card" style={{ padding: 'clamp(16px, 3vw, 26px)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
          <div>
            <h1 style={{ fontSize: 'clamp(19px, 3vw, 23px)', fontWeight: 800, color: '#232226', margin: 0 }}>
              Chi tiết đơn <span style={{ color: '#F37021' }}>{order.code}</span>
            </h1>
            <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <StatusTag status={order.status} />
              {canCancel && <Button danger size="small" icon={<StopOutlined />} onClick={() => setIsCancelModalOpen(true)}>Hủy đơn</Button>}
              {canApproveHere && (
                <Space>
                  <Button type="primary" size="small" icon={<CheckOutlined />} onClick={handleApprove} style={{ background: '#1E8E54', borderColor: '#1E8E54' }}>Duyệt</Button>
                  <Button danger size="small" icon={<CloseOutlined />} onClick={() => setIsRejectModalOpen(true)}>Từ chối</Button>
                </Space>
              )}
            </div>
          </div>
        </div>

        {canHRAdjust && (
          <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 14, padding: 16, marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, color: '#B45309', fontWeight: 800, fontSize: 15 }}>
              <WarningOutlined /> HR điều chỉnh quyết định xử lý đơn
            </div>
            <div style={{ color: '#232226', fontSize: 13.5, marginBottom: 14 }}>
              <div style={{ marginBottom: 6 }}>
                <strong>Trạng thái hiện tại:</strong> <StatusTag status={order.status} />
              </div>
              <div style={{ fontSize: 12.5, color: '#64626A', fontStyle: 'italic' }}>
                <InfoCircleOutlined /> Mọi thay đổi quyết định sẽ được ghi log vào lịch sử xử lý đơn.
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <Button type="primary" icon={<EditOutlined />} style={{ background: '#722ED1', borderColor: '#722ED1', flex: '1 1 200px' }} onClick={() => setIsHRAdjustModalOpen(true)}>
                Điều chỉnh quyết định
              </Button>
              <Button style={{ flex: '1 1 150px' }} onClick={handleBack}>
                Đóng, giữ nguyên
              </Button>
            </div>
          </div>
        )}

        {shouldShowSlaBanner && (
          <Alert
            message={<span style={{ fontWeight: 700 }}><ClockCircleOutlined /> {getSlaBannerText()}</span>}
            type="warning"
            showIcon
            style={{ marginBottom: 20, borderRadius: 14 }}
          />
        )}

        <Divider style={{ margin: '16px 0', borderColor: '#EFECE6' }} />

        <Descriptions column={{ xxl: 2, xl: 2, lg: 2, md: 1, sm: 1, xs: 1 }} bordered size="small">
          <Descriptions.Item label="Nhân viên"><span style={{ fontWeight: 700, color: '#232226' }}>{order.empName}</span> ({order.empId})</Descriptions.Item>
          <Descriptions.Item label="Loại nghỉ"><Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>{order.leaveType}</Tag></Descriptions.Item>
          <Descriptions.Item label="Ngày bắt đầu">{order.startDate}</Descriptions.Item>
          <Descriptions.Item label="Ngày kết thúc">{order.endDate}</Descriptions.Item>
          <Descriptions.Item label="Tổng số ngày"><span style={{ fontWeight: 700, color: '#F37021' }}>{order.days} ngày</span></Descriptions.Item>
          <Descriptions.Item label="Lý do">{order.reason}</Descriptions.Item>
          {order.isProxy && (
            <Descriptions.Item label="Nguồn tạo đơn" span={2}>
              <Tag color="purple" style={{ margin: 0, fontWeight: 600 }}>HR/Admin tạo hộ</Tag>
              <span style={{ fontSize: 12, color: '#64626A', marginLeft: 8 }}>
                bởi {order.createdBy} lúc {order.createdAt}
              </span>
            </Descriptions.Item>
          )}
        </Descriptions>

        <div style={{ marginTop: 28 }}>
          <h3 style={{ fontSize: 16, fontWeight: 800, color: '#232226', marginBottom: 20 }}>Lịch sử xử lý đơn</h3>
          <Timeline items={timelineItems.map((item) => ({
            color: item.color,
            dot: <CheckCircleTwoTone twoToneColor={item.color} />,
            children: (
              <div style={{ background: '#FAF9F6', padding: 12, borderRadius: 12, border: '1px solid #E6E2DA' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4, marginBottom: 4 }}>
                  <span style={{ fontWeight: 700, color: '#232226', fontSize: 14 }}>{item.title}</span>
                  <span style={{ fontSize: 12, color: '#64626A' }}>{item.time}</span>
                </div>
                <div style={{ fontSize: 13, color: '#4B4950' }}>Người thực hiện: {item.user}</div>
                {item.rejectReason && (<div style={{ background: '#FFF1F0', border: '1px solid #FFA39E', borderRadius: 8, padding: '8px 12px', marginTop: 8, fontSize: 13, color: '#CF1322' }}><strong>Lý do từ chối:</strong> {item.rejectReason}</div>)}
                {item.note && <div style={{ fontSize: 13, color: '#64626A', marginTop: 4, fontStyle: 'italic' }}>{item.note}</div>}
              </div>
            ),
          }))} />
        </div>
      </div>

      <Modal
        title={<span style={{ fontSize: 17, fontWeight: 800, color: '#232226' }}><EditOutlined /> Điều chỉnh quyết định xử lý đơn</span>}
        open={isHRAdjustModalOpen}
        onOk={handleHRAdjustDecision}
        onCancel={() => { setIsHRAdjustModalOpen(false); setAdjustNote(''); }}
        okText="Lưu quyết định & Ghi log"
        cancelText="Hủy"
        okButtonProps={{ style: { background: '#722ED1', borderColor: '#722ED1', fontWeight: 600 } }}
        width={540}
        centered
      >
        <Alert
          message="Thao tác này sẽ được ghi vào lịch sử xử lý đơn"
          description="Hệ thống sẽ lưu lại: trạng thái cũ, trạng thái mới, lý do chỉnh sửa, người thực hiện và thời gian."
          type="info"
          showIcon
          icon={<HistoryOutlined />}
          style={{ marginBottom: 16, borderRadius: 12 }}
        />
        <Form layout="vertical">
          <Form.Item label={<strong>Trạng thái hiện tại</strong>}>
            <Tag color="red" style={{ fontSize: 13, padding: '4px 12px', borderRadius: 8 }}>{order?.status}</Tag>
          </Form.Item>
          <Form.Item label={<strong>Chọn quyết định mới</strong>} required>
            <Select
              size="large"
              value={adjustDecision}
              onChange={(val) => setAdjustDecision(val)}
              options={[
                { value: 'Đã duyệt (Hợp thức hóa)', label: 'Đã duyệt (Hợp thức hóa) — Công nhận đơn hợp lệ' },
                { value: 'Từ chối', label: 'Từ chối — Giữ nguyên từ chối' },
                { value: 'Hủy', label: 'Hủy — Hủy đơn hoàn toàn' },
              ]}
            />
          </Form.Item>
          <Form.Item
            label={<strong>Lý do chỉnh sửa (bắt buộc, sẽ lưu log)</strong>}
            required
          >
            <Input.TextArea
              rows={4}
              value={adjustNote}
              onChange={(e) => setAdjustNote(e.target.value)}
              placeholder="Ví dụ: Nhân viên cung cấp đủ minh chứng đã báo trước cho PM 2 ngày. Đơn hợp lệ, chuyển sang hợp thức hóa..."
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title={<span style={{ fontWeight: 800 }}>Xác nhận hủy đơn</span>} open={isCancelModalOpen} onOk={handleCancel} onCancel={() => setIsCancelModalOpen(false)} okText="Đồng ý" cancelText="Hủy" okButtonProps={{ danger: true }} centered><p>Bạn có chắc chắn muốn hủy đơn này?</p></Modal>
      <Modal title={<span style={{ fontWeight: 800 }}>Từ chối đơn</span>} open={isRejectModalOpen} onOk={handleReject} onCancel={() => setIsRejectModalOpen(false)} okText="Xác nhận" cancelText="Hủy" okButtonProps={{ danger: true }} centered><p style={{ marginBottom: 12 }}>Vui lòng nhập lý do từ chối.</p><Input.TextArea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Lý do..." /></Modal>
    </div>
  );
}