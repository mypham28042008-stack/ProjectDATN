import dayjs, { Dayjs } from 'dayjs';
import { leaveOrders, wfhOrders, mockLateOrders, mockAttendance, type AttendanceRecord } from '../data/mock';
import { getProxyOrders } from './proxyOrders';
import { isWorkingDay } from './holidays';

export type TimesheetStatus = 'holiday' | 'full' | 'warning' | 'absent';

export type DayDetails = {
  status: TimesheetStatus;
  attendance: AttendanceRecord | null;
  leaves: any[];
  wfhs: any[];
  trip: any[];
  lates: any[];
  actualWork: number;
  lateMinutes: number;
  earlyMinutes: number;
  otMinutes: number;
};

export function getTimesheetForDate(empId: string, date: Dayjs): DayDetails {
  const dateStr = date.format('DD/MM/YYYY');
  
  if (!isWorkingDay(date)) {
    return { status: 'holiday', attendance: null, leaves: [], wfhs: [], trip: [], lates: [], actualWork: 0, lateMinutes: 0, earlyMinutes: 0, otMinutes: 0 };
  }

  const attendance = mockAttendance.find(a => a.empId === empId && a.date === dateStr) || null;

  const allLeaves = [...leaveOrders, ...getProxyOrders('leave')];
  const allWfhs = [...wfhOrders, ...getProxyOrders('wfh')];
  const allLates = [...mockLateOrders, ...getProxyOrders('late')];

  const leaves = allLeaves.filter(o => o.empId === empId && o.status === 'Đã duyệt' && isDateInRange(dateStr, o.startDate, o.endDate));
  const wfhs = allWfhs.filter(o => o.empId === empId && o.status === 'Đã duyệt' && isDateInRange(dateStr, o.startDate, o.endDate));
  const trip = leaves.filter(o => o.leaveType === 'Đi công tác');
  const normalLeaves = leaves.filter(o => o.leaveType !== 'Đi công tác');
  const lates = allLates.filter(o => o.empId === empId && o.status === 'Đã duyệt' && o.date === dateStr);

  let actualWork = 0;
  let lateMinutes = 0;
  let earlyMinutes = 0;
  let otMinutes = 0;

  const hasExcuse = normalLeaves.length > 0 || wfhs.length > 0 || trip.length > 0;
  
  if (hasExcuse) {
    actualWork = normalLeaves.length > 0 && normalLeaves[0].days === 0.5 ? 0.5 : 1;
  } else if (attendance) {
    actualWork = attendance.checkIn ? (attendance.checkOut ? 1 : 0.5) : 0;

    // Mốc 09:00
    if (attendance.checkIn) {
      const inTime = dayjs(`2000-01-01 ${attendance.checkIn}`);
      const standardIn = dayjs(`2000-01-01 09:00`);
      if (inTime.isAfter(standardIn)) lateMinutes = inTime.diff(standardIn, 'minute');
    }

    // Mốc 17:30
    if (attendance.checkOut) {
      const outTime = dayjs(`2000-01-01 ${attendance.checkOut}`);
      const standardOut = dayjs(`2000-01-01 17:30`);
      if (outTime.isBefore(standardOut)) earlyMinutes = standardOut.diff(outTime, 'minute');
      else otMinutes = outTime.diff(standardOut, 'minute');
    }
  }

  let status: TimesheetStatus = 'full';
  if (hasExcuse) status = 'full';
  else if (!attendance && lates.length === 0) status = 'absent';
  else if (lateMinutes > 0 || earlyMinutes > 0 || (attendance && !attendance.checkOut) || lates.length > 0) status = 'warning';

  return { status, attendance, leaves: normalLeaves, wfhs, trip, lates, actualWork, lateMinutes, earlyMinutes, otMinutes };
}

function isDateInRange(targetStr: string, startStr: string, endStr: string) {
  const target = dayjs(targetStr, 'DD/MM/YYYY');
  const start = dayjs(startStr, 'DD/MM/YYYY');
  const end = dayjs(endStr, 'DD/MM/YYYY');
  return !target.isBefore(start, 'day') && !target.isAfter(end, 'day');
}