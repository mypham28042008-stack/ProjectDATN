import { useEffect, useMemo, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { RefreshCw, Database, Layers, Award, Clock } from 'lucide-react';
import { api } from '../lib/api';

interface TrainingRow {
  id: number | string;
  run_id: string | null;
  model_name: string;
  dataset_name: string | null;
  num_samples: number | null;
  threshold: number | string | null;
  precision_score: number | string | null;
  recall_score: number | string | null;
  f1_score: number | string | null;
  accuracy: number | string | null;
  pr_auc: number | string | null;
  roc_auc?: number | string | null;
  fn_rate?: number | string | null;
  fp_rate?: number | string | null;
  is_selected?: boolean;
  train_time_seconds: number | string | null;
  created_at: string;
}

const fmt = (v: number | string | null | undefined, digits = 4) => {
  if (v === null || v === undefined || v === '') return '—';
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(digits) : '—';
};

const fmtPct = (v: number | string | null | undefined) => {
  if (v === null || v === undefined || v === '') return '—';
  const n = Number(v);
  return Number.isFinite(n) ? `${(n * 100).toFixed(2)}%` : '—';
};

export default function Training() {
  const [history, setHistory] = useState<TrainingRow[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>('ALL_LATEST');
  const [view, setView] = useState<'compare' | 'history'>('compare');

  const loadHistory = () => {
    api.get('/admin/training-history').then((r) => setHistory(Array.isArray(r.data) ? r.data : [])).catch(() => {});
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const runIds = useMemo(() => {
    const seen: string[] = [];
    for (const row of history) {
      if (row.run_id && !seen.includes(row.run_id)) seen.push(row.run_id);
    }
    return seen;
  }, [history]);

  const activeRows = useMemo(() => {
    if (selectedRunId !== 'ALL_LATEST' && runIds.includes(selectedRunId)) {
      return history.filter((r) => r.run_id === selectedRunId);
    }
    if (runIds.length > 0) {
      return history.filter((r) => r.run_id === runIds[0]);
    }
    const map = new Map<string, TrainingRow>();
    for (const row of history) {
      if (!map.has(row.model_name)) map.set(row.model_name, row);
    }
    return Array.from(map.values());
  }, [history, runIds, selectedRunId]);

  const bestValues = useMemo(() => {
    const maxOf = (key: keyof TrainingRow) => {
      const vals = activeRows.map((r) => Number(r[key])).filter((n) => Number.isFinite(n));
      return vals.length ? Math.max(...vals) : null;
    };
    const minOf = (key: keyof TrainingRow) => {
      const vals = activeRows.map((r) => Number(r[key])).filter((n) => Number.isFinite(n));
      return vals.length ? Math.min(...vals) : null;
    };
    return {
      precision: maxOf('precision_score'),
      recall: maxOf('recall_score'),
      f1: maxOf('f1_score'),
      pr_auc: maxOf('pr_auc'),
      roc_auc: maxOf('roc_auc'),
      accuracy: maxOf('accuracy'),
      fn_rate: minOf('fn_rate'),
      fp_rate: minOf('fp_rate'),
      time: minOf('train_time_seconds'),
    };
  }, [activeRows]);

  const activeMeta = activeRows[0] || null;
  const deployedRow = activeRows.find((r) => r.is_selected) || null;

  const isBest = (val: number | string | null | undefined, target: number | null) => {
    if (target === null || val === null || val === undefined || val === '') return false;
    const n = Number(val);
    return Number.isFinite(n) && Math.abs(n - target) < 1e-6;
  };

  const bestCell = (match: boolean) =>
    match ? { fontWeight: 700, color: 'var(--surf-success)' } : undefined;

  return (
    <div className="page-container">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h1 className="page-title">Đánh giá mô hình ML</h1>
          <div style={{ display: 'flex', gap: 4 }}>
            <button className={`btn ${view === 'compare' ? 'btn-primary' : ''}`} onClick={() => setView('compare')}>
              So sánh
            </button>
            <button className={`btn ${view === 'history' ? 'btn-primary' : ''}`} onClick={() => setView('history')}>
              Lịch sử ({history.length})
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          {runIds.length > 0 && (
            <select className="input" style={{ width: 175 }} value={selectedRunId} onChange={(e) => setSelectedRunId(e.target.value)}>
              <option value="ALL_LATEST">Mới nhất ({runIds[0]})</option>
              {runIds.map((id) => <option key={id} value={id}>Run: {id}</option>)}
            </select>
          )}
          <button className="btn" onClick={loadHistory}><RefreshCw size={13} /> Làm mới</button>
        </div>
      </div>

      <div className="kpi-grid kpi-4">
        <div className="kpi-card">
          <div className="kpi-icon navy"><Database size={17} /></div>
          <div><div className="kpi-label">Tập dữ liệu</div><div className="kpi-value" style={{ fontSize: '0.95rem' }}>{activeMeta?.dataset_name || '—'}</div></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon navy"><Layers size={17} /></div>
          <div><div className="kpi-label">Số mẫu</div><div className="kpi-value">{activeMeta?.num_samples ? Number(activeMeta.num_samples).toLocaleString() : '—'}</div></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon success"><Award size={17} /></div>
          <div><div className="kpi-label">Mô hình áp dụng</div><div className="kpi-value" style={{ fontSize: '0.98rem' }}>{deployedRow?.model_name || '—'}</div></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon muted"><Clock size={17} /></div>
          <div><div className="kpi-label">Phương pháp đối chứng</div><div className="kpi-value">{activeRows.length}</div></div>
        </div>
      </div>

      {view === 'compare' ? (
        <>
          <div className="card card-flush" style={{ flex: '0 0 46%' }}>
            <div className="card-panel-head">
              <h3>Biểu đồ so sánh đa chỉ số</h3>
              <span className="field-hint">Split 70 / 15 / 15 · Theo thời gian</span>
            </div>
            <div className="card-body">
              {activeRows.length === 0 ? (
                <div style={{ margin: 'auto', color: 'var(--surf-text-muted)' }}>Chưa có dữ liệu huấn luyện.</div>
              ) : (
                <div className="chart-fill">
                  <Bar
                    data={{
                      labels: activeRows.map((m) => m.model_name),
                      datasets: [
                        { label: 'Precision', data: activeRows.map((m) => Number(m.precision_score || 0)), backgroundColor: '#1F2A44' },
                        { label: 'Recall', data: activeRows.map((m) => Number(m.recall_score || 0)), backgroundColor: '#4A628A' },
                        { label: 'F1-Score', data: activeRows.map((m) => Number(m.f1_score || 0)), backgroundColor: '#27804A' },
                        { label: 'PR-AUC', data: activeRows.map((m) => Number(m.pr_auc || 0)), backgroundColor: '#C25E00' },
                      ],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      scales: { y: { min: 0, max: 1 } },
                      plugins: { legend: { position: 'bottom' as const, labels: { boxWidth: 10, font: { size: 11 } } } },
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="card card-flush" style={{ flex: 1 }}>
            <div className="card-panel-head">
              <h3>Bảng đối chiếu chỉ số ({activeRows.length})</h3>
              <span className="badge badge-allow">Tối ưu theo cột</span>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mô hình</th>
                    <th className="num">Ngưỡng</th>
                    <th className="num">Precision</th>
                    <th className="num">Recall</th>
                    <th className="num">F1-Score</th>
                    <th className="num">PR-AUC</th>
                    <th className="num">ROC-AUC</th>
                    <th className="num">Accuracy</th>
                    <th className="num">FN Rate</th>
                    <th className="num">FP Rate</th>
                    <th className="num">Time (s)</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {activeRows.length === 0 ? (
                    <tr><td colSpan={12} style={{ textAlign: 'center', color: 'var(--surf-text-muted)', padding: 24 }}>Chưa có dữ liệu.</td></tr>
                  ) : activeRows.map((row) => (
                    <tr key={row.id}>
                      <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{row.model_name}</td>
                      <td className="num">{fmt(row.threshold)}</td>
                      <td className="num" style={bestCell(isBest(row.precision_score, bestValues.precision))}>{fmt(row.precision_score)}</td>
                      <td className="num" style={bestCell(isBest(row.recall_score, bestValues.recall))}>{fmt(row.recall_score)}</td>
                      <td className="num" style={bestCell(isBest(row.f1_score, bestValues.f1))}>{fmt(row.f1_score)}</td>
                      <td className="num" style={bestCell(isBest(row.pr_auc, bestValues.pr_auc))}>{fmt(row.pr_auc)}</td>
                      <td className="num" style={bestCell(isBest(row.roc_auc, bestValues.roc_auc))}>{fmt(row.roc_auc)}</td>
                      <td className="num" style={bestCell(isBest(row.accuracy, bestValues.accuracy))}>{fmt(row.accuracy)}</td>
                      <td className="num" style={bestCell(isBest(row.fn_rate, bestValues.fn_rate))}>{fmtPct(row.fn_rate)}</td>
                      <td className="num" style={bestCell(isBest(row.fp_rate, bestValues.fp_rate))}>{fmtPct(row.fp_rate)}</td>
                      <td className="num" style={bestCell(isBest(row.train_time_seconds, bestValues.time))}>{fmt(row.train_time_seconds, 2)}</td>
                      <td>
                        {row.is_selected ? (
                          <span className="badge badge-allow">Áp dụng</span>
                        ) : row.model_name.includes('Baseline') ? (
                          <span className="badge badge-failed">Baseline</span>
                        ) : (
                          <span className="badge badge-navy">Đối chứng</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="card card-flush" style={{ flex: 1 }}>
          <div className="card-panel-head"><h3>Lịch sử chạy ({history.length})</h3></div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Run ID</th>
                  <th>Mô hình</th>
                  <th>Dataset</th>
                  <th className="num">F1-Score</th>
                  <th className="num">PR-AUC</th>
                  <th className="num">ROC-AUC</th>
                  <th className="num">Time (s)</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr key={`hist-${row.id}`}>
                    <td>{new Date(row.created_at).toLocaleString('vi-VN')}</td>
                    <td className="mono">{row.run_id || '—'}</td>
                    <td style={{ fontWeight: 600 }}>{row.model_name}</td>
                    <td>{row.dataset_name || '—'}</td>
                    <td className="num">{fmt(row.f1_score)}</td>
                    <td className="num">{fmt(row.pr_auc)}</td>
                    <td className="num">{fmt(row.roc_auc)}</td>
                    <td className="num">{fmt(row.train_time_seconds, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
