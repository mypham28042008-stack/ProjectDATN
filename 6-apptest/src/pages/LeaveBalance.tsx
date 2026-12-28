import { useState, useEffect } from 'react';
import { Table, Button, Input, message, Tag, Modal, Form, InputNumber, Tabs, Segmented, DatePicker, Space, Empty } from 'antd';
import { SearchOutlined, EditOutlined, SafetyCertificateOutlined, FilterOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import quarterOfYear from 'dayjs/plugin/quarterOfYear';
import { type Role } from '../data/mock';

dayjs.extend(quarterOfYear);

const mockLeaveBalances = [
  { id: '1', empId: 'NV001', name: 'Nguyễn Văn A', dept: 'Phòng Dự án 1', total: 12, used: 2, remaining: 10, seniority: 0 },
  { id: '2', empId: 'NV002', name: 'Lê Văn C', dept: 'Phòng Dự án 2', total: 12, used: 0, remaining: 12, seniority: 1 },
  { id: '3', empId: 'NV003', name: 'Phạm Thị D', dept: 'Phòng Hành chính', total: 14, used: 5, remaining: 9, seniority: 0 },
];

const mockWFHBalances = [
  { id: '1', empId: 'NV001', name: 'Nguyễn Văn A', dept: 'Phòng Dự án 1', maxMonth: 5, usedMonth: 2, remaining: 3 },
  { id: '2', empId: 'NV002', name: 'Lê Văn C', dept: 'Phòng Dự án 2', maxMonth: 5, usedMonth: 5, remaining: 0 },
];

const mockLateBalances = [
  { id: '1', empId: 'NV001', name: 'Nguyễn Văn A', dept: 'Phòng Dự án 1', maxWeek: 1, usedWeek: 0, remaining: 1 },
  { id: '2', empId: 'NV002', name: 'Lê Văn C', dept: 'Phòng Dự án 2', maxWeek: 1, usedWeek: 1, remaining: 0 },
];

export default function LeaveBalance() {
  const [currentRole, setCurrentRole] = useState<Role>('Nhân viên');
  const [activeTab, setActiveTab] = useState<'leave' | 'wfh' | 'late'>('leave');

  const [q, setQ] = useState('');
  const [reportType, setReportType] = useState<'month' | 'quarter' | 'year'>('month');
  const [selectedTime, setSelectedTime] = useState<dayjs.Dayjs | null>(dayjs());

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<any>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    const savedRole = localStorage.getItem('hicas_role') as Role;
    if (savedRole) setCurrentRole(savedRole);
  }, []);

  if (currentRole !== 'HR' && currentRole !== 'BGĐ') {
    return (
      <div className="hw-card" style={{ padding: '60px 20px', textAlign: 'center', marginTop: 20 }}>
        <div style={{ width: 72, height: 72, borderRadius: 20, background: '#FAF9F6', border: '1px solid #E6E2DA', display: 'grid', placeItems: 'center', margin: '0 auto 16px' }}>
          <SafetyCertificateOutlined style={{ fontSize: 34, color: '#9E9A93' }} />
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: '#232226', margin: '0 0 8px' }}>Không có quyền truy cập</h2>
        <p style={{ color: '#64626A', fontSize: 14, margin: 0 }}>Chỉ dành cho HR và Ban Giám đốc.</p>
      </div>
    );
  }

  const filterData = (data: any[]) => data.filter(e => !q || e.name.toLowerCase().includes(q.toLowerCase()) || e.empId.toLowerCase().includes(q.toLowerCase()));
  const canEdit = currentRole === 'HR';

  const openEditModal = (record: any) => {
    setSelectedRecord(record);
    if (activeTab === 'leave') form.setFieldsValue({ employee: `${record.name} (${record.empId})`, total: record.total, seniority: record.seniority });
    else if (activeTab === 'wfh') form.setFieldsValue({ employee: `${record.name} (${record.empId})`, maxMonth: record.maxMonth });
    else form.setFieldsValue({ employee: `${record.name} (${record.empId})`, maxWeek: record.maxWeek });
    setIsModalOpen(true);
  };

  const leaveColumns = [
    { title: 'Mã NV', dataIndex: 'empId', key: 'empId', width: 100, render: (t: string) => <strong style={{ color: '#232226' }}>{t}</strong> },
    { title: 'Nhân viên', dataIndex: 'name', key: 'name', width: 160 },
    { title: 'Phòng ban', dataIndex: 'dept', key: 'dept', width: 140 },
    { title: 'Tổng phép', dataIndex: 'total', key: 'total', width: 100, align: 'center' as const, render: (v: number) => <Tag color="blue" style={{ margin: 0 }}>{v} ngày</Tag> },
    { title: 'Đã dùng', dataIndex: 'used', key: 'used', width: 100, align: 'center' as const, render: (v: number) => <Tag color="orange" style={{ margin: 0 }}>{v} ngày</Tag> },
    { title: 'Còn lại', dataIndex: 'remaining', key: 'remaining', width: 100, align: 'center' as const, render: (v: number) => <Tag color="green" style={{ margin: 0, fontWeight: 700 }}>{v} ngày</Tag> },
    { title: 'Thâm niên', dataIndex: 'seniority', key: 'seniority', width: 100, align: 'center' as const, render: (v: number) => `${v} năm` },
    {
      title: 'Thao tác', key: 'action', width: 120, align: 'center' as const,
      render: (_: any, r: any) => canEdit ? (
        <Button type="link" icon={<EditOutlined />} onClick={() => openEditModal(r)} style={{ fontWeight: 600, color: '#F37021' }}>Chỉnh sửa</Button>
      ) : null
    }
  ];

  const wfhColumns = [
    { title: 'Mã NV', dataIndex: 'empId', key: 'empId', width: 100, render: (t: string) => <strong style={{ color: '#232226' }}>{t}</strong> },
    { title: 'Nhân viên', dataIndex: 'name', key: 'name', width: 160 },
    { title: 'Phòng ban', dataIndex: 'dept', key: 'dept', width: 140 },
    { title: 'Tối đa / tháng', dataIndex: 'maxMonth', key: 'maxMonth', width: 120, align: 'center' as const, render: (v: number) => `${v} ngày` },
    { title: 'Đã dùng', dataIndex: 'usedMonth', key: 'usedMonth', width: 100, align: 'center' as const, render: (v: number) => `${v} ngày` },
    { title: 'Còn lại', dataIndex: 'remaining', key: 'remaining', width: 100, align: 'center' as const, render: (v: number) => <Tag color="green" style={{ margin: 0, fontWeight: 700 }}>{v} ngày</Tag> },
    {
      title: 'Thao tác', key: 'action', width: 120, align: 'center' as const,
      render: (_: any, r: any) => canEdit ? (
        <Button type="link" icon={<EditOutlined />} onClick={() => openEditModal(r)} style={{ fontWeight: 600, color: '#F37021' }}>Chỉnh sửa</Button>
      ) : null
    }
  ];

  const lateColumns = [
    { title: 'Mã NV', dataIndex: 'empId', key: 'empId', width: 100, render: (t: string) => <strong style={{ color: '#232226' }}>{t}</strong> },
    { title: 'Nhân viên', dataIndex: 'name', key: 'name', width: 160 },
    { title: 'Phòng ban', dataIndex: 'dept', key: 'dept', width: 140 },
    { title: 'Tối đa / tuần', dataIndex: 'maxWeek', key: 'maxWeek', width: 120, align: 'center' as const, render: (v: number) => `${v} lần` },
    { title: 'Đã dùng', dataIndex: 'usedWeek', key: 'usedWeek', width: 100, align: 'center' as const, render: (v: number) => `${v} lần` },
    { title: 'Còn lại', dataIndex: 'remaining', key: 'remaining', width: 100, align: 'center' as const, render: (v: number) => <Tag color="green" style={{ margin: 0, fontWeight: 700 }}>{v} lần</Tag> },
    {
      title: 'Thao tác', key: 'action', width: 120, align: 'center' as const,
      render: (_: any, r: any) => canEdit ? (
        <Button type="link" icon={<EditOutlined />} onClick={() => openEditModal(r)} style={{ fontWeight: 600, color: '#F37021' }}>Chỉnh sửa</Button>
      ) : null
    }
  ];

  const getActiveData = () => {
    if (activeTab === 'leave') return filterData(mockLeaveBalances);
    if (activeTab === 'wfh') return filterData(mockWFHBalances);
    return filterData(mockLateBalances);
  };

  const items = [
    { key: 'leave', label: 'Quỹ phép năm' },
    { key: 'wfh', label: 'Hạn mức WFH' },
    { key: 'late', label: 'Hạn mức Đi muộn' },
  ];

  const activeData = getActiveData();

  return (
    <div style={{ paddingBottom: 24 }}>
      {/* Header */}
      <div className="mb-3.5">
        <h1 style={{ fontSize: 'clamp(19px, 3vw, 24px)', fontWeight: 800, color: '#232226', margin: 0, lineHeight: 1.25 }}>
          Quản lý Quỹ & Hạn mức
        </h1>
        <p style={{ color: '#64626A', margin: '4px 0 0', fontSize: 13 }}>
          Theo dõi số ngày phép, hạn mức WFH và số lần đi muộn của toàn bộ nhân viên.
        </p>
      </div>

      {/* Tabs */}
      <div className="hw-card mb-3" style={{ padding: '4px clamp(10px, 2vw, 18px)' }}>
        <Tabs
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k as any)}
          items={items}
          style={{ marginBottom: 0 }}
        />
      </div>

      {/* Filter Bar */}
      <div className="hw-card mb-3" style={{ padding: 'clamp(12px, 2vw, 16px)' }}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#64626A', marginBottom: 6 }}>
              <SearchOutlined /> TÌM KIẾM
            </div>
            <Input
              prefix={<SearchOutlined style={{ color: '#9E9A93' }} />}
              placeholder="Tìm mã NV hoặc tên..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              allowClear
            />
          </div>

          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#64626A', marginBottom: 6 }}>
              <FilterOutlined /> THỜI GIAN BÁO CÁO
            </div>
            <Space.Compact style={{ width: '100%' }}>
              <Segmented
                options={[
                  { label: 'Tháng', value: 'month' },
                  { label: 'Quý', value: 'quarter' },
                  { label: 'Năm', value: 'year' },
                ]}
                value={reportType}
                onChange={(val) => setReportType(val as any)}
                block
              />
              <DatePicker
                picker={reportType}
                value={selectedTime}
                onChange={(date) => setSelectedTime(date)}
                format={reportType === 'month' ? 'MM/YYYY' : reportType === 'quarter' ? '[Quý] Q/YYYY' : 'YYYY'}
                allowClear={false}
                style={{ width: '100%' }}
              />
            </Space.Compact>
          </div>
        </div>
      </div>

      {/* Giao diện Card chỉ số 3 cột trên Mobile (< 768px) */}
      <div className="md:hidden space-y-2.5">
        {activeData.length === 0 ? (
          <div className="hw-card p-8">
            <Empty description="Không có dữ liệu." />
          </div>
        ) : (
          activeData.map((r: any) => {
            const unit = activeTab === 'late' ? 'lần' : 'ngày';
            const totalVal = activeTab === 'leave' ? r.total : activeTab === 'wfh' ? r.maxMonth : r.maxWeek;
            const usedVal = activeTab === 'leave' ? r.used : activeTab === 'wfh' ? r.usedMonth : r.usedWeek;
            const totalLabel = activeTab === 'leave' ? 'Tổng phép' : activeTab === 'wfh' ? 'Tối đa / tháng' : 'Tối đa / tuần';

            return (
              <div key={r.id} className="hw-card p-3.5">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#232226] text-[15px]">{r.name}</span>
                      <Tag style={{ margin: 0, borderRadius: 6, fontWeight: 700, background: '#F1EFEA', border: 'none' }}>{r.empId}</Tag>
                    </div>
                    <div className="text-xs text-[#64626A] mt-0.5">
                      {r.dept}{activeTab === 'leave' ? ` • Thâm niên: ${r.seniority} năm` : ''}
                    </div>
                  </div>

                  {canEdit && (
                    <Button
                      size="small"
                      type="text"
                      icon={<EditOutlined />}
                      onClick={() => openEditModal(r)}
                      style={{ color: '#F37021', fontWeight: 700, background: '#FFF1E7' }}
                    >
                      Chỉnh sửa
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="hw-soft-box p-2 text-center">
                    <div className="text-[11px] text-[#64626A] font-medium truncate">{totalLabel}</div>
                    <div className="text-sm font-extrabold text-[#232226] mt-0.5">{totalVal} {unit}</div>
                  </div>
                  <div className="hw-soft-box p-2 text-center">
                    <div className="text-[11px] text-[#64626A] font-medium">Đã dùng</div>
                    <div className="text-sm font-extrabold text-[#F37021] mt-0.5">{usedVal} {unit}</div>
                  </div>
                  <div className="p-2 text-center rounded-[14px]" style={{ background: '#F2FAF5', border: '1px solid #BBE4C9' }}>
                    <div className="text-[11px] text-[#1E6F42] font-medium">Còn lại</div>
                    <div className="text-sm font-extrabold text-[#1E6F42] mt-0.5">{r.remaining} {unit}</div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bảng dữ liệu chuẩn trên Tablet & Desktop (>= 768px) */}
      <div className="hw-card hidden md:block" style={{ overflow: 'hidden' }}>
        <Table
          dataSource={activeData}
          columns={activeTab === 'wfh' ? wfhColumns : activeTab === 'late' ? lateColumns : leaveColumns}
          rowKey="id"
          pagination={{ pageSize: 10, size: 'small', showTotal: (total) => `Tổng ${total} nhân viên` }}
          scroll={{ x: 'max-content' }}
          size="middle"
          locale={{ emptyText: 'Không có dữ liệu.' }}
        />
      </div>

      {/* Modal Chỉnh sửa (dành cho HR) */}
      <Modal
        title={<span style={{ fontWeight: 800, color: '#232226' }}>Chỉnh sửa hạn mức</span>}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => {
          form.validateFields().then(() => {
            message.success('Đã cập nhật hạn mức thành công.');
            setIsModalOpen(false);
          });
        }}
        okText="Lưu thay đổi"
        cancelText="Hủy"
        width={400}
        centered
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item label={<span className="font-semibold">Nhân viên</span>} name="employee">
            <Input size="large" disabled style={{ background: '#F6F5F2', color: '#64626A' }} />
          </Form.Item>

          {activeTab === 'leave' && (
            <>
              <Form.Item label={<span className="font-semibold">Tổng số ngày phép năm</span>} name="total">
                <InputNumber size="large" min={0} style={{ width: '100%' }} addonAfter="ngày" />
              </Form.Item>
              <Form.Item label={<span className="font-semibold">Số năm thâm niên</span>} name="seniority">
                <InputNumber size="large" min={0} style={{ width: '100%' }} addonAfter="năm" />
              </Form.Item>
            </>
          )}

          {activeTab === 'wfh' && (
            <Form.Item label={<span className="font-semibold">Số ngày WFH tối đa / tháng</span>} name="maxMonth">
              <InputNumber size="large" min={0} style={{ width: '100%' }} addonAfter="ngày" />
            </Form.Item>
          )}

          {activeTab === 'late' && (
            <Form.Item label={<span className="font-semibold">Số lần đi muộn tối đa / tuần</span>} name="maxWeek">
              <InputNumber size="large" min={0} style={{ width: '100%' }} addonAfter="lần" />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  );
}