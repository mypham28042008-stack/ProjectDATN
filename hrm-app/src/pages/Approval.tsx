import { useState, useEffect } from 'react';
import { Table, Button, Modal, Input, message, Tag, Tabs, Empty, Pagination } from 'antd';
import {
  CheckOutlined, CloseOutlined, SafetyCertificateOutlined, SlackOutlined,
  EyeOutlined, ClockCircleOutlined, HourglassOutlined, UserOutlined, CalendarOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import StatusTag from '../components/StatusTag';
import SlackPreview from '../components/SlackPreview';
import { leaveOrders, wfhOrders, mockLateOrders, type Role } from '../data/mock';
import { getProxyOrders } from '../utils/proxyOrders';

export default function Approval() {
  const nav = useNavigate();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [rejectModal, setRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [currentRole, setCurrentRole] = useState<Role>('Nhân viên');
  const [slackOpen, setSlackOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('leave');
  const [mobilePage, setMobilePage] = useState(1);

  useEffect(() => {
    const savedRole = localStorage.getItem('hicas_role') as Role;
    if (savedRole) setCurrentRole(savedRole);
  }, []);

  useEffect(() => {
    setSelectedRowKeys([]);
    setMobilePage(1);
  }, [activeTab]);

  const getFilteredOrders = (orders: any[]) => {
    return orders.filter((o) => {
      if (currentRole === 'PM' && o.status !== 'Chờ duyệt') return false;
      if (currentRole === 'Leader' && o.status !== 'Chờ duyệt') return false;

      if (currentRole === 'BGĐ') {
        if (o.status !== 'Chờ duyệt') return false;
        if (o.leaveType && o.days < 3) return false;
      }
      return true;
    });
  };

  const pendingLeaves = getFilteredOrders([...leaveOrders, ...getProxyOrders('leave')]);
  const pendingWFH = getFilteredOrders([...wfhOrders, ...getProxyOrders('wfh')]);
  const pendingLate = getFilteredOrders([...mockLateOrders, ...getProxyOrders('late')]);

  const getActiveData = () => {
    if (activeTab === 'leave') return pendingLeaves;
    if (activeTab === 'wfh') return pendingWFH;
    if (activeTab === 'late') return pendingLate;
    return [];
  };

  const handleApprove = () => {
    if (selectedRowKeys.length === 0) return message.warning('Vui lòng chọn ít nhất một đơn để duyệt.');
    message.success({ content: `Đã phê duyệt đơn.`, duration: 3 });
    setSelectedRowKeys([]);
  };

  const confirmReject = () => {
    if (!rejectReason.trim()) return message.error('Vui lòng nhập lý do từ chối.');
    message.error({ content: `Đã từ chối đơn.`, duration: 3 });
    setRejectModal(false); setRejectReason(''); setSelectedRowKeys([]);
  };

  const openSlackPreview = () => {
    if (selectedRowKeys.length !== 1) return message.warning('Vui lòng chọn đúng 1 đơn để xem thông báo Slack.');
    const order = getActiveData().find(o => o.id === selectedRowKeys[0]);
    if (order) { setSelectedOrder(order); setSlackOpen(true); }
  };

  const getSlaText = (_r: any) => {
    if (activeTab === 'leave') {
      if (currentRole === 'Leader') return 'Trước 17:00 hôm nay (Leader)';
      if (currentRole === 'BGĐ') return 'Trước 17:00 ngày làm việc tiếp theo (BGĐ)';
      return 'Trước 12:30 hôm nay (PM)';
    }
    if (activeTab === 'wfh') {
      if (currentRole === 'BGĐ') return 'Trước 17:00 hôm nay (BGĐ)';
      return 'Trước 12:30 hôm nay (Cấp 1)';
    }
    return 'Trước 17:00 sau 3 ngày làm việc';
  };

  const baseColumns = [
    { title: 'Mã đơn', dataIndex: 'code', key: 'code', width: 120, render: (t: string) => <span style={{ fontWeight: 700, color: '#F37021' }}>{t}</span> },
    { title: 'Nhân viên', dataIndex: 'empName', key: 'empName', width: 140 },
    { title: 'Thời gian', key: 'time', width: 170, render: (_: any, r: any) => r.date || `${r.startDate} → ${r.endDate}` },
    { title: 'Trạng thái', dataIndex: 'status', key: 'status', width: 130, render: (s: string) => <StatusTag status={s} /> },
  ];

  const leaveSlaColumn = {
    title: 'Hạn duyệt', key: 'sla', width: 170,
    render: (_: any, r: any) => (
      <span style={{ color: '#D97706', fontWeight: 600, fontSize: 13 }}><ClockCircleOutlined /> {getSlaText(r)}</span>
    )
  };

  const wfhSlaColumn = {
    title: 'Hạn duyệt', key: 'sla', width: 170,
    render: (_: any, r: any) => (
      <span style={{ color: '#D97706', fontWeight: 600, fontSize: 13 }}><ClockCircleOutlined /> {getSlaText(r)}</span>
    )
  };

  const lateSlaColumn = {
    title: 'Hạn duyệt', key: 'sla', width: 170,
    render: (_: any, r: any) => (
      <span style={{ color: '#D97706', fontWeight: 600, fontSize: 13 }}><HourglassOutlined /> {getSlaText(r)}</span>
    )
  };

  const leaveColumns = [
    ...baseColumns.slice(0, 3),
    { title: 'Số ngày', dataIndex: 'days', key: 'days', width: 80, align: 'center' as const, render: (v: number) => <Tag color={v >= 3 ? 'red' : 'green'} style={{ margin: 0, fontWeight: 600 }}>{v} ngày</Tag> },
    ...baseColumns.slice(3),
    leaveSlaColumn,
    { title: 'Thao tác', key: 'action', width: 110, align: 'center' as const, render: (_: any, r: any) => <Button type="link" icon={<EyeOutlined />} onClick={() => nav(`/leave/detail/${r.id}?from=approval`)} style={{ fontWeight: 600, color: '#F37021' }}>Xem</Button> }
  ];

  const wfhColumns = [
    ...baseColumns.slice(0, 3),
    { title: 'Số ngày', dataIndex: 'days', key: 'days', width: 80, align: 'center' as const, render: (v: number) => <Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>{v} ngày</Tag> },
    ...baseColumns.slice(3),
    wfhSlaColumn,
    { title: 'Thao tác', key: 'action', width: 110, align: 'center' as const, render: (_: any, r: any) => <Button type="link" icon={<EyeOutlined />} onClick={() => nav(`/wfh/detail/${r.id}?from=approval`)} style={{ fontWeight: 600, color: '#F37021' }}>Xem</Button> }
  ];

  const lateColumns = [
    ...baseColumns.slice(0, 3),
    { title: 'Số phút', dataIndex: 'minutes', key: 'minutes', width: 90, align: 'center' as const, render: (m: number) => <Tag color="red" style={{ margin: 0, fontWeight: 600 }}>{m} phút</Tag> },
    ...baseColumns.slice(3),
    lateSlaColumn,
    { title: 'Thao tác', key: 'action', width: 110, align: 'center' as const, render: (_: any, r: any) => <Button type="link" icon={<EyeOutlined />} onClick={() => nav(`/late/detail/${r.id}?from=approval`)} style={{ fontWeight: 600, color: '#F37021' }}>Xem</Button> }
  ];

  if (!['PM', 'Leader', 'BGĐ'].includes(currentRole)) {
    return (
      <div className="hw-card" style={{ padding: '60px 20px', textAlign: 'center', marginTop: 20 }}>
        <div style={{ width: 72, height: 72, borderRadius: 20, background: '#FAF9F6', border: '1px solid #E6E2DA', display: 'grid', placeItems: 'center', margin: '0 auto 16px' }}>
          <SafetyCertificateOutlined style={{ fontSize: 34, color: '#9E9A93' }} />
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: '#232226', margin: '0 0 8px' }}>Không có quyền truy cập</h2>
        <p style={{ color: '#64626A', fontSize: 14, margin: 0 }}>Chỉ dành cho PM, Leader và BGĐ.</p>
      </div>
    );
  }

  const items = [
    { key: 'leave', label: `Đơn nghỉ phép (${pendingLeaves.length})` },
    { key: 'wfh', label: `Đơn WFH (${pendingWFH.length})` },
    { key: 'late', label: `Đơn đi muộn (${pendingLate.length})` },
  ];

  const activeData = getActiveData();
  const mobilePageSize = 8;
  const paginatedMobileData = activeData.slice((mobilePage - 1) * mobilePageSize, mobilePage * mobilePageSize);

  const getDetailUrl = (id: string) =>
    activeTab === 'wfh'
      ? `/wfh/detail/${id}?from=approval`
      : activeTab === 'late'
        ? `/late/detail/${id}?from=approval`
        : `/leave/detail/${id}?from=approval`;

  return (
    <div style={{ paddingBottom: 24 }}>
      <div className="mb-3.5">
        <h1 style={{ fontSize: 'clamp(19px, 3vw, 24px)', fontWeight: 800, color: '#232226', margin: 0, lineHeight: 1.25 }}>
          Phê duyệt
        </h1>
        <p style={{ color: '#64626A', margin: '4px 0 0', fontSize: 13 }}>
          Quản lý và phê duyệt tất cả các loại đơn từ của nhân viên
        </p>
      </div>

      <div className="hw-card mb-3" style={{ padding: '4px clamp(10px, 2vw, 18px)' }}>
        <Tabs activeKey={activeTab} onChange={setActiveTab} items={items} style={{ marginBottom: 0 }} />
      </div>

      {/* Thanh hành động phê duyệt */}
      <div className="hw-card mb-3 p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="text-xs font-semibold text-[#64626A]">
          {selectedRowKeys.length > 0 ? (
            <span style={{ color: '#F37021', fontWeight: 700 }}>Đã chọn 1 đơn để thao tác</span>
          ) : (
            <span>Chọn 1 đơn bên dưới để duyệt, từ chối hoặc xem thông báo Slack</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto justify-end">
          <Button
            type="primary"
            icon={<CheckOutlined />}
            onClick={handleApprove}
            disabled={selectedRowKeys.length === 0}
            style={{
              background: selectedRowKeys.length === 0 ? undefined : '#1E8E54',
              borderColor: selectedRowKeys.length === 0 ? undefined : '#1E8E54',
              flex: '1 1 100px'
            }}
          >
            Duyệt
          </Button>
          <Button
            danger
            icon={<CloseOutlined />}
            onClick={() => selectedRowKeys.length === 0 ? message.warning('Chọn đơn') : setRejectModal(true)}
            disabled={selectedRowKeys.length === 0}
            style={{ flex: '1 1 100px' }}
          >
            Từ chối
          </Button>
          <Button
            icon={<SlackOutlined />}
            onClick={openSlackPreview}
            disabled={selectedRowKeys.length !== 1}
            style={{
              color: selectedRowKeys.length === 1 ? '#4A154B' : undefined,
              borderColor: selectedRowKeys.length === 1 ? '#4A154B' : undefined,
              background: selectedRowKeys.length === 1 ? '#FDF5FF' : undefined,
              flex: '1 1 140px'
            }}
          >
            Xem trên Slack
          </Button>
        </div>
      </div>

      {/* Giao diện Card chọn trực quan trên Mobile (< 768px) */}
      <div className="md:hidden space-y-2.5">
        {paginatedMobileData.length === 0 ? (
          <div className="hw-card p-8">
            <Empty description="Không có đơn nào đang chờ duyệt." />
          </div>
        ) : (
          <>
            {paginatedMobileData.map((r: any) => {
              const isSelected = selectedRowKeys.includes(r.id);
              return (
                <div
                  key={r.id}
                  className="hw-card p-3.5 cursor-pointer transition-all"
                  style={{
                    borderColor: isSelected ? '#F37021' : '#E6E2DA',
                    background: isSelected ? '#FFF8F2' : '#FFFFFF',
                    boxShadow: isSelected ? '0 0 0 2px rgba(243, 112, 33, 0.16)' : undefined,
                  }}
                  onClick={() => setSelectedRowKeys(isSelected ? [] : [r.id])}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          border: isSelected ? '5px solid #F37021' : '2px solid #C8C3B8',
                          background: '#FFFFFF',
                          display: 'inline-block',
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontWeight: 800, color: '#F37021', fontSize: 14 }}>{r.code}</span>
                    </div>
                    <StatusTag status={r.status} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between text-xs text-[#64626A] gap-2 mb-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#232226]">
                      <UserOutlined style={{ color: '#9E9A93' }} /> {r.empName}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarOutlined style={{ color: '#9E9A93' }} /> {r.date || `${r.startDate} → ${r.endDate}`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFECE6]">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {activeTab === 'late' ? (
                        <Tag color="red" style={{ margin: 0, fontWeight: 600 }}>{r.minutes} phút</Tag>
                      ) : (
                        <Tag color={activeTab === 'wfh' ? 'blue' : r.days >= 3 ? 'red' : 'green'} style={{ margin: 0, fontWeight: 600 }}>
                          {r.days} ngày
                        </Tag>
                      )}
                      <span style={{ color: '#D97706', fontWeight: 600, fontSize: 11.5 }}>
                        <ClockCircleOutlined /> {getSlaText(r)}
                      </span>
                    </div>

                    <Button
                      size="small"
                      type="link"
                      icon={<EyeOutlined />}
                      onClick={(e) => {
                        e.stopPropagation();
                        nav(getDetailUrl(r.id));
                      }}
                      style={{ fontWeight: 700, color: '#F37021', paddingRight: 0 }}
                    >
                      Xem
                    </Button>
                  </div>
                </div>
              );
            })}

            {activeData.length > mobilePageSize && (
              <div className="flex justify-center pt-2">
                <Pagination
                  size="small"
                  current={mobilePage}
                  pageSize={mobilePageSize}
                  total={activeData.length}
                  onChange={setMobilePage}
                  showSizeChanger={false}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Giao diện Table chuẩn trên Tablet & Desktop (>= 768px) */}
      <div className="hw-card hidden md:block" style={{ overflow: 'hidden' }}>
        <Table
          dataSource={activeData}
          columns={activeTab === 'wfh' ? wfhColumns : activeTab === 'late' ? lateColumns : leaveColumns}
          rowKey="id"
          rowSelection={{ selectedRowKeys, onChange: (keys) => setSelectedRowKeys(keys), type: 'radio' }}
          pagination={{ pageSize: 10, size: 'small' }}
          scroll={{ x: 'max-content' }}
          size="middle"
          locale={{ emptyText: 'Không có đơn nào đang chờ duyệt.' }}
        />
      </div>

      <Modal title={<span style={{ fontWeight: 800, color: '#232226' }}>Từ chối đơn</span>} open={rejectModal} onOk={confirmReject} onCancel={() => setRejectModal(false)} okText="Xác nhận" cancelText="Hủy" okButtonProps={{ danger: true }} centered>
        <p style={{ marginBottom: 12, color: '#64626A' }}>Vui lòng nhập lý do từ chối.</p>
        <Input.TextArea rows={4} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Nhập lý do..." />
      </Modal>

      <SlackPreview
        open={slackOpen}
        order={selectedOrder}
        type={activeTab as 'leave' | 'wfh' | 'late'}
        onClose={() => setSlackOpen(false)}
        onSuccess={() => setSelectedRowKeys([])}
      />
    </div>
  );
}