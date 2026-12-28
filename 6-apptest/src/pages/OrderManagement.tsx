import { useState, useEffect } from 'react';
import { Table, Button, message, Input, Tabs, Select, DatePicker, Empty, Pagination } from 'antd';
import {
  SafetyCertificateOutlined, EditOutlined, FilterOutlined, SearchOutlined,
  DownloadOutlined, ClearOutlined, CalendarOutlined, UserOutlined, SlidersOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import StatusTag from '../components/StatusTag';
import { leaveOrders, wfhOrders, mockLateOrders, type Role, type OrderStatus } from '../data/mock';
import { getProxyOrders } from '../utils/proxyOrders';
import { exportOrdersToExcel, type ExportRow } from '../utils/exportOrders';

export default function OrderManagement() {
  const nav = useNavigate();
  const [currentRole, setCurrentRole] = useState<Role>('Nhân viên');
  const [activeTab, setActiveTab] = useState<'leave' | 'wfh' | 'late'>('leave');

  const [q, setQ] = useState('');
  const [filterStatus, setFilterStatus] = useState<OrderStatus | undefined>(undefined);
  const [filterFromDate, setFilterFromDate] = useState<Dayjs | null>(null);
  const [filterToDate, setFilterToDate] = useState<Dayjs | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [mobilePage, setMobilePage] = useState(1);

  useEffect(() => {
    const savedRole = localStorage.getItem('hicas_role') as Role;
    if (savedRole) setCurrentRole(savedRole);
  }, []);

  useEffect(() => {
    setQ('');
    setFilterStatus(undefined);
    setFilterFromDate(null);
    setFilterToDate(null);
    setMobilePage(1);
  }, [activeTab]);

  if (currentRole !== 'HR') {
    return (
      <div className="hw-card" style={{ padding: '60px 20px', textAlign: 'center', marginTop: 20 }}>
        <div style={{ width: 72, height: 72, borderRadius: 20, background: '#FAF9F6', border: '1px solid #E6E2DA', display: 'grid', placeItems: 'center', margin: '0 auto 16px' }}>
          <SafetyCertificateOutlined style={{ fontSize: 34, color: '#9E9A93' }} />
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: '#232226', margin: '0 0 8px' }}>Không có quyền truy cập</h2>
        <p style={{ color: '#64626A', fontSize: 14, margin: 0 }}>Chỉ HR mới có quyền hợp thức hóa quyết định và xuất lịch sử đơn.</p>
      </div>
    );
  }

  const currentUserId = localStorage.getItem('hicas_userId') || 'HR001';

  const getAllOrders = () => {
    if (activeTab === 'leave') return [...leaveOrders, ...getProxyOrders('leave')];
    if (activeTab === 'wfh') return [...wfhOrders, ...getProxyOrders('wfh')];
    if (activeTab === 'late') return [...mockLateOrders, ...getProxyOrders('late')];
    return [];
  };

  const filteredData = getAllOrders().filter((o: any) => {
    if (o.empId === currentUserId) return false;

    if (q) {
      const query = q.toLowerCase();
      const matchCode = o.code?.toLowerCase().includes(query);
      const matchName = o.empName?.toLowerCase().includes(query);
      if (!matchCode && !matchName) return false;
    }

    if (filterStatus && o.status !== filterStatus) return false;

    if (filterFromDate || filterToDate) {
      const rawDate = o.startDate || o.date;
      const d = dayjs(rawDate, 'DD/MM/YYYY');
      if (filterFromDate && d.isBefore(filterFromDate, 'day')) return false;
      if (filterToDate && d.isAfter(filterToDate, 'day')) return false;
    }

    return true;
  });

  const buildExportRows = (): ExportRow[] => {
    const typeLabel = activeTab === 'leave' ? 'Nghỉ phép' : activeTab === 'wfh' ? 'WFH' : 'Đi muộn';
    return filteredData.map((o: any) => ({
      code: o.code ?? '',
      type: typeLabel,
      empId: o.empId ?? '',
      empName: o.empName ?? '',
      time: o.date ? o.date : `${o.startDate ?? ''} → ${o.endDate ?? ''}`,
      amount: activeTab === 'late' ? `${o.minutes ?? 0} phút` : `${o.days ?? 0} ngày`,
      reason: o.reason ?? '',
      status: o.status ?? '',
      approver: o.approver ?? '',
      createdAt: o.createdAt ?? '',
      source: o.isProxy ? 'HR tạo hộ' : 'Nhân viên tạo',
      proxyNote: o.proxyNote ?? '',
    }));
  };

  const handleExport = () => {
    const rows = buildExportRows();
    if (rows.length === 0) {
      message.warning('Không có đơn nào để xuất theo bộ lọc hiện tại.');
      return;
    }
    exportOrdersToExcel(rows, `lich_su_${activeTab}`);
    message.success(`Đã xuất ${rows.length} đơn ra file Excel.`);
  };

  const getDetailPath = (r: any) =>
    activeTab === 'leave'
      ? `/leave/detail/${r.id}?action=hr-adjust`
      : activeTab === 'wfh'
        ? `/wfh/detail/${r.id}?action=hr-adjust`
        : `/late/detail/${r.id}?action=hr-adjust`;

  const columns = [
    {
      title: 'Mã đơn', dataIndex: 'code', key: 'code', width: 140,
      render: (t: string) => <span style={{ fontWeight: 700, color: '#F37021' }}>{t}</span>
    },
    { title: 'Nhân viên', dataIndex: 'empName', key: 'empName', width: 150 },
    {
      title: 'Thời gian', key: 'time', width: 140,
      render: (_: any, r: any) => r.date || `${r.startDate} → ${r.endDate}`
    },
    {
      title: 'Trạng thái', dataIndex: 'status', key: 'status', width: 150,
      render: (s: string) => <StatusTag status={s} />
    },
    {
      title: 'Thao tác', key: 'action', width: 160, align: 'center' as const,
      render: (_: any, r: any) => (
        <Button type="link" icon={<EditOutlined />} onClick={() => nav(getDetailPath(r))} style={{ fontWeight: 600, color: '#F37021' }}>
          Xử lý / Chỉnh sửa
        </Button>
      )
    }
  ];

  const statusOptions: { value: OrderStatus; label: string }[] = [
    { value: 'Đã duyệt', label: 'Đã duyệt' },
    { value: 'Từ chối', label: 'Từ chối' },
    { value: 'Hết hạn', label: 'Hết hạn' },
  ];

  const items = [
    { key: 'leave', label: `Đơn nghỉ phép (${[...leaveOrders, ...getProxyOrders('leave')].filter(o => o.empId !== currentUserId).length})` },
    { key: 'wfh', label: `Đơn WFH (${[...wfhOrders, ...getProxyOrders('wfh')].filter(o => o.empId !== currentUserId).length})` },
    { key: 'late', label: `Đơn đi muộn (${[...mockLateOrders, ...getProxyOrders('late')].filter(o => o.empId !== currentUserId).length})` },
  ];

  const activeFilterCount = (filterStatus ? 1 : 0) + (filterFromDate || filterToDate ? 1 : 0);
  const mobilePageSize = 8;
  const paginatedMobileData = filteredData.slice((mobilePage - 1) * mobilePageSize, mobilePage * mobilePageSize);

  return (
    <div style={{ paddingBottom: 24 }}>
      {/* Header */}
      <div className="mb-3.5 flex flex-wrap justify-between items-start gap-3">
        <div className="flex-1 min-w-0">
          <h1 style={{ fontSize: 'clamp(19px, 3vw, 24px)', fontWeight: 800, color: '#232226', margin: 0, lineHeight: 1.25 }}>
            Quản lý đơn từ
          </h1>
          <p style={{ color: '#64626A', margin: '4px 0 0', fontSize: 13 }}>
            Dành riêng cho HR. Tra cứu toàn bộ đơn, hợp thức hóa quyết định và xuất lịch sử đơn của nhân viên.
          </p>
        </div>
        <Button
          type="primary"
          icon={<DownloadOutlined />}
          onClick={handleExport}
          className="w-full sm:w-auto flex-shrink-0"
        >
          Xuất Excel
        </Button>
      </div>

      {/* Tabs phân loại đơn */}
      <div className="hw-card mb-3" style={{ padding: '4px clamp(10px, 2vw, 18px)' }}>
        <Tabs
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k as 'leave' | 'wfh' | 'late')}
          items={items}
          style={{ marginBottom: 0 }}
        />
      </div>

      {/* Thanh tìm kiếm & Bộ lọc */}
      <div className="hw-card mb-3" style={{ padding: 'clamp(12px, 2vw, 16px)' }}>
        <div className="flex gap-2 items-center md:hidden">
          <Input
            prefix={<SearchOutlined style={{ color: '#9E9A93' }} />}
            placeholder="Tìm mã đơn hoặc tên nhân viên..."
            value={q}
            onChange={(e) => { setQ(e.target.value); setMobilePage(1); }}
            allowClear
            className="flex-1"
          />
          <Button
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
        </div>

        <div className={`${showFilters ? 'grid' : 'hidden'} md:grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3 mt-3 md:mt-0`}>
          <div className="hidden md:block">
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#64626A', marginBottom: 6 }}>
              <SearchOutlined /> TÌM KIẾM
            </div>
            <Input
              prefix={<SearchOutlined style={{ color: '#9E9A93' }} />}
              placeholder="Tìm mã đơn hoặc tên nhân viên..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              allowClear
            />
          </div>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#64626A', marginBottom: 6 }}>
              <FilterOutlined /> TRẠNG THÁI
            </div>
            <Select
              allowClear
              placeholder="Tất cả trạng thái"
              style={{ width: '100%' }}
              value={filterStatus}
              onChange={(v) => { setFilterStatus(v); setMobilePage(1); }}
              options={statusOptions}
            />
          </div>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#64626A', marginBottom: 6 }}>KHOẢNG NGÀY</div>
            <div className="grid grid-cols-2 gap-2">
              <DatePicker
                format="DD/MM/YYYY"
                value={filterFromDate}
                onChange={(d) => {
                  setFilterFromDate(d);
                  if (d && filterToDate && d.isAfter(filterToDate, 'day')) {
                    setFilterToDate(null);
                  }
                  setMobilePage(1);
                }}
                placeholder="Từ ngày"
                style={{ width: '100%' }}
                allowClear
              />
              <DatePicker
                format="DD/MM/YYYY"
                value={filterToDate}
                disabledDate={(current) => (filterFromDate ? current.isBefore(filterFromDate, 'day') : false)}
                onChange={(d) => { setFilterToDate(d); setMobilePage(1); }}
                placeholder="Đến ngày"
                style={{ width: '100%' }}
                allowClear
              />
            </div>
          </div>

          {(q || filterStatus || filterFromDate || filterToDate) && (
            <div className="flex items-end">
              <Button
                icon={<ClearOutlined />}
                onClick={() => {
                  setQ('');
                  setFilterStatus(undefined);
                  setFilterFromDate(null);
                  setFilterToDate(null);
                  setMobilePage(1);
                }}
                danger
                type="text"
                style={{ fontWeight: 600, width: '100%' }}
              >
                Xóa bộ lọc
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Giao diện Card trực quan trên Mobile (< 768px) */}
      <div className="md:hidden space-y-2.5">
        {paginatedMobileData.length === 0 ? (
          <div className="hw-card p-8">
            <Empty description="Không có đơn nào khớp với bộ lọc." />
          </div>
        ) : (
          <>
            {paginatedMobileData.map((r: any) => (
              <div
                key={r.id}
                className="hw-card p-3.5 cursor-pointer"
                style={{ borderLeft: '3.5px solid #F37021' }}
                onClick={() => nav(getDetailPath(r))}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span style={{ fontWeight: 800, color: '#F37021', fontSize: 14 }}>{r.code}</span>
                  <StatusTag status={r.status} />
                </div>

                <div className="flex items-center justify-between text-xs text-[#64626A] mb-3 gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#232226] truncate">
                    <UserOutlined style={{ color: '#9E9A93' }} /> {r.empName}
                  </span>
                  <span className="inline-flex items-center gap-1 flex-shrink-0">
                    <CalendarOutlined style={{ color: '#9E9A93' }} /> {r.date || `${r.startDate} → ${r.endDate}`}
                  </span>
                </div>

                <div className="pt-2.5 border-t border-[#EFECE6] flex justify-end">
                  <Button
                    size="small"
                    type="primary"
                    icon={<EditOutlined />}
                    onClick={(e) => {
                      e.stopPropagation();
                      nav(getDetailPath(r));
                    }}
                  >
                    Xử lý / Chỉnh sửa
                  </Button>
                </div>
              </div>
            ))}

            {filteredData.length > mobilePageSize && (
              <div className="flex justify-center pt-2">
                <Pagination
                  size="small"
                  current={mobilePage}
                  pageSize={mobilePageSize}
                  total={filteredData.length}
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
          dataSource={filteredData}
          columns={columns}
          rowKey="id"
          pagination={{ pageSize: 10, size: 'small', showTotal: (total) => `Tổng ${total} đơn` }}
          scroll={{ x: 'max-content' }}
          size="middle"
          locale={{ emptyText: 'Không có đơn nào khớp với bộ lọc.' }}
        />
      </div>
    </div>
  );
}