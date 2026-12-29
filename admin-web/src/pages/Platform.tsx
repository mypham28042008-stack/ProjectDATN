import { type FormEvent, useEffect, useState } from 'react';
import { Building2, KeyRound, Plus, Power } from 'lucide-react';
import { api } from '../lib/api';

export default function Platform() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [newKey, setNewKey] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const load = () => {
    api.get('/platform/tenants')
      .then((r) => { setTenants(r.data || []); setError(''); })
      .catch((e) => setError(e.response?.data?.message || 'Không có quyền truy cập.'));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setNewKey('');
    try {
      const res = await api.post('/platform/tenants', { code: code.trim(), name: name.trim() });
      setNewKey(res.data.api_key || '');
      setInfo('API Key mới (hiển thị 1 lần)');
      setCode('');
      setName('');
      load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không tạo được tổ chức.');
    }
  };

  const toggleStatus = async (t: any) => {
    await api.patch(`/platform/tenants/${t.id}/status`, { is_active: !t.is_active });
    load();
  };

  const rotateKey = async (t: any) => {
    setNewKey('');
    const res = await api.post(`/platform/tenants/${t.id}/rotate-key`);
    setNewKey(res.data.api_key || '');
    setInfo(`API Key mới — ${t.name}`);
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Quản lý tổ chức (Tenants)</h1>
        {error && <span className="badge badge-block">{error}</span>}
      </div>

      {newKey && (
        <div className="alert-box alert-info" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <strong>{info}:</strong>
          <span className="mono" style={{ wordBreak: 'break-all' }}>{newKey}</span>
        </div>
      )}

      <div className="grid-side">
        <form className="card card-flush" onSubmit={handleCreate} style={{ alignSelf: 'start' }}>
          <div className="card-panel-head"><h3><Building2 size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />Thêm tổ chức</h3></div>
          <div style={{ padding: 12, display: 'grid', gap: 10 }}>
            <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 600 }}>
              Mã định danh
              <input className="input mono" placeholder="congty_c" value={code} onChange={(e) => setCode(e.target.value)} required />
            </label>
            <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 600 }}>
              Tên tổ chức
              <input className="input" placeholder="Công ty TNHH ABC" value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <button type="submit" className="btn btn-primary"><Plus size={13} /> Tạo & cấp API key</button>
          </div>
        </form>

        <div className="card card-flush">
          <div className="card-panel-head"><h3>Danh sách tổ chức ({tenants.length})</h3></div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Tên tổ chức</th>
                  <th className="num">Tài khoản</th>
                  <th className="num">Lượt đăng nhập</th>
                  <th>Trạng thái</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((t) => (
                  <tr key={t.id}>
                    <td className="mono">{t.code}</td>
                    <td style={{ fontWeight: 600 }}>{t.name}</td>
                    <td className="num">{t.user_count}</td>
                    <td className="num">{t.login_count}</td>
                    <td>
                      <span className={`badge ${t.is_active ? 'badge-allow' : 'badge-block'}`}>
                        {t.is_active ? 'Hoạt động' : 'Tạm khóa'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 5 }}>
                        <button type="button" className="btn" style={{ height: 24, padding: '0 8px', fontSize: 11 }} onClick={() => rotateKey(t)}>
                          <KeyRound size={11} /> Đổi key
                        </button>
                        <button type="button" className="btn btn-danger" style={{ height: 24, padding: '0 8px', fontSize: 11 }} onClick={() => toggleStatus(t)}>
                          <Power size={11} /> {t.is_active ? 'Khóa' : 'Mở'}
                        </button>
                      </div>
                    </td>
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
