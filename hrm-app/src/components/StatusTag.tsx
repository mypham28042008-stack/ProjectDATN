import { statusColor } from '../data/mock';

export default function StatusTag({ status }: { status: string }) {
  const c = statusColor[status] || { bg: '#F5F5F5', color: '#687384' };
  return (
    <span className="status-tag" style={{ background: c.bg, color: c.color }}>
      {status}
    </span>
  );
}