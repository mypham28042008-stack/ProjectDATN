// Helper xuất danh sách đơn ra Excel (.xls dạng HTML Table)
import dayjs from 'dayjs';

export type ExportRow = {
  code: string;
  type: string;          // 'Nghỉ phép' | 'WFH' | 'Đi muộn'
  empId: string;
  empName: string;
  time: string;          // "dd/mm/yyyy" hoặc "dd/mm/yyyy → dd/mm/yyyy"
  amount: string;        // "2 ngày" hoặc "15 phút"
  reason: string;
  status: string;
  approver: string;
  createdAt: string;
  source: string;        // 'Nhân viên tạo' | 'HR tạo hộ'
  proxyNote?: string;
};

const COLUMNS: { key: keyof ExportRow; label: string }[] = [
  { key: 'code', label: 'Mã đơn' },
  { key: 'type', label: 'Loại đơn' },
  { key: 'empId', label: 'Mã NV' },
  { key: 'empName', label: 'Nhân viên' },
  { key: 'time', label: 'Thời gian' },
  { key: 'amount', label: 'Số lượng' },
  { key: 'reason', label: 'Lý do' },
  { key: 'status', label: 'Trạng thái' },
  { key: 'approver', label: 'Người duyệt' },
  { key: 'createdAt', label: 'Ngày tạo' },
  { key: 'source', label: 'Nguồn tạo' },
  { key: 'proxyNote', label: 'Ghi chú tạo hộ' },
];

function escapeHtml(value: string): string {
  return (value ?? '')
    .toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildFileName(prefix: string, ext: 'xls'): string {
  return `${prefix}_${dayjs().format('YYYYMMDD_HHmmss')}.${ext}`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Xuất Excel dạng HTML Table (.xls). Excel mở được file này như file Excel bình thường.
 * (Không cần cài thêm thư viện xlsx.)
 */
export function exportOrdersToExcel(rows: ExportRow[], filePrefix = 'lich_su_don') {
  // Sử dụng màu header giống theme HICAS (Nền xám ấm, viền nhạt)
  const headerCells = COLUMNS.map(c => `<th style="background:#F1EFEA;border:1px solid #E6E2DA;color:#232226;font-weight:bold;padding:8px 10px;text-align:left;">${escapeHtml(c.label)}</th>`).join('');
  const bodyRows = rows
    .map(r => {
      const cells = COLUMNS.map(c => `<td style="border:1px solid #E6E2DA;padding:8px 10px;color:#232226;">${escapeHtml(String(r[c.key] ?? ''))}</td>`).join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');

  const html =
    `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">` +
    `<head><meta charset="UTF-8" /><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>` +
    `<x:Name>LichSuDon</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>` +
    `</x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head>` +
    `<body><table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:13px;">` +
    `<thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></body></html>`;

  const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  downloadBlob(blob, buildFileName(filePrefix, 'xls'));
}