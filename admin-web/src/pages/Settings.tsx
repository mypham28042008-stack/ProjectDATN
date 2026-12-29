import { type FormEvent, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api } from '../lib/api';

const FIELD_LABELS: Record<string, string> = {
  low_risk_threshold: 'Ngưỡng rủi ro thấp (ALLOW <)',
  high_risk_threshold: 'Ngưỡng rủi ro cao (BLOCK ≥)',
  max_attempts_user: 'Sai tối đa / tài khoản',
  max_attempts_ip: 'Sai tối đa / IP',
  otp_ttl_minutes: 'Hiệu lực OTP (phút)',
  otp_max_attempts: 'Sai OTP tối đa',
  otp_max_resends: 'Gửi lại OTP tối đa',
  concurrent_window_minutes: 'Cửa sổ phiên song song (phút)',
};

const BUSINESS_ROLES = ['EMPLOYEE', 'HR', 'PM', 'LEADER', 'BGD'];

export default function Settings() {
  const [config, setConfig] = useState<Record<string, number>>({});
  const [audits, setAudits] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    api.get('/admin/config').then((r) => {
      setConfig(r.data.config || {});
      setAudits(r.data.audit_logs || []);
    }).catch(() => {});
    api.get('/admin/users').then((r) => setUsers(r.data || [])).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await api.put('/admin/config', config);
      setMessage('Đã lưu cấu hình.');
      load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Lưu cấu hình thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (userId: string, role: string) => {
    setError('');
    setMessage('');
    try {
      await api.patch(`/admin/users/${userId}/role`, { role });
      setMessage('Đã cập nhật vai trò.');
      load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không đổi được vai trò.');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Cấu hình & Phân quyền</h1>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {message && <span className="badge badge-allow">{message}</span>}
          {error && <span className="badge badge-block">{error}</span>}
        </div>
      </div>

      <div className="grid-2col">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
          <form className="card card-flush" onSubmit={handleSave} style={{ flexShrink: 0 }}>
            <div className="card-panel-head">
              <h3>Chính sách bảo mật thích ứng</h3>
              <button type="submit" className="btn btn-primary" disabled={saving} style={{ height: 24, padding: '0 10px' }}>
                <Save size={12} /> {saving ? 'Đang lưu...' : 'Lưu'}
              </button>
            </div>
            <div style={{ padding: 12, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              {Object.entries(FIELD_LABELS).map(([key, label]) => (
                <label key={key} style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 600 }}>
                  {label}
                  <input
                    className="input"
                    type="number"
                    min={1}
                    value={config[key] ?? ''}
                    onChange={(e) => setConfig((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                  />
                </label>
              ))}
            </div>
          </form>

          <div className="card card-flush" style={{ flex: 1 }}>
            <div className="card-panel-head"><h3>Phân quyền tài khoản ({users.length})</h3></div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th>Vai trò</th>
                    <th style={{ textAlign: 'right' }}>Cập nhật</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const locked = u.role === 'SUPER_ADMIN' || u.role === 'TENANT_ADMIN';
                    return (
                      <tr key={u.id}>
                        <td style={{ fontWeight: 600 }}>{u.username}</td>
                        <td><span className={`badge ${locked ? 'badge-block' : 'badge-navy'}`}>{u.role}</span></td>
                        <td style={{ textAlign: 'right' }}>
                          {locked ? (
                            <span className="field-hint">Hệ thống</span>
                          ) : (
                            <select
                              className="input"
                              style={{ width: 130, height: 26, display: 'inline-block' }}
                              value={u.role}
                              onChange={(e) => handleRoleChange(u.id, e.target.value)}
                            >
                              {BUSINESS_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                            </select>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="card card-flush">
          <div className="card-panel-head"><h3>Nhật ký thay đổi ({audits.length})</h3></div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Người sửa</th>
                  <th>Mục</th>
                  <th>Cũ → Mới</th>
                </tr>
              </thead>
              <tbody>
                {audits.length === 0 ? (
                  <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--surf-text-muted)', padding: 24 }}>Chưa có thay đổi.</td></tr>
                ) : audits.map((a, idx) => (
                  <tr key={idx}>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(a.created_at).toLocaleString('vi-VN')}</td>
                    <td style={{ fontWeight: 600 }}>{a.actor_username}</td>
                    <td className="mono">{a.setting_key}</td>
                    <td className="mono">{a.old_value} → {a.new_value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
