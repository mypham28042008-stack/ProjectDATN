import { useState, useEffect } from 'react';
import { Input, Button, Table, Segmented, Alert, Select, DatePicker, Tag, Empty, Pagination } from 'antd';
import {
  PlusOutlined, SearchOutlined, EyeOutlined, InfoCircleOutlined,
  CalendarOutlined, UserOutlined, SlidersOutlined
} from '@ant-design/icons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import StatusTag from '../components/StatusTag';
import { mockLateOrders, type Role } from '../data/mock';
import { getProxyOrders } from '../utils/proxyOrders';

const { RangePicker } = DatePicker;

const EMPLOYEE_LATE_BALANCES: Record<string, number> = {
  'NV001': 1, 'NV002': 0, 'NV003': 1, 'NV004': 1, 'PM001': 1, 'HR001': 1, 'LD001': 1, 'BGD01': 1,
};

export default function LateList() {
  const nav = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [currentRole, setCurrentRole] = useState<Role>('Nhân viên');
  const [currentUserId, setCurrentUserId] = useState('NV001');

  const [filterStatus, setFilterStatus] = useState<string | undefined>(undefined);
  const [filterDateRange, setFilterDateRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [mobilePage, setMobilePage] = useState(1);

  const defaultView = currentRole === 'BGĐ' ? 'all' : 'my';
  const viewMode = searchParams.get('view') || defaultView;

  useEffect(() => {
    const savedRole = localStorage.getItem('hicas_role') as Role;
    const savedId = localStorage.getItem('hicas_userId');
    if (savedRole) setCurrentRole(savedRole);
    if (savedId) setCurrentUserId(savedId);
  }, []);

  const myBalance = EMPLOYEE_LATE_BALANCES[currentUserId] ?? 1;

  const allOrders = [...mockLateOrders, ...getProxyOrders('late')];

  const filtered = allOrders.filter((o) => {
    const matchQ = !q || o.code.toLowerCase().includes(q.toLowerCase()) || o.empName.toLowerCase().includes(q.toLowerCase());
    if (!matchQ) return false;

    if (viewMode === 'my') return o.creator === currentUserId || o.empId === currentUserId;

    if (viewMode !== 'my') {
      if (filterStatus && o.status !== filterStatus) return false;
      if (filterDateRange) {
        const d = dayjs(o.date, 'DD/MM/YYYY');
        if (d.isBefore(filterDateRange[0], 'day') || d.isAfter(filterDateRange[1], 'day')) return false;
      }
    }

    return true;
  });

  const columns = [
    { title: 'Mã đơn', dataIndex: 'code', key: 'code', width: 140, render: (t: string) => <span style={{ fontWeight: 700, color: '#F37021' }}>{t}</span> },
    { title: 'Nhân viên', dataIndex: 'empName', key: 'empName', width: 150 },
    { title: 'Ngày đi muộn', dataIndex: 'date', key: 'date', width: 130 },
    { title: 'Số phút', dataIndex: 'minutes', key: 'minutes', width: 90, align: 'center' as const, render: (m: number) => <span style={{ fontWeight: 700, color: '#DC2626' }}>{m} phút</span> },
    { title: 'Lý do', dataIndex: 'reason', key: 'reason', ellipsis: true },
    { title: 'Trạng thái', dataIndex: 'status', key: 'status', width: 140, render: (s: string) => <StatusTag status={s} /> },
    { title: 'Người duyệt', dataIndex: 'approver', key: 'approver', width: 160 },
    {
      title: 'Thao tác', key: 'action', width: 130, align: 'center' as const,
      render: (_: any, r: any) => (
        <Button type="link" icon={<EyeOutlined />} onClick={() => nav(`/late/detail/${r.id}?view=${viewMode}`)} style={{ fontWeight: 600, color: '#F37021' }}>
          Xem chi tiết
        </Button>
      )
    },
  ];

  const statusOptions = [
    { value: 'Chờ duyệt', label: 'Chờ duyệt' },
    { value: 'Đã duyệt', label: 'Đã duyệt' },
    { value: 'Từ chối', label: 'Từ chối' },
  ];

  const getSegmentedOptions = () => {
    const options = [{ label: 'Đơn của tôi', value: 'my' }];
    if (['PM', 'Leader'].includes(currentRole)) options.push({ label: 'Đơn của team', value: 'team' });
    else if (currentRole === 'BGĐ') options.push({ label: 'Tất cả đơn', value: 'all' });
    return options;
  };

  const canSwitchView = ['PM', 'Leader', 'BGĐ'].includes(currentRole);
  const activeFilterCount = (filterStatus ? 1 : 0) + (filterDateRange ? 1 : 0);
  const mobilePageSize = 8;
  const paginatedMobileData = filtered.slice((mobilePage - 1) * mobilePageSize, mobilePage * mobilePageSize);

  return (
    <div style={{ paddingBottom: 24 }}>
      <div className="mb-3.5">
        <div className="flex justify-between items-start sm:items-center gap-3 mb-3 flex-wrap">
          <div>
            <h1 style={{ fontSize: 'clamp(19px, 3vw, 24px)', fontWeight: 800, color: '#232226', margin: 0, lineHeight: 1.25 }}>
              Quản lý đơn Đi muộn
            </h1>
            <p style={{ color: '#64626A', margin: '3px 0 0', fontSize: 13 }}>
              Danh sách các yêu cầu báo cáo đi muộn
            </p>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => nav('/late/create')} className="w-full sm:w-auto">
            Tạo đơn mới
          </Button>
        </div>

        {canSwitchView && (
          <Segmented
            options={getSegmentedOptions()}
            value={viewMode}
            onChange={(val) => {
              setSearchParams({ view: val as string });
              setFilterStatus(undefined);
              setFilterDateRange(null);
              setMobilePage(1);
            }}
            style={{ background: '#ECE9E2', padding: 4, fontWeight: 700 }}
          />
        )}
      </div>

      {viewMode === 'my' && (
        <Alert
          message={<span style={{ fontWeight: 700, color: '#232226' }}>Hạn mức đi muộn tuần này: <span style={{ color: '#F37021', fontSize: 18, fontWeight: 800 }}>{myBalance}</span> / 1 lần</span>}
          description="Mỗi nhân viên được phép đi muộn tối đa 1 lần/tuần."
          type="info"
          showIcon
          icon={<InfoCircleOutlined />}
          style={{ marginBottom: 14, background: '#FFF8F2', border: '1px solid #F8C9A8', borderRadius: 14 }}
        />
      )}

      {/* Thanh tìm kiếm & bộ lọc */}
      <div className="hw-card mb-3 p-3">
        <div className="flex gap-2 items-center">
          <Input
            prefix={<SearchOutlined style={{ color: '#9E9A93' }} />}
            placeholder="Tìm mã đơn, tên..."
            value={q}
            onChange={(e) => { setQ(e.target.value); setMobilePage(1); }}
            allowClear
            style={{ flex: '1 1 240px' }}
          />
          {viewMode !== 'my' && (
            <Button
              className="md:hidden"
              icon={<SlidersOutlined />}
              onClick={() => setShowFilters(!showFilters)}
              style={{
                borderColor: showFilters || activeFilterCount > 0 ? '#F37021' : '#DDD8CE',
                color: showFilters || activeFilterCount > 0 ? '#F37021' : '#232226',
                background: showFilters || activeFilterCount > 0 ? '#FFF1E7' : '#FFFFFF',
              }}
            >
              {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
            </Button>
          )}

          {viewMode !== 'my' && (
            <div className="hidden md:flex gap-2.5 items-center">
              <Select allowClear placeholder="Lọc theo trạng thái" style={{ width: 180 }} onChange={setFilterStatus} value={filterStatus} options={statusOptions} />
              <RangePicker format="DD/MM/YYYY" onChange={(dates) => setFilterDateRange(dates as [Dayjs, Dayjs] | null)} placeholder={['Từ ngày', 'Đến ngày']} />
            </div>
          )}
        </div>

        {viewMode !== 'my' && showFilters && (
          <div className="md:hidden grid grid-cols-1 gap-2.5 mt-2.5 pt-2.5 border-t border-[#EFECE6]">
            <Select allowClear placeholder="Lọc theo trạng thái" style={{ width: '100%' }} onChange={(v) => { setFilterStatus(v); setMobilePage(1); }} value={filterStatus} options={statusOptions} />
            <RangePicker format="DD/MM/YYYY" style={{ width: '100%' }} onChange={(dates) => { setFilterDateRange(dates as [Dayjs, Dayjs] | null); setMobilePage(1); }} placeholder={['Từ ngày', 'Đến ngày']} />
          </div>
        )}
      </div>

      {/* Giao diện Card trực quan trên Mobile (< 768px) */}
      <div className="md:hidden space-y-2.5">
        {paginatedMobileData.length === 0 ? (
          <div className="hw-card p-8">
            <Empty description="Không có đơn đi muộn nào." />
          </div>
        ) : (
          <>
            {paginatedMobileData.map((r: any) => (
              <div
                key={r.id}
                className="hw-card p-3.5 cursor-pointer"
                onClick={() => nav(`/late/detail/${r.id}?view=${viewMode}`)}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span style={{ fontWeight: 800, color: '#F37021', fontSize: 14 }}>{r.code}</span>
                  <StatusTag status={r.status} />
                </div>

                <div className="flex flex-wrap items-center justify-between text-xs text-[#64626A] gap-2 mb-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#232226]">
                    <UserOutlined style={{ color: '#9E9A93' }} /> {r.empName}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarOutlined style={{ color: '#9E9A93' }} /> {r.date}
                    <Tag color="red" style={{ margin: 0, fontWeight: 700 }}>{r.minutes} phút</Tag>
                  </span>
                </div>

                {r.reason && (
                  <p className="text-xs text-[#64626A] line-clamp-1 mb-2.5">{r.reason}</p>
                )}

                <div className="pt-2 border-t border-[#EFECE6] flex items-center justify-between text-xs">
                  <span className="text-[#64626A]">Duyệt: <strong className="text-[#232226]">{r.approver}</strong></span>
                  <span style={{ fontWeight: 700, color: '#F37021' }} className="inline-flex items-center gap-1">
                    <EyeOutlined /> Xem chi tiết
                  </span>
                </div>
              </div>
            ))}

            {filtered.length > mobilePageSize && (
              <div className="flex justify-center pt-2">
                <Pagination
                  size="small"
                  current={mobilePage}
                  pageSize={mobilePageSize}
                  total={filtered.length}
                  onChange={setMobilePage}
                  showSizeChanger={false}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Bảng dữ liệu chuẩn trên Tablet & Desktop (>= 768px) */}
      <div className="hw-card hidden md:block" style={{ overflow: 'hidden' }}>
        <Table dataSource={filtered} columns={columns} rowKey="id" pagination={{ pageSize: 10, size: 'small' }} scroll={{ x: 'max-content' }} size="middle" />
      </div>
    </div>
  );
}