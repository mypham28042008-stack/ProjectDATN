// ==========================================
// Định nghĩa role & trạng thái
// ==========================================

export type Role = 'Nhân viên' | 'PM' | 'Leader' | 'HR' | 'BGĐ';

export type OrderStatus =
  | 'Lưu tạm'
  | 'Chờ duyệt'
  | 'Đã duyệt'
  | 'Từ chối'
  | 'Hết hạn'
  | 'Hủy'
  | 'Đã duyệt (Hợp thức hóa)';

export const statusColor: Record<string, { bg: string; color: string }> = {
  'Lưu tạm':                 { bg: '#F1EFEA', color: '#64626A' },
  'Chờ duyệt':               { bg: '#FFF1E7', color: '#D45A17' },
  'Đã duyệt':                { bg: '#F2FAF5', color: '#1E6F42' },
  'Từ chối':                 { bg: '#FDF2F2', color: '#C23535' },
  'Hết hạn':                 { bg: '#FFF7E6', color: '#D46B08' },
  'Hủy':                     { bg: '#F1EFEA', color: '#434F62' },
  'Đã duyệt (Hợp thức hóa)': { bg: '#EAF2FF', color: '#1D4ED8' },
};

type OrderBase = {
  id: string;
  code: string;
  empId: string;
  empName: string;
  reason: string;
  status: OrderStatus;
  approver: string;
  createdAt: string;
  isProxy?: boolean;
  proxyNote?: string;
  createdBy?: string;
};

export type WFHOrder = OrderBase & { startDate: string; endDate: string; days: number; };
export type LeaveOrder = OrderBase & { leaveType: string; startDate: string; endDate: string; days: number; };
export type LateOrder = OrderBase & { date: string; minutes: number; creator: string; };

export const wfhOrders: WFHOrder[] = [
  { id: '1', code: 'WFH0001', empId: 'NV001', empName: 'Nguyễn Văn A', startDate: '05/11/2026', endDate: '05/11/2026', days: 1, reason: 'Việc gia đình', status: 'Chờ duyệt', approver: 'Hoàng Văn E (Leader)', createdBy: 'NV001', createdAt: '2026-11-03T08:00:00' },
  { id: '2', code: 'WFH0002', empId: 'NV002', empName: 'Lê Văn C', startDate: '06/11/2026', endDate: '07/11/2026', days: 2, reason: 'Đau ốm', status: 'Chờ duyệt', approver: 'Trần Thị B (PM)', createdBy: 'NV002', createdAt: '2026-11-03T09:00:00' },
  { id: '3', code: 'WFH0003', empId: 'NV003', empName: 'Phạm Thị D', startDate: '01/11/2026', endDate: '01/11/2026', days: 1, reason: 'Thiên tai (Bão lũ)', status: 'Đã duyệt', approver: 'Hoàng Văn E (Leader)', createdBy: 'NV003', createdAt: '2026-10-30T10:00:00' },
  { id: '4', code: 'WFH0004', empId: 'NV001', empName: 'Nguyễn Văn A', startDate: '02/11/2026', endDate: '02/11/2026', days: 1, reason: 'Việc gia đình', status: 'Từ chối', approver: 'Trần Thị B (PM)', createdBy: 'NV001', createdAt: '2026-10-29T08:00:00' },
  { id: '6', code: 'WFH0006', empId: 'PM001', empName: 'Trần Thị B (PM)', startDate: '10/11/2026', endDate: '10/11/2026', days: 1, reason: 'Việc riêng', status: 'Từ chối', approver: 'Ban Giám đốc', createdBy: 'PM001', createdAt: '2026-11-04T10:00:00' },
  { id: '5', code: 'WFH0005', empId: 'NV001', empName: 'Nguyễn Văn A', startDate: '17/11/2026', endDate: '17/11/2026', days: 1, reason: 'Việc nhà', status: 'Đã duyệt', approver: 'Hoàng Văn E (Leader)', createdBy: 'NV001', createdAt: '2026-11-10T08:00:00' },
];

export const leaveOrders: LeaveOrder[] = [
  { id: '1', code: 'LV0001', empId: 'NV001', empName: 'Nguyễn Văn A', leaveType: 'Phép năm', startDate: '10/11/2026', endDate: '11/11/2026', days: 2, reason: 'Việc gia đình', status: 'Chờ duyệt', approver: 'Trần Thị B (PM)', createdBy: 'NV001', createdAt: '2026-11-03T08:00:00' },
  { id: '2', code: 'LV0002', empId: 'NV002', empName: 'Lê Văn C', leaveType: 'Nghỉ ốm', startDate: '05/11/2026', endDate: '07/11/2026', days: 3, reason: 'Sốt xuất huyết', status: 'Chờ duyệt', approver: 'Ban Giám đốc', createdBy: 'NV002', createdAt: '2026-11-03T09:00:00' },
  { id: '3', code: 'LV0003', empId: 'NV001', empName: 'Nguyễn Văn A', leaveType: 'Nghỉ nửa ngày', startDate: '01/11/2026', endDate: '01/11/2026', days: 0.5, reason: 'Đi khám bệnh', status: 'Đã duyệt', approver: 'Hoàng Văn E (Leader)', createdBy: 'NV001', createdAt: '2026-10-31T08:00:00' },
  { id: '4', code: 'LV0004', empId: 'NV001', empName: 'Nguyễn Văn A', leaveType: 'Phép năm', startDate: '15/11/2026', endDate: '15/11/2026', days: 1, reason: 'Việc riêng', status: 'Từ chối', approver: 'Trần Thị B (PM)', createdBy: 'NV001', createdAt: '2026-11-01T08:00:00' },
  { id: '6', code: 'LV0006', empId: 'PM001', empName: 'Trần Thị B (PM)', leaveType: 'Phép năm', startDate: '25/11/2026', endDate: '25/11/2026', days: 1, reason: 'Việc gia đình', status: 'Từ chối', approver: 'Ban Giám đốc', createdBy: 'PM001', createdAt: '2026-11-05T08:00:00' },
  { id: '5', code: 'LV0005', empId: 'NV001', empName: 'Nguyễn Văn A', leaveType: 'Phép năm', startDate: '09/11/2026', endDate: '11/11/2026', days: 3, reason: 'Việc gia đình', status: 'Đã duyệt', approver: 'Ban Giám đốc', createdBy: 'NV001', createdAt: '2026-11-01T08:00:00' },
];

export const mockLateOrders: LateOrder[] = [
  { id: '1', code: 'LATE001', empId: 'NV001', empName: 'Nguyễn Văn A', date: '05/11/2026', minutes: 15, reason: 'Tắc đường', status: 'Chờ duyệt', approver: 'Trần Thị B (PM)', creator: 'NV001', createdBy: 'NV001', createdAt: '2026-11-05T08:30:00' },
  { id: '2', code: 'LATE002', empId: 'NV002', empName: 'Lê Văn C', date: '06/11/2026', minutes: 30, reason: 'Hỏng xe', status: 'Đã duyệt', approver: 'Hoàng Văn E (Leader)', creator: 'NV002', createdBy: 'NV002', createdAt: '2026-11-06T08:30:00' },
  { id: '4', code: 'LATE004', empId: 'PM001', empName: 'Trần Thị B (PM)', date: '07/11/2026', minutes: 10, reason: 'Tắc đường', status: 'Chờ duyệt', approver: 'Ban Giám đốc', creator: 'PM001', createdBy: 'PM001', createdAt: '2026-11-07T08:30:00' },
];

export const APPROVERS = [
  { value: 'Trần Thị B (PM)', label: 'Trần Thị B (PM)' },
  { value: 'Hoàng Văn E (Leader)', label: 'Hoàng Văn E (Leader)' },
  { value: 'Nguyễn Văn F (Leader)', label: 'Nguyễn Văn F (Leader)' },
];

export const LEAVE_TYPES = [
  { value: 'Phép năm', label: 'Phép năm (Có lương - Trừ quỹ)' },
  { value: 'Nghỉ ốm', label: 'Nghỉ ốm (Hưởng BHXH)' },
  { value: 'Nghỉ sinh', label: 'Nghỉ sinh (Thai sản)' },
  { value: 'Nghỉ vợ sinh', label: 'Nghỉ vợ sinh' },
  { value: 'Nghỉ không lương', label: 'Nghỉ không lương' },
  { value: 'Đi công tác', label: 'Đi công tác (Có lương)' },
];

// ==========================================
// 5. Dữ liệu chấm công (Giả lập)
// ==========================================
export type AttendanceRecord = {
  id: string;
  empId: string;
  date: string;
  checkIn?: string;
  checkOut?: string;
};

const generateNovAttendance = (): AttendanceRecord[] => {
  const records: AttendanceRecord[] = [];
  const daysInNov = 30;

  for (let i = 1; i <= daysInNov; i++) {
    const d = i < 10 ? `0${i}` : `${i}`;
    const dateStr = `${d}/11/2026`;
    const dayOfWeek = new Date(2026, 10, i).getDay();

    if (dayOfWeek === 0 || dayOfWeek === 6) continue;
    if ([9, 10, 11, 17].includes(i)) continue;
    if (i === 13) continue;

    if ([3, 6, 19, 24, 27].includes(i)) {
      records.push({ id: `gen-${i}`, empId: 'NV001', date: dateStr, checkIn: '09:15', checkOut: i === 19 ? '17:00' : '17:30' });
    } else if ([4, 12, 20].includes(i)) {
      records.push({ id: `gen-${i}`, empId: 'NV001', date: dateStr, checkIn: '09:00' });
    } else if (i === 23) {
      records.push({ id: `gen-${i}`, empId: 'NV001', date: dateStr, checkIn: '09:45', checkOut: '17:30' });
    } else {
      records.push({ id: `gen-${i}`, empId: 'NV001', date: dateStr, checkIn: '09:00', checkOut: '17:30' });
    }
  }
  return records;
};

export const mockAttendance: AttendanceRecord[] = [
  ...generateNovAttendance(),
  { id: 'b1', empId: 'NV002', date: '02/11/2026', checkIn: '09:00', checkOut: '17:30' },
  { id: 'b2', empId: 'NV002', date: '03/11/2026', checkIn: '09:00', checkOut: '17:00' },
];

// ==========================================
// 6. Danh sách nhân viên (để phục vụ xuất file)
// ==========================================
export const mockEmployees = [
  { id: 'NV001', name: 'Nguyễn Văn A' },
  { id: 'NV002', name: 'Lê Văn C' },
  { id: 'NV003', name: 'Phạm Thị D' },
  { id: 'PM001', name: 'Trần Thị B (PM)' },
  { id: 'HR001', name: 'HR (HR001)' },
];