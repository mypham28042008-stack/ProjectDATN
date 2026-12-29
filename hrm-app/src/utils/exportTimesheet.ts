import dayjs from 'dayjs';
import { getTimesheetForDate } from './timesheet';
import { mockEmployees } from '../data/mock';

// Hàm dùng chung để tạo dữ liệu dạng mảng 2 chiều
const buildSheetData = (empIds: string[], month: dayjs.Dayjs) => {
  const startOfMonth = month.startOf('month');
  const daysInMonth = month.daysInMonth();
  
  const rows: (string | number)[][] = [];
  
  // Chỉ có 1 dòng Header duy nhất ở đầu file
  rows.push(['Mã NV', 'Tên NV', 'Ngày', 'Thứ', 'Trạng thái', 'Công hưởng lương', 'Giờ vào', 'Giờ ra', 'Đi muộn (phút)', 'Về sớm (phút)', 'Làm thêm (phút)', 'Ghi chú']);

  // Lặp qua danh sách nhân viên được chọn và nối dữ liệu xuống dưới
  empIds.forEach(empId => {
    const emp = mockEmployees.find(e => e.id === empId);
    if (!emp) return;

    for (let i = 0; i < daysInMonth; i++) {
      const d = startOfMonth.add(i, 'day');
      const details = getTimesheetForDate(empId, d);
      
      // Bỏ qua ngày lễ, không xuất vào bảng
      if (details.status === 'holiday') continue;

      let note = '';
      if (details.leaves.length > 0) note = details.leaves[0].leaveType;
      else if (details.wfhs.length > 0) note = 'WFH';
      else if (details.trip.length > 0) note = 'Đi công tác';
      else if (details.status === 'absent') note = 'Vắng không phép';
      else if (details.status === 'warning') note = details.attendance && !details.attendance.checkOut ? 'Quên check-out' : 'Vi phạm giờ giấc';

      rows.push([
        empId,
        emp.name,
        d.format('DD/MM/YYYY'),
        d.format('dddd'),
        details.status === 'full' ? 'Đủ công' : details.status === 'warning' ? 'Cảnh báo' : 'Vắng',
        details.actualWork,
        details.attendance?.checkIn || '',
        details.attendance?.checkOut || '',
        details.lateMinutes,
        details.earlyMinutes,
        details.otMinutes,
        note
      ]);
    }
  });

  return rows;
};

export function exportTimesheetToExcel(empIds: string[], month: dayjs.Dayjs) {
  const rows = buildSheetData(empIds, month);
  
  // Áp dụng màu sắc HICAS cho header để file Excel trông đồng bộ với web
  const headerCells = rows[0].map(c => `<th style="background:#F1EFEA;border:1px solid #E6E2DA;color:#232226;font-weight:bold;padding:8px 10px;text-align:left;">${c}</th>`).join('');
  
  // Render toàn bộ dữ liệu thành các hàng, không phân cách
  const bodyRows = rows.slice(1).map(r => `<tr>${r.map(c => `<td style="border:1px solid #E6E2DA;padding:8px 10px;color:#232226;">${c}</td>`).join('')}</tr>`).join('');

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8" /><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>BangCong</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head><body><table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:13px;"><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></body></html>`;

  const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `BangCong_${month.format('MM_YYYY')}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}