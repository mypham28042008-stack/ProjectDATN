import { useState, useEffect } from 'react';
import { Tabs, Form, Select, Button, Input, InputNumber, message, Alert, Card, Space, Tag, DatePicker, Empty, Flex } from 'antd';
import {
  SafetyCertificateOutlined, SettingOutlined, FileAddOutlined, TeamOutlined,
  PlusOutlined, DeleteOutlined, CalendarOutlined, ClockCircleOutlined, FileTextOutlined
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { type Role, LEAVE_TYPES } from '../data/mock';
import { getHolidays, saveHolidays, formatHolidayRange, type Holiday } from '../utils/holidays';

const EMPLOYEES_DATA: Record<string, { name: string, pm: string, leader: string }> = {
  'NV001': { name: 'Nguyễn Văn A', pm: 'Trần Thị B', leader: 'Hoàng Văn E' },
  'NV002': { name: 'Lê Văn C', pm: 'Nguyễn Văn G', leader: 'Nguyễn Văn F' },
  'PM001': { name: 'Trần Thị B', pm: 'Ban Giám đốc', leader: 'Ban Giám đốc' },
};

const pushProxyOrderLog = (entry: {
  type: 'leave' | 'wfh' | 'late';
  employeeId: string;
  employeeName: string;
  createdBy: string;
  createdAt: string;
  orderData: any;
}) => {
  const key = 'hicas_proxy_order_logs';
  const existing = JSON.parse(localStorage.getItem(key) || '[]');
  existing.push(entry);
  localStorage.setItem(key, JSON.stringify(existing));
  const typeKey = `hicas_proxy_${entry.type}_orders`;
  const typeOrders = JSON.parse(localStorage.getItem(typeKey) || '[]');
  typeOrders.push(entry.orderData);
  localStorage.setItem(typeKey, JSON.stringify(typeOrders));
};

export default function AdminSettings() {
  const [currentRole, setCurrentRole] = useState<Role>('Nhân viên');
  const [activeTab, setActiveTab] = useState('create');

  const [pmList, setPmList] = useState(['Trần Thị B', 'Nguyễn Văn G']);
  const [leaderList, setLeaderList] = useState(['Hoàng Văn E', 'Nguyễn Văn F']);
  const [hrList, setHrList] = useState(['Lê Thị H (HR)', 'Phạm Văn K (HR)']);

  const [newPm, setNewPm] = useState('');
  const [newLeader, setNewLeader] = useState('');
  const [newHr, setNewHr] = useState('');

  const [holidays, setHolidays] = useState<Holiday[]>(getHolidays());
  const [newHolidayFrom, setNewHolidayFrom] = useState<Dayjs | null>(null);
  const [newHolidayTo, setNewHolidayTo] = useState<Dayjs | null>(null);
  const [newHolidayName, setNewHolidayName] = useState('');

  const [proxyForm] = Form.useForm();
  const [proxyType, setProxyType] = useState<'leave' | 'wfh' | 'late'>('leave');

  const selectedEmployeeId = Form.useWatch('employeeId', proxyForm);
  const leaveType = Form.useWatch('leaveType', proxyForm);
  const startDate = Form.useWatch('startDate', proxyForm);
  const endDate = Form.useWatch('endDate', proxyForm);

  const employeeInfo = selectedEmployeeId ? EMPLOYEES_DATA[selectedEmployeeId] : null;

  useEffect(() => {
    const savedRole = localStorage.getItem('hicas_role') as Role;
    if (savedRole) setCurrentRole(savedRole);
  }, []);

  if (currentRole !== 'HR') {
    return (
      <div className="hw-card" style={{ padding: '60px 20px', textAlign: 'center', marginTop: 20 }}>
        <div style={{ width: 72, height: 72, borderRadius: 20, background: '#FAF9F6', border: '1px solid #E6E2DA', display: 'grid', placeItems: 'center', margin: '0 auto 16px' }}>
          <SafetyCertificateOutlined style={{ fontSize: 34, color: '#9E9A93' }} />
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: '#232226', margin: '0 0 8px' }}>Không có quyền truy cập</h2>
        <p style={{ color: '#64626A', fontSize: 14, margin: 0 }}>Chỉ dành cho HR.</p>
      </div>
    );
  }

  const handleCreateProxy = () => {
    proxyForm.validateFields().then((values) => {
      if (proxyType === 'leave') {
        if (values.endDate < values.startDate) {
          proxyForm.setFields([{ name: 'endDate', errors: ['Ngày kết thúc không được nhỏ hơn ngày bắt đầu.'] }]);
          return;
        }
        let calcDays = values.endDate.diff(values.startDate, 'day') + 1;
        if (values.halfDay === 'morning' || values.halfDay === 'afternoon') calcDays = 0.5;

        if (values.leaveType === 'Phép năm' && calcDays > 12) {
          proxyForm.setFields([{ name: 'endDate', errors: ['Số ngày phép còn lại của nhân viên không đủ.'] }]);
          return;
        }
        if (values.leaveType === 'Nghỉ ốm' && calcDays >= 3 && !values.medicalDoc) {
          proxyForm.setFields([{ name: 'medicalDoc', errors: ['Bắt buộc nhập tên giấy tờ y tế khi nghỉ ốm >= 3 ngày.'] }]);
          return;
        }
      }

      if (proxyType === 'wfh') {
        if (values.endDate < values.startDate) {
          proxyForm.setFields([{ name: 'endDate', errors: ['Ngày kết thúc không được nhỏ hơn ngày bắt đầu.'] }]);
          return;
        }
        const diffDays = values.endDate.diff(values.startDate, 'day') + 1;
        if (diffDays > 3) {
          proxyForm.setFields([{ name: 'endDate', errors: ['Số ngày WFH tối đa trong 1 lần là 3 ngày.'] }]);
          return;
        }
      }

      if (proxyType === 'late') {
        if (values.minutes > 30) {
          proxyForm.setFields([{ name: 'minutes', errors: ['Số phút đi muộn không được vượt quá 30 phút.'] }]);
          return;
        }
      }

      const now = dayjs();
      const currentUserId = localStorage.getItem('hicas_userId') || 'HR001';
      const orderId = `PROXY-${Date.now()}`;
      let orderData: any = {};

      if (proxyType === 'leave') {
        let calcDays = values.endDate.diff(values.startDate, 'day') + 1;
        if (values.halfDay === 'morning' || values.halfDay === 'afternoon') calcDays = 0.5;
        orderData = {
          id: orderId,
          code: `LV-PROXY-${Date.now()}`,
          empId: values.employeeId,
          empName: employeeInfo?.name || '',
          leaveType: values.leaveType,
          startDate: values.startDate.format('DD/MM/YYYY'),
          endDate: values.endDate.format('DD/MM/YYYY'),
          days: calcDays,
          reason: values.reason,
          status: 'Chờ duyệt',
          approver: employeeInfo?.pm || 'Trần Thị B (PM)',
          createdAt: now.format('DD/MM/YYYY HH:mm'),
          createdBy: currentUserId,
          isProxy: true,
          proxyNote: values.proxyNote || '',
        };
      } else if (proxyType === 'wfh') {
        const diffDays = values.endDate.diff(values.startDate, 'day') + 1;
        orderData = {
          id: orderId,
          code: `WFH-PROXY-${Date.now()}`,
          empId: values.employeeId,
          empName: employeeInfo?.name || '',
          startDate: values.startDate.format('DD/MM/YYYY'),
          endDate: values.endDate.format('DD/MM/YYYY'),
          days: diffDays,
          reason: values.reason,
          status: 'Chờ duyệt',
          approver: employeeInfo?.leader || 'Hoàng Văn E (Leader)',
          createdAt: now.format('DD/MM/YYYY HH:mm'),
          createdBy: currentUserId,
          isProxy: true,
          proxyNote: values.proxyNote || '',
        };
      } else {
        orderData = {
          id: orderId,
          code: `LATE-PROXY-${Date.now()}`,
          empId: values.employeeId,
          empName: employeeInfo?.name || '',
          date: values.lateDate.format('DD/MM/YYYY'),
          minutes: values.minutes,
          reason: values.reason,
          status: 'Chờ duyệt',
          approver: employeeInfo?.pm || 'Trần Thị B (PM)',
          creator: values.employeeId,
          createdAt: now.format('DD/MM/YYYY HH:mm'),
          createdBy: currentUserId,
          isProxy: true,
          proxyNote: values.proxyNote || '',
        };
      }

      pushProxyOrderLog({
        type: proxyType,
        employeeId: values.employeeId,
        employeeName: employeeInfo?.name || '',
        createdBy: currentUserId,
        createdAt: now.format('DD/MM/YYYY HH:mm'),
        orderData,
      });

      message.success(`Đã tạo đơn hộ cho ${employeeInfo?.name} thành công. Log đã được ghi lại.`);
      proxyForm.resetFields();
    }).catch(() => message.warning('Vui lòng điền đầy đủ thông tin.'));
  };

  const handleSaveConfig = () => message.success('Đã lưu cấu hình hệ thống thành công.');

  const addPm = () => { if (newPm) { setPmList([...pmList, newPm]); setNewPm(''); } };
  const removePm = (name: string) => setPmList(pmList.filter(p => p !== name));
  const addLeader = () => { if (newLeader) { setLeaderList([...leaderList, newLeader]); setNewLeader(''); } };
  const removeLeader = (name: string) => setLeaderList(leaderList.filter(l => l !== name));
  const addHr = () => { if (newHr) { setHrList([...hrList, newHr]); setNewHr(''); } };
  const removeHr = (name: string) => setHrList(hrList.filter(h => h !== name));

  const addHoliday = () => {
    if (!newHolidayFrom || !newHolidayTo) {
      return message.warning('Vui lòng chọn đầy đủ từ ngày và đến ngày lễ.');
    }
    if (!newHolidayName.trim()) return message.warning('Vui lòng nhập tên ngày lễ.');

    const from = newHolidayFrom.format('DD/MM/YYYY');
    const to = newHolidayTo.format('DD/MM/YYYY');
    if (newHolidayTo.isBefore(newHolidayFrom, 'day')) {
      return message.warning('Ngày kết thúc không được nhỏ hơn ngày bắt đầu.');
    }

    const newStart = newHolidayFrom.startOf('day');
    const newEnd = newHolidayTo.startOf('day');
    const conflict = holidays.find(h => {
      const hStart = dayjs(h.from, 'DD/MM/YYYY').startOf('day');
      const hEnd = dayjs(h.to, 'DD/MM/YYYY').startOf('day');
      return !(newEnd.isBefore(hStart, 'day') || newStart.isAfter(hEnd, 'day'));
    });
    if (conflict) {
      return message.warning(`Khoảng ngày bị trùng với kỳ nghỉ "${conflict.name}" (${formatHolidayRange(conflict)}).`);
    }

    const updated = [
      ...holidays,
      { id: `h-${Date.now()}`, from, to, name: newHolidayName.trim() }
    ].sort((a, b) => dayjs(a.from, 'DD/MM/YYYY').valueOf() - dayjs(b.from, 'DD/MM/YYYY').valueOf());

    setHolidays(updated);
    saveHolidays(updated);
    setNewHolidayFrom(null);
    setNewHolidayTo(null);
    setNewHolidayName('');
    message.success('Đã thêm kỳ nghỉ lễ.');
  };

  const removeHoliday = (id: string) => {
    const updated = holidays.filter(h => h.id !== id);
    setHolidays(updated);
    saveHolidays(updated);
    message.success('Đã xóa kỳ nghỉ lễ.');
  };

  const tabItems = [
    { key: 'create', label: <span className="inline-flex items-center gap-1.5 font-semibold"><FileAddOutlined /> Tạo đơn hộ</span> },
    { key: 'config', label: <span className="inline-flex items-center gap-1.5 font-semibold"><SettingOutlined /> Cấu hình</span> },
    { key: 'directory', label: <span className="inline-flex items-center gap-1.5 font-semibold"><TeamOutlined /> Nhân sự</span> },
    { key: 'holidays', label: <span className="inline-flex items-center gap-1.5 font-semibold"><CalendarOutlined /> Ngày lễ</span> },
  ];

  return (
    <div style={{ paddingBottom: 24 }}>
      {/* Header đồng bộ thương hiệu HiCAS */}
      <div className="mb-3.5">
        <h1 style={{ fontSize: 'clamp(19px, 3vw, 24px)', fontWeight: 800, color: '#232226', margin: 0, lineHeight: 1.25 }}>
          Quản trị hệ thống
        </h1>
        <p style={{ color: '#64626A', margin: '4px 0 0', fontSize: 13 }}>
          Cấu hình tham số, danh mục gốc, ngày lễ và tạo đơn hộ cho nhân viên
        </p>
      </div>

      {/* Thanh Tabs nổi bo tròn */}
      <div className="hw-card mb-3.5" style={{ padding: '4px clamp(10px, 2vw, 18px)' }}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}
          style={{ marginBottom: 0 }}
        />
      </div>

      {/* Nội dung từng Tab */}
      <div className="hw-card" style={{ padding: 'clamp(16px, 3vw, 24px)' }}>
        {activeTab === 'create' && (
          <div style={{ maxWidth: 640, margin: '0 auto' }}>
            <Alert
              message={<span style={{ fontWeight: 700, color: '#232226' }}>Chức năng tạo đơn hộ</span>}
              description="HR có thể tạo đơn hộ cho nhân viên với mọi ngày (kể cả quá khứ, Chủ nhật) để xử lý các trường hợp nhân viên quên khai báo. Đơn tạo hộ sẽ được ghi log và đẩy vào lịch sử của nhân viên."
              type="info"
              showIcon
              style={{
                marginBottom: 20,
                borderRadius: 14,
                background: '#FFF8F2',
                border: '1px solid #F8C9A8',
              }}
            />

            <Form form={proxyForm} layout="vertical">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                <Form.Item label={<span className="font-semibold text-[#232226]">Chọn nhân viên (Người được tạo hộ)</span>} name="employeeId" rules={[{ required: true, message: 'Chọn nhân viên' }]}>
                  <Select
                    placeholder="Tìm kiếm nhân viên..."
                    showSearch
                    size="large"
                    options={Object.entries(EMPLOYEES_DATA).map(([id, data]) => ({ value: id, label: `${data.name} (${id})` }))}
                  />
                </Form.Item>

                <Form.Item label={<span className="font-semibold text-[#232226]">Loại đơn cần tạo</span>} name="orderType" rules={[{ required: true }]} initialValue="leave">
                  <Select
                    size="large"
                    onChange={(val) => {
                      setProxyType(val);
                      proxyForm.resetFields(['leaveType', 'startDate', 'endDate', 'medicalDoc', 'reason', 'minutes', 'lateDate']);
                    }}
                    options={[
                      { value: 'leave', label: 'Đơn nghỉ phép' },
                      { value: 'wfh', label: 'Đơn WFH' },
                      { value: 'late', label: 'Đơn đi muộn' }
                    ]}
                  />
                </Form.Item>
              </div>

              <div
                className="hw-soft-box"
                style={{
                  padding: 'clamp(14px, 2.5vw, 20px)',
                  marginBottom: 20,
                  borderLeft: '4px solid #F37021',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#F37021' }} />
                  <h4 style={{ fontSize: 15, fontWeight: 800, margin: 0, color: '#232226' }}>
                    Thông tin đơn {proxyType === 'leave' ? 'nghỉ phép' : proxyType === 'wfh' ? 'WFH' : 'đi muộn'}
                  </h4>
                </div>

                {proxyType === 'leave' && (
                  <>
                    <Form.Item label={<span className="font-semibold">Loại nghỉ</span>} name="leaveType" rules={[{ required: true }]} initialValue="Phép năm">
                      <Select size="large" options={LEAVE_TYPES} />
                    </Form.Item>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
                      <Form.Item label={<span className="font-semibold">Từ ngày</span>} name="startDate" rules={[{ required: true }]}>
                        <DatePicker size="large" style={{ width: '100%' }} format="DD/MM/YYYY" />
                      </Form.Item>
                      <Form.Item label={<span className="font-semibold">Đến ngày</span>} name="endDate" rules={[{ required: true }]}>
                        <DatePicker size="large" style={{ width: '100%' }} format="DD/MM/YYYY" />
                      </Form.Item>
                    </div>
                    {leaveType === 'Nghỉ ốm' && startDate && endDate && endDate.diff(startDate, 'day') + 1 >= 3 && (
                      <Form.Item label={<span className="font-semibold">Tên giấy tờ y tế (Bắt buộc)</span>} name="medicalDoc" rules={[{ required: true, message: 'Nhập tên giấy tờ y tế' }]}>
                        <Input size="large" placeholder="Ví dụ: Giấy chứng nhận nghỉ việc hưởng BHXH..." />
                      </Form.Item>
                    )}
                    <Form.Item label={<span className="font-semibold">Lý do nghỉ</span>} name="reason" rules={[{ required: true, message: 'Nhập lý do' }]}>
                      <Input.TextArea rows={2} placeholder="Nhập lý do..." />
                    </Form.Item>
                  </>
                )}

                {proxyType === 'wfh' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
                      <Form.Item label={<span className="font-semibold">Ngày bắt đầu</span>} name="startDate" rules={[{ required: true }]}>
                        <DatePicker size="large" style={{ width: '100%' }} format="DD/MM/YYYY" />
                      </Form.Item>
                      <Form.Item label={<span className="font-semibold">Ngày kết thúc</span>} name="endDate" rules={[{ required: true }]} extra="Tối đa 3 ngày">
                        <DatePicker size="large" style={{ width: '100%' }} format="DD/MM/YYYY" />
                      </Form.Item>
                    </div>
                    <Form.Item label={<span className="font-semibold">Lý do WFH</span>} name="reason" rules={[{ required: true, message: 'Nhập lý do' }]}>
                      <Input.TextArea rows={2} placeholder="Nhập lý do chi tiết..." />
                    </Form.Item>
                  </>
                )}

                {proxyType === 'late' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
                      <Form.Item label={<span className="font-semibold">Ngày đi muộn</span>} name="lateDate" rules={[{ required: true }]}>
                        <DatePicker size="large" style={{ width: '100%' }} format="DD/MM/YYYY" />
                      </Form.Item>
                      <Form.Item label={<span className="font-semibold">Số phút đi muộn</span>} name="minutes" rules={[{ required: true }]} extra="Tối đa 30 phút">
                        <InputNumber size="large" min={1} max={30} style={{ width: '100%' }} placeholder="Tối đa 30 phút" />
                      </Form.Item>
                    </div>
                    <Form.Item label={<span className="font-semibold">Lý do đi muộn</span>} name="reason" rules={[{ required: true, message: 'Nhập lý do' }]}>
                      <Input.TextArea rows={2} placeholder="Nhập lý do chi tiết..." />
                    </Form.Item>
                  </>
                )}

                <Form.Item label={<span className="font-semibold">Ghi chú của người tạo hộ</span>} name="proxyNote" style={{ marginBottom: 0 }}>
                  <Input.TextArea rows={2} placeholder="Lý do HR tạo hộ..." />
                </Form.Item>
              </div>

              <Flex gap={10} justify="flex-end" wrap="wrap">
                <Button size="large" onClick={() => proxyForm.resetFields()} style={{ flex: '1 1 110px', maxWidth: 160 }}>
                  Hủy
                </Button>
                <Button type="primary" size="large" onClick={handleCreateProxy} style={{ flex: '1 1 160px', maxWidth: 220 }}>
                  Tạo đơn hộ
                </Button>
              </Flex>
            </Form>
          </div>
        )}

        {activeTab === 'config' && (
          <div style={{ maxWidth: 920, margin: '0 auto' }}>
            <Alert
              message={<span style={{ fontWeight: 700, color: '#232226' }}>Cấu hình tham số hệ thống</span>}
              description="Thay đổi các giới hạn áp dụng cho toàn công ty."
              type="warning"
              showIcon
              style={{
                marginBottom: 20,
                borderRadius: 14,
                background: '#FFF8F2',
                border: '1px solid #F8C9A8',
              }}
            />
            <Form layout="vertical">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card
                  size="small"
                  title={<span className="inline-flex items-center gap-2 font-bold text-[#232226]"><CalendarOutlined style={{ color: '#F37021' }} /> Phân hệ nghỉ phép</span>}
                  style={{ borderColor: '#E6E2DA', borderRadius: 16, background: '#FAF9F6' }}
                  styles={{ header: { borderBottom: '1px solid #E6E2DA', background: '#FFFFFF', borderTopLeftRadius: 16, borderTopRightRadius: 16 } }}
                >
                  <Form.Item label={<span className="font-semibold">Số ngày phép năm mặc định</span>} style={{ marginBottom: 4 }}>
                    <InputNumber size="large" defaultValue={12} style={{ width: '100%' }} addonAfter="ngày" />
                  </Form.Item>
                </Card>

                <Card
                  size="small"
                  title={<span className="inline-flex items-center gap-2 font-bold text-[#232226]"><FileTextOutlined style={{ color: '#F37021' }} /> Phân hệ WFH</span>}
                  style={{ borderColor: '#E6E2DA', borderRadius: 16, background: '#FAF9F6' }}
                  styles={{ header: { borderBottom: '1px solid #E6E2DA', background: '#FFFFFF', borderTopLeftRadius: 16, borderTopRightRadius: 16 } }}
                >
                  <Form.Item label={<span className="font-semibold">Số ngày WFH tối đa/tháng</span>}>
                    <InputNumber size="large" defaultValue={5} style={{ width: '100%' }} addonAfter="ngày" />
                  </Form.Item>
                  <Form.Item label={<span className="font-semibold">Số ngày WFH tối đa/lần</span>} style={{ marginBottom: 4 }}>
                    <InputNumber size="large" defaultValue={3} style={{ width: '100%' }} addonAfter="ngày" />
                  </Form.Item>
                </Card>

                <Card
                  size="small"
                  title={<span className="inline-flex items-center gap-2 font-bold text-[#232226]"><ClockCircleOutlined style={{ color: '#F37021' }} /> Phân hệ đi muộn</span>}
                  style={{ borderColor: '#E6E2DA', borderRadius: 16, background: '#FAF9F6' }}
                  styles={{ header: { borderBottom: '1px solid #E6E2DA', background: '#FFFFFF', borderTopLeftRadius: 16, borderTopRightRadius: 16 } }}
                >
                  <Form.Item label={<span className="font-semibold">Số phút đi muộn tối đa/lần</span>}>
                    <InputNumber size="large" defaultValue={30} style={{ width: '100%' }} addonAfter="phút" />
                  </Form.Item>
                  <Form.Item label={<span className="font-semibold">Số lần đi muộn tối đa/tuần</span>} style={{ marginBottom: 4 }}>
                    <InputNumber size="large" defaultValue={1} style={{ width: '100%' }} addonAfter="lần" />
                  </Form.Item>
                </Card>
              </div>
              <div className="mt-5 flex justify-end">
                <Button type="primary" size="large" onClick={handleSaveConfig} className="w-full sm:w-auto px-8">
                  Lưu cấu hình
                </Button>
              </div>
            </Form>
          </div>
        )}

        {activeTab === 'directory' && (
          <div>
            <Alert
              message={<span style={{ fontWeight: 700, color: '#232226' }}>Quản lý danh mục gốc</span>}
              description="Nhân viên sẽ chỉ được chọn từ danh sách PM/Leader tại đây để đảm bảo tính nhất quán."
              type="info"
              showIcon
              style={{
                marginBottom: 20,
                borderRadius: 14,
                background: '#FFF8F2',
                border: '1px solid #F8C9A8',
              }}
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div>
                <h3 style={{ fontSize: 15, fontWeight: 800, color: '#232226', marginBottom: 12 }}>Danh sách PM & Leader</h3>
                <Card
                  size="small"
                  title={<span className="font-bold text-[#232226]">Quản lý dự án (PM)</span>}
                  style={{ marginBottom: 16, borderColor: '#E6E2DA', borderRadius: 16 }}
                  styles={{ header: { borderBottom: '1px solid #E6E2DA', background: '#FAF9F6', borderTopLeftRadius: 16, borderTopRightRadius: 16 } }}
                >
                  <Space direction="vertical" style={{ width: '100%' }} size={8}>
                    {pmList.map(pm => (
                      <div key={pm} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#FAF9F6', padding: '8px 12px', borderRadius: 10, border: '1px solid #E6E2DA' }}>
                        <Tag color="blue" style={{ margin: 0, fontWeight: 600, borderRadius: 8 }}>{pm}</Tag>
                        <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => removePm(pm)} />
                      </div>
                    ))}
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <Input placeholder="Nhập tên PM mới..." value={newPm} onChange={e => setNewPm(e.target.value)} onPressEnter={addPm} />
                      <Button type="primary" icon={<PlusOutlined />} onClick={addPm}>Thêm</Button>
                    </div>
                  </Space>
                </Card>

                <Card
                  size="small"
                  title={<span className="font-bold text-[#232226]">Quản lý trực tiếp (Leader)</span>}
                  style={{ borderColor: '#E6E2DA', borderRadius: 16 }}
                  styles={{ header: { borderBottom: '1px solid #E6E2DA', background: '#FAF9F6', borderTopLeftRadius: 16, borderTopRightRadius: 16 } }}
                >
                  <Space direction="vertical" style={{ width: '100%' }} size={8}>
                    {leaderList.map(ld => (
                      <div key={ld} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#FAF9F6', padding: '8px 12px', borderRadius: 10, border: '1px solid #E6E2DA' }}>
                        <Tag color="orange" style={{ margin: 0, fontWeight: 600, borderRadius: 8 }}>{ld}</Tag>
                        <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => removeLeader(ld)} />
                      </div>
                    ))}
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <Input placeholder="Nhập tên Leader mới..." value={newLeader} onChange={e => setNewLeader(e.target.value)} onPressEnter={addLeader} />
                      <Button type="primary" icon={<PlusOutlined />} onClick={addLeader}>Thêm</Button>
                    </div>
                  </Space>
                </Card>
              </div>

              <div>
                <h3 style={{ fontSize: 15, fontWeight: 800, color: '#232226', marginBottom: 12 }}>Người nhận CC (HR)</h3>
                <Card
                  size="small"
                  title={<span className="font-bold text-[#232226]">Danh sách HR nhận thông báo</span>}
                  extra={<span className="text-xs text-[#64626A] font-medium">Để tính công</span>}
                  style={{ borderColor: '#E6E2DA', borderRadius: 16 }}
                  styles={{ header: { borderBottom: '1px solid #E6E2DA', background: '#FAF9F6', borderTopLeftRadius: 16, borderTopRightRadius: 16 } }}
                >
                  <Space direction="vertical" style={{ width: '100%' }} size={8}>
                    {hrList.map(hr => (
                      <div key={hr} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#FAF9F6', padding: '8px 12px', borderRadius: 10, border: '1px solid #E6E2DA' }}>
                        <Tag color="green" style={{ margin: 0, fontWeight: 600, borderRadius: 8 }}>{hr}</Tag>
                        <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => removeHr(hr)} />
                      </div>
                    ))}
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <Input placeholder="Nhập tên/email HR mới..." value={newHr} onChange={(e) => setNewHr(e.target.value)} onPressEnter={addHr} />
                      <Button type="primary" icon={<PlusOutlined />} onClick={addHr}>Thêm</Button>
                    </div>
                  </Space>
                </Card>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'holidays' && (
          <div style={{ maxWidth: 800, margin: '0 auto' }}>
            <Alert
              message={<span style={{ fontWeight: 700, color: '#232226' }}>Quản lý ngày lễ</span>}
              description="Mỗi ngày lễ có thể là 1 ngày hoặc kéo dài nhiều ngày (ví dụ Tết Nguyên đán). Hệ thống dùng danh sách này để tính số ngày làm việc (bỏ qua T7, CN và các ngày lễ) khi tạo đơn và tính hạn duyệt."
              type="info"
              showIcon
              style={{
                marginBottom: 20,
                borderRadius: 14,
                background: '#FFF8F2',
                border: '1px solid #F8C9A8',
              }}
            />

            <div className="hw-soft-box" style={{ padding: 16, marginBottom: 18, borderLeft: '4px solid #F37021' }}>
              <h4 style={{ fontSize: 14.5, fontWeight: 800, marginBottom: 12, color: '#232226' }}>Thêm kỳ nghỉ lễ mới</h4>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#64626A', marginBottom: 6 }}>Khoảng ngày</div>
                  <div className="grid grid-cols-2 gap-2">
                    <DatePicker
                      size="large"
                      style={{ width: '100%' }}
                      format="DD/MM/YYYY"
                      value={newHolidayFrom}
                      onChange={(d) => {
                        setNewHolidayFrom(d);
                        if (d && newHolidayTo && d.isAfter(newHolidayTo, 'day')) {
                          setNewHolidayTo(null);
                        }
                      }}
                      placeholder="Từ ngày"
                    />
                    <DatePicker
                      size="large"
                      style={{ width: '100%' }}
                      format="DD/MM/YYYY"
                      value={newHolidayTo}
                      disabledDate={(current) => (newHolidayFrom ? current.isBefore(newHolidayFrom, 'day') : false)}
                      onChange={(d) => setNewHolidayTo(d)}
                      placeholder="Đến ngày"
                    />
                  </div>
                </div>
                <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#64626A', marginBottom: 6 }}>Tên kỳ nghỉ</div>
                  <Input
                    size="large"
                    placeholder="Ví dụ: Tết Nguyên đán, Quốc khánh..."
                    value={newHolidayName}
                    onChange={(e) => setNewHolidayName(e.target.value)}
                    onPressEnter={addHoliday}
                  />
                </div>
                <Button type="primary" size="large" icon={<PlusOutlined />} onClick={addHoliday} className="w-full sm:w-auto">
                  Thêm
                </Button>
              </div>
            </div>

            {holidays.length === 0 ? (
              <Empty description="Chưa có ngày lễ nào. Thêm kỳ nghỉ để hệ thống tính đúng ngày làm việc." />
            ) : (
              <div>
                <div style={{ fontSize: 13, color: '#64626A', marginBottom: 10, fontWeight: 600 }}>
                  Tổng cộng: <strong style={{ color: '#F37021' }}>{holidays.length}</strong> kỳ nghỉ
                </div>
                <Space direction="vertical" style={{ width: '100%' }} size={8}>
                  {holidays.map(h => {
                    const from = dayjs(h.from, 'DD/MM/YYYY');
                    const to = dayjs(h.to, 'DD/MM/YYYY');
                    const totalDays = to.diff(from, 'day') + 1;
                    return (
                      <div
                        key={h.id}
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#FAF9F6', padding: '10px 14px', borderRadius: 12, border: '1px solid #E6E2DA' }}
                      >
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <Tag color="volcano" style={{ margin: 0, fontWeight: 700, borderRadius: 8 }}>{formatHolidayRange(h)}</Tag>
                          <Tag style={{ margin: 0, borderRadius: 8, background: '#FFFFFF' }}>{totalDays} ngày</Tag>
                          <span style={{ fontSize: 14, color: '#232226', fontWeight: 700 }}>{h.name}</span>
                        </div>
                        <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => removeHoliday(h.id)} />
                      </div>
                    );
                  })}
                </Space>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}