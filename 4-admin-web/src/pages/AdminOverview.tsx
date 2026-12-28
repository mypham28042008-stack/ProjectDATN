import { useState, useEffect } from 'react';
import axios from 'axios';
import { ShieldCheck, Activity, AlertTriangle, Cpu } from 'lucide-react';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, Title, Tooltip, Legend, ArcElement, Filler,
} from 'chart.js';
import zoomPlugin from 'chartjs-plugin-zoom';
import { useTranslation } from 'react-i18next';
import TimeAndCountryFilter from '../components/TimeAndCountryFilter';
import './AdminOverview.css';

const API_URL = import.meta.env.VITE_API_URL;
const API_KEY = import.meta.env.VITE_API_KEY;

ChartJS.register(
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, Title, Tooltip, Legend, ArcElement, Filler, zoomPlugin
);

const crosshairPlugin = { /* giữ nguyên */ };
const doughnutHoverPlugin = { /* giữ nguyên */ };
const generateLabels = (range: string, startDate: string, endDate: string) => {
  const labels: string[] = [];
  const today = new Date();

  if (range === 'today') {
    for (let i = 0; i < 24; i++) labels.push(`${String(i).padStart(2, '0')}:00`);
  } else if (range === 'week') {
    const day = today.getDay();
    const diff = today.getDate() - day + (day === 0 ? -6 : 1);
    const current = new Date(today.setDate(diff));
    for (let i = 0; i < 7; i++) {
      labels.push(`${String(current.getDate()).padStart(2, '0')}/${String(current.getMonth() + 1).padStart(2, '0')}`);
      current.setDate(current.getDate() + 1);
    }
  } else if (range === 'month') {
    const year = today.getFullYear(); const month = today.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let i = 1; i <= daysInMonth; i++) labels.push(`${String(i).padStart(2, '0')}/${String(month + 1).padStart(2, '0')}`);
  } else if (range === 'quarter') {
    for (let i = 1; i <= 4; i++) labels.push(`Q${i}`);
  } else if (range === 'year') {
    for (let i = 1; i <= 12; i++) labels.push(`${i}`);
  } else if (range === 'custom' && startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffDays = (end.getTime() - start.getTime()) / (1000 * 3600 * 24);
    if (diffDays > 60) {
      while (start <= end) {
        labels.push(`${start.getMonth() + 1}/${start.getFullYear()}`);
        start.setMonth(start.getMonth() + 1);
      }
    } else {
      while (start <= end) {
        labels.push(`${String(start.getDate()).padStart(2, '0')}/${String(start.getMonth() + 1).padStart(2, '0')}`);
        start.setDate(start.getDate() + 1);
      }
    }
  }
  return labels;
};
const mapDataToLabels = (labels: string[], apiData: any, key: string) => {
  const map = new Map();
  if (apiData && Array.isArray(apiData.labels) && Array.isArray(apiData[key])) {
    apiData.labels.forEach((l: string, i: number) => map.set(l, apiData[key][i]));
  }
  return labels.map(l => map.get(l) || 0);
};

export default function AdminOverview() {
  const { t } = useTranslation();
  
  const [queryStats, setQueryStats] = useState({ range: 'today', start: '', end: '', country: 'all' });
  const [query1, setQuery1] = useState({ range: 'today', start: '', end: '', country: 'all' });
  const [query2, setQuery2] = useState({ range: 'today', start: '', end: '', country: 'all' });
  const [query3, setQuery3] = useState({ range: 'month', start: '', end: '', country: 'all' });
  const [query4, setQuery4] = useState({ range: 'month', start: '', end: '', country: 'all' });

  const [stats, setStats] = useState({ total: 0, allow: 0, otp: 0, blocked: 0, failed: 0, threatRate: 0 });
  const [chartData, setChartData] = useState({ 
    doughnut: { labels: ['Cho qua (Allow)', 'Yêu cầu OTP', 'Chặn (Block)'], data: [0, 0, 0] }, 
    countries: { labels: [], allow: [], block: [] } 
  });
  const [lineData1, setLineData1] = useState({ labels: [] as string[], total: [] as number[] });
  const [lineData3, setLineData3] = useState({ labels: [] as string[], block: [] as number[], otp: [] as number[] });

  const fetchData = async (url: string, setData: any) => {
    try { 
      const res = await axios.get(url, { headers: { 'x-api-key': API_KEY } }); 
      setData(res.data); 
    } catch (error) { console.error(error); }
  };

  useEffect(() => { fetchData(`${API_URL}/admin/stats?range=${queryStats.range}&startDate=${queryStats.start}&endDate=${queryStats.end}&country=${queryStats.country}`, setStats); }, [queryStats]);
  useEffect(() => { fetchData(`${API_URL}/admin/charts?range=${query2.range}&startDate=${query2.start}&endDate=${query2.end}&country=${query2.country}`, (d: any) => setChartData(p => ({ ...p, doughnut: d.doughnut }))); }, [query2]);
  useEffect(() => { fetchData(`${API_URL}/admin/charts?range=${query4.range}&startDate=${query4.start}&endDate=${query4.end}&country=${query4.country}`, (d: any) => setChartData(p => ({ ...p, countries: d.countries }))); }, [query4]);
  useEffect(() => { fetchData(`${API_URL}/admin/timeseries?range=${query1.range}&startDate=${query1.start}&endDate=${query1.end}&country=${query1.country}`, (d: any) => { const labels = generateLabels(query1.range, query1.start, query1.end); const total = mapDataToLabels(labels, d, 'total'); setLineData1({ labels, total }); }); }, [query1]);
  useEffect(() => { fetchData(`${API_URL}/admin/timeseries?range=${query3.range}&startDate=${query3.start}&endDate=${query3.end}&country=${query3.country}`, (d: any) => { const labels = generateLabels(query3.range, query3.start, query3.end); const block = mapDataToLabels(labels, d, 'block'); const otp = mapDataToLabels(labels, d, 'otp'); setLineData3({ labels, block, otp }); }); }, [query3]);

  const commonTooltip = { backgroundColor: 'rgba(15, 23, 42, 0.95)', titleColor: '#f8fafc', bodyColor: '#cbd5e1', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1, padding: 12, cornerRadius: 8, displayColors: true, boxPadding: 6, usePointStyle: true, titleFont: { family: 'Be Vietnam Pro', size: 13, weight: 'bold' as const }, bodyFont: { family: 'Be Vietnam Pro', size: 12 } };
  const commonScales = { y: { beginAtZero: true, grid: { color: 'rgba(148, 163, 184, 0.1)' }, ticks: { precision: 0, font: { family: 'Be Vietnam Pro' } }, title: { display: true, text: t('admin.overview.charts.y_axis') } }, x: { grid: { display: false }, ticks: { font: { family: 'Be Vietnam Pro' }, autoSkip: true, maxTicksLimit: 10 }, title: { display: true, text: t('admin.overview.charts.x_axis') } } };
  const commonLegend = { labels: { usePointStyle: true, pointStyle: 'line' as const, boxWidth: 30, font: { family: 'Be Vietnam Pro', size: 12 } } };
  const getZoomOptions = () => ({ plugins: { tooltip: commonTooltip, legend: commonLegend, zoom: { pan: { enabled: true, mode: 'x' as const }, zoom: { wheel: { enabled: true }, pinch: { enabled: true }, mode: 'x' as const } } }, responsive: true, maintainAspectRatio: false, interaction: { mode: 'nearest' as const, intersect: false }, scales: commonScales });

  const lineChartData1 = { labels: lineData1.labels, datasets: [{ label: t('admin.overview.charts.traffic'), data: lineData1.total, borderColor: '#22d3ee', backgroundColor: 'rgba(34, 211, 238, 0.1)', tension: 0.4, fill: true, pointRadius: 3, borderWidth: 1.5 }] };
  
  const trendChartData = { 
    labels: lineData3.labels, 
    datasets: [
      { 
        label: t('admin.overview.charts.trend'), 
        data: lineData3.block.map((v: number, i: number) => v + (lineData3.otp?.[i] || 0)), 
        borderColor: '#f43f5e', 
        backgroundColor: 'rgba(244, 63, 94, 0.1)', 
        tension: 0.4, fill: true, pointRadius: 3, borderWidth: 1.5 
      }
    ] 
  };

  const doughnutData = { 
    labels: [t('admin.overview.charts.allow'), t('admin.overview.charts.otp'), t('admin.overview.charts.block')], 
    datasets: [{ 
      data: chartData.doughnut.data, 
      backgroundColor: ['rgba(167, 243, 208, 1)', 'rgba(253, 230, 138, 1)', 'rgba(254, 205, 211, 1)'], 
      borderWidth: 0, hoverOffset: 0, borderRadius: 6, spacing: 4 
    }] 
  };
  
  const barChartData = {
    labels: chartData.countries.labels,
    datasets: [
      { label: t('admin.overview.charts.valid_login'), data: chartData.countries.allow, backgroundColor: 'rgba(16, 185, 129, 0.8)', borderRadius: 4 },
      { label: t('admin.overview.charts.attack'), data: chartData.countries.block, backgroundColor: 'rgba(239, 68, 68, 0.8)', borderRadius: 4 }
    ]
  };

  return (
    <div className="overview-page">
      <div className="page-header">
        <div>
          <h1>{t('admin.overview.title')}</h1>
        </div>
        <TimeAndCountryFilter onChange={(r, s, e, c) => setQueryStats({ range: r, start: s, end: e, country: c })} />
      </div>

      <div className="stats-grid">
        <div className="stat-card"><div className="stat-icon primary"><Activity size={20} /></div><div className="stat-info"><span className="stat-label">{t('admin.overview.stats.total')}</span><span className="stat-value">{stats.total}</span></div></div>
        <div className="stat-card"><div className="stat-icon success"><ShieldCheck size={20} /></div><div className="stat-info"><span className="stat-label">{t('admin.overview.stats.allow')}</span><span className="stat-value">{stats.allow}</span></div></div>
        <div className="stat-card"><div className="stat-icon warning"><AlertTriangle size={20} /></div><div className="stat-info"><span className="stat-label">{t('admin.overview.stats.otp')}</span><span className="stat-value">{stats.otp}</span></div></div>
        <div className="stat-card"><div className="stat-icon danger"><Cpu size={20} /></div><div className="stat-info"><span className="stat-label">{t('admin.overview.stats.block')}</span><span className="stat-value">{stats.blocked}</span></div></div>
        <div className="stat-card"><div className="stat-icon secondary"><Activity size={20} /></div><div className="stat-info"><span className="stat-label">{t('admin.overview.stats.failed')}</span><span className="stat-value">{stats.failed}</span></div></div>
      </div>

      <div className="dashboard-grid">
        <div className="chart-box">
          <div className="chart-header">
            <h3>{t('admin.overview.charts.traffic')}</h3>
            <TimeAndCountryFilter onChange={(r, s, e, c) => setQuery1({ range: r, start: s, end: e, country: c })} />
          </div>
          <div className="chart-container"><Line data={lineChartData1} options={getZoomOptions()} plugins={[crosshairPlugin]} /></div>
        </div>

        <div className="chart-box">
          <div className="chart-header">
            <h3>{t('admin.overview.charts.decision')}</h3>
            <TimeAndCountryFilter onChange={(r, s, e, c) => setQuery2({ range: r, start: s, end: e, country: c })} />
          </div>
          <div className="chart-container doughnut-container">
            <Doughnut data={doughnutData} options={{ ...getZoomOptions(), scales: undefined }} plugins={[doughnutHoverPlugin]} />
          </div>
        </div>

        <div className="chart-box">
          <div className="chart-header">
            <h3>{t('admin.overview.charts.trend')}</h3>
            <TimeAndCountryFilter onChange={(r, s, e, c) => setQuery3({ range: r, start: s, end: e, country: c })} />
          </div>
          <div className="chart-container"><Line data={trendChartData} options={getZoomOptions()} plugins={[crosshairPlugin]} /></div>
        </div>

        <div className="chart-box">
          <div className="chart-header">
            <h3>{t('admin.overview.charts.countries')}</h3>
            <TimeAndCountryFilter onChange={(r, s, e, c) => setQuery4({ range: r, start: s, end: e, country: c })} />
          </div>
          <div className="chart-container"><Bar data={barChartData} options={getZoomOptions()} /></div>
        </div>
      </div>
    </div>
  );
}