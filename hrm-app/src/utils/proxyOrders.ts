// Helper đọc/ghi đơn proxy (HR/Admin tạo hộ) từ localStorage

export function getProxyOrders(type: 'leave' | 'wfh' | 'late'): any[] {
  const key = `hawee_proxy_${type}_orders`;
  return JSON.parse(localStorage.getItem(key) || '[]');
}

export function getProxyOrderLogs(): any[] {
  return JSON.parse(localStorage.getItem('hawee_proxy_order_logs') || '[]');
}