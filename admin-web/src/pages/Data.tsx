import { useEffect, useState } from 'react';
import { Lock, RefreshCw, CheckCircle2, AlertTriangle, Database, Activity } from 'lucide-react';
import { Bar, Doughnut } from 'react-chartjs-2';
import { api } from '../lib/api';

const CHART_OPTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false } },
};

export default function Data() {
  const [tab, setTab] = useState<'crypto' | 'runtime' | 'dataset'>('crypto');
  const [cryptoData, setCryptoData] = useState<{ algorithm: string; rows: any[] }>({ algorithm: '', rows: [] });
  const [dataStats, setDataStats] = useState<any>({ total: 0, labels: { allow: 0, otp: 0, block: 0, failed: 0 }, hourlyData: [], features: [] });
  const [datasetStats, setDatasetStats] = useState<any>(null);
  const [histogram, setHistogram] = useState<Record<string, { bins: string[]; counts: number[] }>>({});
  const [selectedFeature, setSelectedFeature] = useState('');
  const [sample, setSample] = useState<any[]>([]);
  const [datasetError, setDatasetError] = useState('');

  const loadAll = async () => {
    const results = await Promise.allSettled([
      api.get('/admin/encryption-samples'),
      api.get('/admin/data-stats'),
      api.get('/admin/dataset-stats'),
      api.get('/admin/dataset-histogram'),
      api.get('/admin/dataset-sample'),
    ]);
    if (results[0].status === 'fulfilled') setCryptoData(results[0].value.data);
    if (results[1].status === 'fulfilled') setDataStats(results[1].value.data);
    if (results[2].status === 'fulfilled') {
      setDatasetStats(results[2].value.data);
      setDatasetError('');
    } else {
      const err: any = results[2].reason;
      setDatasetError(err?.response?.data?.message || 'Chưa kết nối được dịch vụ ML.');
    }
    if (results[3].status === 'fulfilled') {
      const hist = results[3].value.data || {};
      setHistogram(hist);
      const keys = Object.keys(hist);
      if (keys.length > 0 && !selectedFeature) setSelectedFeature(keys[0]);
    }
    if (results[4].status === 'fulfilled') {
      setSample(Array.isArray(results[4].value.data) ? results[4].value.data : []);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const histKeys = Object.keys(histogram);
  const activeHist = selectedFeature ? histogram[selectedFeature] : histKeys.length > 0 ? histogram[histKeys[0]] : null;
  const sampleCols = sample.length > 0 ? Object.keys(sample[0]) : [];

  return (
    <div className="page-container">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h1 className="page-title">Dữ liệu & Mã hóa</h1>
          <div style={{ display: 'flex', gap: 4 }}>
            <button className={`btn ${tab === 'crypto' ? 'btn-primary' : ''}`} onClick={() => setTab('crypto')}>
              <Lock size={13} /> Kiểm tra mã hóa
            </button>
            <button className={`btn ${tab === 'runtime' ? 'btn-primary' : ''}`} onClick={() => setTab('runtime')}>
              <Activity size={13} /> Thống kê & Đặc trưng
            </button>
            <button className={`btn ${tab === 'dataset' ? 'btn-primary' : ''}`} onClick={() => setTab('dataset')}>
              <Database size={13} /> Dataset RBA
            </button>
          </div>
        </div>
        <button className="btn" onClick={loadAll}><RefreshCw size={13} /> Làm mới</button>
      </div>

      {tab === 'crypto' && (
        <div className="card card-flush" style={{ flex: 1 }}>
          <div className="card-panel-head">
            <h3>Đối chiếu dữ liệu mã hóa PostgreSQL ({cryptoData.rows.length})</h3>
            <span className="mono" style={{ color: 'var(--surf-text-muted)', fontSize: 11 }}>
              {cryptoData.algorithm || 'AES-256-GCM + RSA-OAEP + HMAC-SHA256'}
            </span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tài khoản</th>
                  <th>IP giải mã</th>
                  <th>ip_ciphertext</th>
                  <th>ip_encrypted_data_key</th>
                  <th>ip_iv</th>
                  <th>HMAC Blind Index</th>
                  <th>Toàn vẹn</th>
                </tr>
              </thead>
              <tbody>
                {cryptoData.rows.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--surf-text-muted)', padding: 24 }}>Chưa có bản ghi.</td></tr>
                ) : cryptoData.rows.map((row) => (
                  <tr key={row.id}>
                    <td style={{ fontWeight: 600 }}>{row.username}</td>
                    <td className="mono">{row.decrypted_ip || '—'}</td>
                    <td className="mono">{row.stored.ip_ciphertext}</td>
                    <td className="mono">{row.stored.ip_encrypted_data_key}</td>
                    <td className="mono">{row.stored.ip_iv}</td>
                    <td className="mono">{String(row.stored.ip_blind_index || '').slice(0, 18)}...</td>
                    <td>
                      {row.integrity_valid ? (
                        <span className="badge badge-allow"><CheckCircle2 size={11} /> Hợp lệ</span>
                      ) : (
                        <span className="badge badge-otp"><AlertTriangle size={11} /> Lệch</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'runtime' && (
        <>
          <div className="kpi-grid kpi-4">
            <div className="kpi-card"><div className="kpi-icon navy"><Database size={17} /></div><div><div className="kpi-label">Tổng log</div><div className="kpi-value">{dataStats.total}</div></div></div>
            <div className="kpi-card"><div className="kpi-icon success"><CheckCircle2 size={17} /></div><div><div className="kpi-label">Allow</div><div className="kpi-value">{dataStats.labels?.allow ?? 0}</div></div></div>
            <div className="kpi-card"><div className="kpi-icon warning"><AlertTriangle size={17} /></div><div><div className="kpi-label">Require OTP</div><div className="kpi-value">{dataStats.labels?.otp ?? 0}</div></div></div>
            <div className="kpi-card"><div className="kpi-icon danger"><Lock size={17} /></div><div><div className="kpi-label">Block / Failed</div><div className="kpi-value">{(dataStats.labels?.block ?? 0) + (dataStats.labels?.failed ?? 0)}</div></div></div>
          </div>

          <div className="grid-2col">
            <div className="card card-flush">
              <div className="card-panel-head"><h3>Phân bố theo giờ (0h–23h)</h3></div>
              <div className="card-body">
                <div className="chart-fill">
                  <Bar
                    data={{
                      labels: Array.from({ length: 24 }, (_, h) => `${h}h`),
                      datasets: [{ label: 'Lượt', data: dataStats.hourlyData || [], backgroundColor: '#1F2A44' }],
                    }}
                    options={CHART_OPTS}
                  />
                </div>
              </div>
            </div>

            <div className="card card-flush">
              <div className="card-panel-head"><h3>Top đặc trưng mô hình</h3></div>
              <div className="card-body">
                {(dataStats.features || []).length === 0 ? (
                  <div style={{ margin: 'auto', color: 'var(--surf-text-muted)' }}>Chưa có dữ liệu đặc trưng.</div>
                ) : (
                  <div className="chart-fill">
                    <Bar
                      data={{
                        labels: dataStats.features.map((f: any) => f.display),
                        datasets: [{ label: 'Importance', data: dataStats.features.map((f: any) => f.importance), backgroundColor: '#4A628A' }],
                      }}
                      options={{ ...CHART_OPTS, indexAxis: 'y' as const }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {tab === 'dataset' && (
        datasetError ? (
          <div className="alert-box alert-info">{datasetError}</div>
        ) : datasetStats ? (
          <>
            <div className="kpi-grid kpi-4">
              <div className="kpi-card"><div className="kpi-icon navy"><Database size={17} /></div><div><div className="kpi-label">Tổng mẫu</div><div className="kpi-value">{Number(datasetStats.total || 0).toLocaleString()}</div></div></div>
              <div className="kpi-card"><div className="kpi-icon success"><CheckCircle2 size={17} /></div><div><div className="kpi-label">Bình thường</div><div className="kpi-value">{Number(datasetStats.normal || 0).toLocaleString()}</div></div></div>
              <div className="kpi-card"><div className="kpi-icon danger"><AlertTriangle size={17} /></div><div><div className="kpi-label">Tấn công</div><div className="kpi-value">{Number(datasetStats.attack || 0).toLocaleString()}</div></div></div>
              <div className="kpi-card"><div className="kpi-icon warning"><Activity size={17} /></div><div><div className="kpi-label">Giá trị thiếu</div><div className="kpi-value">{Number(datasetStats.missing_values || 0).toLocaleString()}</div></div></div>
            </div>

            <div className="grid-2col" style={{ flex: '0 0 46%' }}>
              <div className="card card-flush">
                <div className="card-panel-head"><h3>Tỷ lệ nhãn</h3></div>
                <div className="card-body">
                  <div className="chart-fill">
                    <Doughnut
                      data={{
                        labels: ['Bình thường', 'Tấn công'],
                        datasets: [{ data: [datasetStats.normal || 0, datasetStats.attack || 0], backgroundColor: ['#27804A', '#B3382C'], borderWidth: 0 }],
                      }}
                      options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' as const } } }}
                    />
                  </div>
                </div>
              </div>

              <div className="card card-flush">
                <div className="card-panel-head">
                  <h3>Histogram</h3>
                  {histKeys.length > 0 && (
                    <select className="input" style={{ width: 170, height: 24, fontSize: 11.5 }} value={selectedFeature || histKeys[0]} onChange={(e) => setSelectedFeature(e.target.value)}>
                      {histKeys.map((k) => <option key={k} value={k}>{k}</option>)}
                    </select>
                  )}
                </div>
                <div className="card-body">
                  {activeHist ? (
                    <div className="chart-fill">
                      <Bar
                        data={{
                          labels: activeHist.bins,
                          datasets: [{ label: selectedFeature || histKeys[0], data: activeHist.counts, backgroundColor: '#1F2A44' }],
                        }}
                        options={CHART_OPTS}
                      />
                    </div>
                  ) : (
                    <div style={{ margin: 'auto', color: 'var(--surf-text-muted)' }}>Chưa có dữ liệu.</div>
                  )}
                </div>
              </div>
            </div>

            <div className="card card-flush" style={{ flex: 1 }}>
              <div className="card-panel-head"><h3>Mẫu dữ liệu ({sample.length} dòng)</h3></div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>{sampleCols.map((col) => <th key={col}>{col}</th>)}</tr>
                  </thead>
                  <tbody>
                    {sample.length === 0 ? (
                      <tr><td colSpan={Math.max(1, sampleCols.length)} style={{ textAlign: 'center', color: 'var(--surf-text-muted)', padding: 18 }}>Chưa có dữ liệu.</td></tr>
                    ) : sample.map((row, idx) => (
                      <tr key={idx}>{sampleCols.map((col) => <td key={col} className="mono">{row[col] || '—'}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <div className="card" style={{ color: 'var(--surf-text-muted)' }}>Đang tải...</div>
        )
      )}
    </div>
  );
}
