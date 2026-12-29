// Helper quản lý ngày lễ (hỗ trợ kỳ nghỉ nhiều ngày) và đếm ngày làm việc
import dayjs, { Dayjs } from 'dayjs';

export type Holiday = {
  id: string;
  from: string;   // dd/mm/yyyy
  to: string;     // dd/mm/yyyy (>= from)
  name: string;
};

const HOLIDAY_KEY = 'hawee_holidays';

// Danh sách ngày lễ mặc định (HR có thể sửa trong AdminSettings)
const DEFAULT_HOLIDAYS: Holiday[] = [
  { id: 'h1',  from: '01/01/2026', to: '01/01/2026', name: 'Tết Dương lịch' },
  { id: 'h2',  from: '16/02/2026', to: '20/02/2026', name: 'Tết Nguyên đán' },
  { id: 'h3',  from: '26/04/2026', to: '26/04/2026', name: 'Giỗ Tổ Hùng Vương' },
  { id: 'h4',  from: '30/04/2026', to: '01/05/2026', name: 'Giải phóng miền Nam & Quốc tế Lao động' },
  { id: 'h5',  from: '02/09/2026', to: '03/09/2026', name: 'Quốc khánh (nghỉ bù)' },
];

export function getHolidays(): Holiday[] {
  const raw = localStorage.getItem(HOLIDAY_KEY);
  if (!raw) return DEFAULT_HOLIDAYS;
  try {
    return JSON.parse(raw);
  } catch {
    return DEFAULT_HOLIDAYS;
  }
}

export function saveHolidays(list: Holiday[]) {
  localStorage.setItem(HOLIDAY_KEY, JSON.stringify(list));
}

/**
 * Tập hợp TẤT CẢ các ngày thuộc các kỳ nghỉ, dạng 'YYYY-MM-DD'.
 * Dùng để tra cứu nhanh.
 */
export function getHolidaySet(): Set<string> {
  const set = new Set<string>();
  for (const h of getHolidays()) {
    const start = dayjs(h.from, 'DD/MM/YYYY').startOf('day');
    const end = dayjs(h.to, 'DD/MM/YYYY').startOf('day');
    if (end.isBefore(start, 'day')) continue;
    let cur = start;
    while (!cur.isAfter(end, 'day')) {
      set.add(cur.format('YYYY-MM-DD'));
      cur = cur.add(1, 'day');
    }
  }
  return set;
}

/** Kiểm tra 1 ngày có phải ngày làm việc không (không phải T7, CN, lễ) */
export function isWorkingDay(d: Dayjs, holidaySet?: Set<string>): boolean {
  const dow = d.day(); // 0 = CN, 6 = T7
  if (dow === 0 || dow === 6) return false;
  const set = holidaySet || getHolidaySet();
  return !set.has(d.format('YYYY-MM-DD'));
}

/**
 * Đếm số ngày làm việc giữa start và end (bao gồm cả 2 đầu).
 * Bỏ T7, CN, ngày lễ.
 */
export function countWorkingDays(start: Dayjs, end: Dayjs): number {
  if (end.isBefore(start, 'day')) return 0;
  const holidaySet = getHolidaySet();
  let count = 0;
  let cur = start.startOf('day');
  const last = end.startOf('day');
  while (!cur.isAfter(last, 'day')) {
    if (isWorkingDay(cur, holidaySet)) count++;
    cur = cur.add(1, 'day');
  }
  return count;
}

/**
 * Lùi/tiến `offset` ngày làm việc tính từ `base`.
 * Bỏ T7, CN, ngày lễ.
 */
export function addWorkingDays(base: Dayjs, offset: number): Dayjs {
  const holidaySet = getHolidaySet();
  let result = base.startOf('day');
  let remaining = Math.abs(offset);
  const step = offset >= 0 ? 1 : -1;
  while (remaining > 0) {
    result = result.add(step, 'day');
    if (isWorkingDay(result, holidaySet)) remaining--;
  }
  return result;
}

/** Format khoảng ngày lễ để hiển thị: "dd/mm/yyyy" hoặc "dd/mm/yyyy → dd/mm/yyyy" */
export function formatHolidayRange(h: Holiday): string {
  if (h.from === h.to) return h.from;
  return `${h.from} → ${h.to}`;
}