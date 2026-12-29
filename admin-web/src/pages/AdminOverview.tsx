import { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import { ShieldCheck, ShieldAlert, KeyRound, Activity, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend, Filler);

const CHART_OPTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { position: 'bottom' as const, labels: { boxWidth: 10, font: { size: 11 } } } },
};

export default function AdminOverview() {
  const { t } = useTranslation();
  const [range, setRange] = useState('week');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [country, setCountry] = useState('all');
  const [countries, setCountries] = useState<string[]>([]);
  const [stats, setStats] = useState({ total: 0, allow: 0, otp: 0, blocked: 0, failed: 0, threatRate: 0 });
  const [charts, setCharts] = useState<any>({ doughnut: { labels: [], data: [0, 0, 0] }, countries: { labels: [], allow: [], block: [] } });
  const [series, setSeries] = useState<any>({ labels: [], total: [], otp: [], block: [] });

  useEffect(() => {
    api.get('/admin/countries').then((r) => setCountries(r.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (range === 'custom' && (!startDate || !endDate)) return;
    const params = new URLSearchParams({ range, country });
    if (range === 'custom') {
      params.set('startDate', startDate);
      params.set('endDate', endDate);
    }
    const qs = `?${params.toString()}`;
    api.get(`/admin/stats${qs}`).then((r) => setStats(r.data)).catch(() => {});
    api.get(`/admin/charts${qs}`).then((r) => setCharts(r.data)).catch(() => {});
    api.get(`/admin/timeseries${qs}`).then((r) => setSeries(r.data)).catch(() => {});
  }, [range, startDate, endDate, country]);

  const cards = [
    { label: t('admin.overview.stats.total'), value: stats.total, icon: <Activity size={17} />, tone: 'navy' },
    { label: t('admin.overview.stats.allow'), value: stats.allow, icon: <ShieldCheck size={17} />, tone: 'success' },
    { label: t('admin.overview.stats.otp'), value: stats.otp, icon: <KeyRound size={17} />, tone: 'warning' },
    { label: t('admin.overview.stats.block'), value: stats.blocked, icon: <ShieldAlert size={17} />, tone: 'danger' },
    { label: t('admin.overview.stats.failed'), value: stats.failed, icon: <AlertCircle size={17} />, tone: 'muted' },
  ];

  return (
    <div className="page-container">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h1 className="page-title">{t('admin.overview.title')}</h1>
          <span className="badge badge-navy">Cảnh báo: {stats.threatRate ?? 0}%</span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="input" style={{ width: 130 }} value={range} onChange={(e) => setRange(e.target.value)}>
            <option value="today">{t('admin.filters.today')}</option>
            <option value="week">{t('admin.filters.week')}</option>
            <option value="month">{t('admin.filters.month')}</option>
            <option value="quarter">{t('admin.filters.quarter')}</option>
            <option value="year">{t('admin.filters.year')}</option>
            <option value="custom">{t('admin.filters.custom')}</option>
          </select>
          {range === 'custom' && (
            <>
              <input className="input" type="date" style={{ width: 135 }} value={startDate} onChange={(e) => setStartDate(e.target.value)} aria-label={t('admin.filters.from_date')} />
              <input className="input" type="date" style={{ width: 135 }} value={endDate} onChange={(e) => setEndDate(e.target.value)} aria-label={t('admin.filters.to_date')} />
            </>
          )}
          <select className="input" style={{ width: 145 }} value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="all">{t('admin.filters.all_countries')}</option>
            {countries.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <div className="kpi-grid kpi-5">
        {cards.map((c) => (
          <div className="kpi-card" key={c.label}>
            <div className={`kpi-icon ${c.tone}`}>{c.icon}</div>
            <div>
              <div className="kpi-label">{c.label}</div>
              <div className="kpi-value">{c.value}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid-2x2">
        <div className="card card-flush">
          <div className="card-panel-head"><h3>{t('admin.overview.charts.traffic')}</h3></div>
          <div className="card-body">
            <div className="chart-fill">
              <Line
                data={{
                  labels: series.labels,
                  datasets: [{
                    label: t('admin.overview.stats.total'),
                    data: series.total,
                    borderColor: '#1F2A44',
                    backgroundColor: 'rgba(31,42,68,0.1)',
                    fill: true,
                    tension: 0.25,
                  }],
                }}
                options={{ ...CHART_OPTS, plugins: { legend: { display: false } } }}
              />
            </div>
          </div>
        </div>

        <div className="card card-flush">
          <div className="card-panel-head"><h3>{t('admin.overview.charts.decision')}</h3></div>
          <div className="card-body">
            <div className="chart-fill">
              <Doughnut
                data={{
                  labels: [t('admin.overview.charts.allow'), t('admin.overview.charts.otp'), t('admin.overview.charts.block')],
                  datasets: [{
                    data: charts.doughnut.data,
                    backgroundColor: ['#27804A', '#C25E00', '#B3382C'],
                    borderWidth: 0,
                  }],
                }}
                options={CHART_OPTS}
              />
            </div>
          </div>
        </div>

        <div className="card card-flush">
          <div className="card-panel-head"><h3>{t('admin.overview.charts.trend')}</h3></div>
          <div className="card-body">
            <div className="chart-fill">
              <Line
                data={{
                  labels: series.labels,
                  datasets: [
                    { label: t('admin.overview.charts.otp'), data: series.otp, borderColor: '#C25E00', tension: 0.25 },
                    { label: t('admin.overview.charts.block'), data: series.block, borderColor: '#B3382C', tension: 0.25 },
                  ],
                }}
                options={CHART_OPTS}
              />
            </div>
          </div>
        </div>

        <div className="card card-flush">
          <div className="card-panel-head"><h3>{t('admin.overview.charts.countries')}</h3></div>
          <div className="card-body">
            <div className="chart-fill">
              <Bar
                data={{
                  labels: charts.countries.labels,
                  datasets: [
                    { label: t('admin.overview.charts.valid_login'), data: charts.countries.allow, backgroundColor: '#27804A' },
                    { label: t('admin.overview.charts.attack'), data: charts.countries.block, backgroundColor: '#B3382C' },
                  ],
                }}
                options={CHART_OPTS}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
