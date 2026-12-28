import { useState, useEffect } from 'react';
import { Calendar, Drawer, Typography, Space, Select, Button, Collapse, Modal, List, Checkbox, message } from 'antd';

// Sửa dòng 3:
import {
  CheckCircleFilled, CloseCircleFilled, WarningFilled, EditOutlined,
  DownloadOutlined, CaretRightOutlined, ClockCircleOutlined,
  FileTextOutlined, HomeOutlined, 
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { useNavigate } from 'react-router-dom';
import { getTimesheetForDate, type TimesheetStatus } from '../utils/timesheet';
import { exportTimesheetToExcel } from '../utils/exportTimesheet';
import { type Role, mockEmployees } from '../data/mock';

const { Text, Title } = Typography;

const STATUS_CONFIG: Record<TimesheetStatus, { bg: string; border: string; color: string; dot: string; label: string; icon: React.ReactNode }> = {
  holiday: {
    bg: '#F7F5F0',
    border: '#EAE6DD',
    color: '#9C9890',
    dot: 'transparent',
    label: 'Nghỉ / Lễ',
    icon: null,
  },
  full: {
    bg: '#F2FAF5',
    border: '#BBE4C9',
    color: '#1E6F42',
    dot: '#22A05B',
    label: 'Đủ công',
    icon: <CheckCircleFilled />,
  },
  warning: {
    bg: '#FDF4EC',
    border: '#F5C7A3',
    color: '#D45A17',
    dot: '#F37021',
    label: 'Cảnh báo',
    icon: <WarningFilled />,
  },
  absent: {
    bg: '#FDF2F2',
    border: '#F4BDBD',
    color: '#C23535',
    dot: '#DC4444',
    label: 'Vắng',
    icon: <CloseCircleFilled />,
  },
};

export default function Timesheet() {
  const nav = useNavigate();
  const [currentRole, setCurrentRole] = useState<Role>('Nhân viên');
  const [currentUserId, setCurrentUserId] = useState('NV001');
  const [viewingEmpId, setViewingEmpId] = useState('NV001');

  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);

  const [activeCollapseKeys, setActiveCollapseKeys] = useState<string[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<Dayjs>(dayjs('2026-11-01'));

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportEmpIds, setExportEmpIds] = useState<string[]>([]);

  useEffect(() => {
    const savedRole = localStorage.getItem('hicas_role') as Role;
    const savedId = localStorage.getItem('hicas_userId') || 'NV001';
    if (savedRole) setCurrentRole(savedRole);
    setCurrentUserId(savedId);
    setViewingEmpId(savedId);

    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const canViewCompany = ['HR', 'BGĐ'].includes(currentRole);
  const canExport = currentRole === 'HR';

  const openExportModal = () => {
    setExportEmpIds([viewingEmpId]);
    setIsExportModalOpen(true);
  };

   const handleExport = () => {
    if (exportEmpIds.length === 0) return message.warning('Vui lòng chọn ít nhất 1 nhân viên.');
    
    exportTimesheetToExcel(exportEmpIds, selectedMonth);
    
    setIsExportModalOpen(false);
    message.success('Đã xuất file thành công!');
  };

  // Chỉ còn menu Excel — đã bỏ CSV


  const fullCellRender = (value: Dayjs, info: any) => {
    if (info.type !== 'date') return info.originNode;

    if (value.month() !== selectedMonth.month()) {
      return <div className="ts-bubble-cell" />;
    }

    const { status } = getTimesheetForDate(viewingEmpId, value);

    if (status === 'holiday') {
      return (
        <div
          className="ts-bubble-cell"
          style={{
            background: '#F7F5F0',
            border: '1px solid #EFECE6',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            color: '#9C9890',
            fontWeight: 500,
            fontSize: 13.5,
          }}
        >
          {value.date()}
        </div>
      );
    }

    const config = STATUS_CONFIG[status];

    return (
      <div
        className="ts-bubble-cell"
        style={{
          background: config.bg,
          border: `1px solid ${config.border}`,
          cursor: 'pointer',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          position: 'relative',
        }}
        onClick={() => {
          setSelectedDate(value);
          setIsDrawerOpen(true);
          setActiveCollapseKeys([]);
        }}
      >
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 4,
            right: 4,
            width: 4.5,
            height: 4.5,
            borderRadius: '50%',
            background: config.dot,
          }}
        />
        <span style={{ fontSize: 14, fontWeight: 700, color: config.color }}>
          {value.date()}
        </span>
      </div>
    );
  };

  const renderDetailRow = (label: string, value: string | number, color?: string) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '11px 4px', borderBottom: '1px dashed #E6E2DA' }}>
      <Text style={{ color: '#64626A', fontSize: 14 }}>{label}</Text>
      <Text style={{ fontWeight: 700, color: color || '#232226', fontSize: 14 }}>{value}</Text>
    </div>
  );

  const renderDrawerContent = () => {
    if (!selectedDate) return null;
    const d = getTimesheetForDate(viewingEmpId, selectedDate);
    const config = STATUS_CONFIG[d.status];

    const formatMinutes = (mins: number) => {
      if (mins === 0) return '0';
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return h > 0 ? `${h}h${m > 0 ? m + 'p' : ''}` : `${m}p`;
    };

    const collapseItems = [
      {
        key: '1',
        label: <span style={{ fontWeight: 700, fontSize: 15, color: '#232226' }}>Thông tin công & Chấm công</span>,
        children: (
          <div className="hw-soft-box" style={{ padding: '4px 14px' }}>
            {renderDetailRow('Số công hưởng lương', d.actualWork, '#F37021')}
            {renderDetailRow('Số công đi làm thực tế', d.attendance ? 1 : 0)}
            {renderDetailRow('Giờ vào', d.attendance?.checkIn || '---:---')}
            {renderDetailRow('Giờ ra', d.attendance?.checkOut || '---:---')}
          </div>
        ),
      },
      {
        key: '2',
        label: <span style={{ fontWeight: 700, fontSize: 15, color: '#232226' }}>Vi phạm & Làm thêm (OT)</span>,
        children: (
          <div className="hw-soft-box" style={{ padding: '4px 14px' }}>
            {renderDetailRow('Đi muộn (phút)', formatMinutes(d.lateMinutes), d.lateMinutes > 0 ? '#F37021' : undefined)}
            {renderDetailRow('Về sớm (phút)', formatMinutes(d.earlyMinutes), d.earlyMinutes > 0 ? '#F37021' : undefined)}
            {renderDetailRow('Tổng thời gian làm thêm giờ', formatMinutes(d.otMinutes), d.otMinutes > 0 ? '#1E6F42' : undefined)}
          </div>
        ),
      },
      {
        key: '3',
        label: <span style={{ fontWeight: 700, fontSize: 15, color: '#232226' }}>Nghỉ phép & Công tác</span>,
        children: (
          <div className="hw-soft-box" style={{ padding: '4px 14px' }}>
            {renderDetailRow('Đi công tác', d.trip.length > 0 ? '1' : '0')}
            {renderDetailRow('Nghỉ phép', d.leaves.length > 0 ? d.leaves[0].leaveType : '0')}
            {renderDetailRow('WFH (Làm từ xa)', d.wfhs.length > 0 ? '1' : '0')}
          </div>
        ),
      },
    ];

    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <div style={{ flex: 1, overflowY: 'auto', paddingBottom: 16 }}>
          <div className="hw-card" style={{ textAlign: 'center', padding: '16px', marginBottom: 14 }}>
            <Title level={4} style={{ margin: 0, color: '#232226', fontWeight: 800, fontSize: 17 }}>
              {selectedDate.format('dddd, DD-MM-YYYY')}
            </Title>
            <div
              style={{
                marginTop: 10,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: config.bg,
                color: config.color,
                padding: '5px 14px',
                borderRadius: 999,
                fontWeight: 700,
                fontSize: 13,
                border: `1px solid ${config.border}`,
              }}
            >
              {config.icon} {config.label}
            </div>
          </div>

          <Collapse
            activeKey={activeCollapseKeys}
            onChange={(keys) => setActiveCollapseKeys(keys as string[])}
            expandIcon={({ isActive }) => <CaretRightOutlined rotate={isActive ? 90 : 0} style={{ color: '#F37021' }} />}
            ghost
            items={collapseItems}
            style={{ background: 'transparent' }}
          />
        </div>

        {d.status !== 'full' && d.status !== 'holiday' && viewingEmpId === currentUserId && (
          <div style={{ padding: '12px 0 calc(4px + env(safe-area-inset-bottom, 0px))', borderTop: '1px solid #E6E2DA' }}>
            <Button
              type="primary"
              icon={<EditOutlined />}
              size="large"
              block
              style={{ height: 48, fontWeight: 700 }}
              onClick={() => setIsAdjustModalOpen(true)}
            >
              Đề nghị cập nhật công
            </Button>
          </div>
        )}
      </div>
    );
  };

  const handleSelectOrderType = (path: string) => {
    setIsAdjustModalOpen(false);
    setIsDrawerOpen(false);
    nav(path);
  };

  return (
    <div>
      <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h1 style={{ fontSize: 'clamp(18px, 2.8vw, 23px)', fontWeight: 800, color: '#232226', margin: 0, lineHeight: 1.2 }}>
            Bảng công
          </h1>
          <p className="hidden sm:block" style={{ color: '#64626A', margin: '3px 0 0', fontSize: 13, fontWeight: 500 }}>
            {canViewCompany ? 'Lịch sử chấm công toàn công ty' : 'Lịch sử chấm công của bạn'}
          </p>
        </div>

        {canViewCompany && (
          <Space wrap size={6}>
            <Select
              size="middle"
              style={{ width: isMobile ? 165 : 210 }}
              value={viewingEmpId}
              onChange={setViewingEmpId}
              options={mockEmployees.map(e => ({ value: e.id, label: `${e.name} (${e.id})` }))}
            />

            {canExport && (
              <Button type="primary" size="middle" icon={<DownloadOutlined />} onClick={openExportModal}>
                <span className="hidden sm:inline">Xuất dữ liệu</span>
              </Button>
            )}
          </Space>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gap: 5,
          marginBottom: 10,
          maxWidth: 640,
          marginInline: 'auto',
        }}
      >
        {(['full', 'warning', 'absent', 'holiday'] as TimesheetStatus[]).map((key) => {
          const item = STATUS_CONFIG[key];
          return (
            <div
              key={key}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                padding: '4px 4px',
                borderRadius: 999,
                background: item.bg,
                border: `1px solid ${item.border}`,
                fontWeight: 600,
                fontSize: 'clamp(10.5px, 2.7vw, 12px)',
                color: item.color,
                whiteSpace: 'nowrap',
              }}
            >
              <span
                style={{
                  width: 6.5,
                  height: 6.5,
                  borderRadius: '50%',
                  background: key === 'holiday' ? item.color : item.dot,
                  flexShrink: 0,
                }}
              />
              <span className="truncate">{item.label}</span>
            </div>
          );
        })}
      </div>

      <div
        className="hw-card hicas-bubble-calendar"
        style={{
          width: '100%',
          maxWidth: 640,
          margin: '0 auto',
          padding: 'clamp(10px, 2vw, 18px)',
        }}
      >
        <Calendar
          fullscreen={true}
          value={selectedMonth}
          onPanelChange={(val) => setSelectedMonth(val)}
          fullCellRender={fullCellRender}
          style={{ background: 'transparent' }}
        />
      </div>

      <Drawer
        title={<span style={{ fontWeight: 800, color: '#232226' }}>Chi tiết công</span>}
        placement={isMobile ? 'bottom' : 'right'}
        height={isMobile ? '82dvh' : undefined}
        width={isMobile ? undefined : 390}
        onClose={() => setIsDrawerOpen(false)}
        open={isDrawerOpen}
        styles={{
          wrapper: isMobile ? { borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden' } : undefined,
          body: { padding: 16, background: '#F6F5F2', display: 'flex', flexDirection: 'column' },
          header: { borderBottom: '1px solid #E6E2DA', background: '#FAF9F6' },
        }}
      >
        {renderDrawerContent()}
      </Drawer>

      <Modal
        title={<span style={{ fontWeight: 800, color: '#232226' }}>Chọn loại đơn đề nghị</span>}
        open={isAdjustModalOpen}
        onCancel={() => setIsAdjustModalOpen(false)}
        footer={null}
        width={400}
        centered
      >
        <List
          style={{ marginTop: 16 }}
          split={false}
          dataSource={[
            { title: 'Đơn Đi muộn', desc: 'Dùng khi quên chấm công vào, đi muộn', icon: <ClockCircleOutlined style={{ color: '#F37021', fontSize: 20 }} />, bg: '#FFF1E7', path: '/late/create?from=timesheet' },
            { title: 'Đơn Nghỉ phép', desc: 'Xin nghỉ phép, nghỉ ốm, đi công tác', icon: <FileTextOutlined style={{ color: '#1E6F42', fontSize: 20 }} />, bg: '#F2FAF5', path: '/leave/create?from=timesheet' },
            { title: 'Đơn WFH', desc: 'Xin làm việc từ xa', icon: <HomeOutlined style={{ color: '#232226', fontSize: 20 }} />, bg: '#F1EFEA', path: '/wfh/create?from=timesheet' },
          ]}
          renderItem={item => (
            <List.Item
              className="hw-soft-box ts-bubble-cell"
              style={{ cursor: 'pointer', padding: '14px 16px', marginBottom: 10 }}
              onClick={() => handleSelectOrderType(item.path)}
            >
              <List.Item.Meta
                avatar={
                  <div style={{ width: 42, height: 42, borderRadius: 12, background: item.bg, display: 'grid', placeItems: 'center' }}>
                    {item.icon}
                  </div>
                }
                title={<span style={{ fontWeight: 700, color: '#232226' }}>{item.title}</span>}
                description={<span style={{ fontSize: 12, color: '#64626A' }}>{item.desc}</span>}
              />
            </List.Item>
          )}
        />
      </Modal>

      <Modal
        title={<span style={{ fontWeight: 800, color: '#232226' }}>Xuất dữ liệu bảng công</span>}
        open={isExportModalOpen}
        onCancel={() => setIsExportModalOpen(false)}
        footer={null}
        width={400}
        centered
      >
        <div style={{ marginBottom: 16, marginTop: 16 }}>
          <Text style={{ fontWeight: 700, color: '#232226' }}>Chọn nhân viên xuất bảng công:</Text>
          <div style={{ marginTop: 8 }}>
            <Checkbox
              indeterminate={exportEmpIds.length > 0 && exportEmpIds.length < mockEmployees.length}
              onChange={(e) => setExportEmpIds(e.target.checked ? mockEmployees.map(emp => emp.id) : [])}
              checked={exportEmpIds.length === mockEmployees.length}
            >
              Chọn tất cả ({mockEmployees.length})
            </Checkbox>
          </div>
        </div>
        <div className="hw-soft-box" style={{ maxHeight: 300, overflowY: 'auto', padding: 14 }}>
          <Checkbox.Group
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            value={exportEmpIds}
            onChange={(vals) => setExportEmpIds(vals as string[])}
          >
            {mockEmployees.map(emp => (
              <Checkbox key={emp.id} value={emp.id}>
                {emp.name} ({emp.id})
              </Checkbox>
            ))}
          </Checkbox.Group>
        </div>

                <div style={{ marginTop: 24, textAlign: 'right' }}>
          <Space>
            <Button onClick={() => setIsExportModalOpen(false)}>Hủy</Button>
            
            {/* Thay toàn bộ thẻ Dropdown bằng thẻ Button này */}
            <Button type="primary" icon={<DownloadOutlined />} onClick={handleExport}>
              Xuất Excel
            </Button>
            
          </Space>
        </div>
      </Modal>
    </div>
  );
}