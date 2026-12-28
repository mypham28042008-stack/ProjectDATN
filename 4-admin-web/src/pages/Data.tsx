import { useState, useEffect } from 'react';
import axios from 'axios';
import { Database, AlertTriangle, ShieldCheck, Ban, BarChart3, Table } from 'lucide-react';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement
} from 'chart.js';
import './Data.css';

const API_URL = import.meta.env.VITE_API_URL;
const API_KEY = 'key_hrm_999999'; // Hardcode tạm để test

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

const doughnutHoverPlugin = {
  id: 'doughnutHover',
  beforeDraw: (chart: any) => {
    const { ctx, tooltip } = chart;
    if (tooltip?._active && tooltip._active.length) {
      const activeElement = tooltip._active[0].element;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.4)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 10;
      const startAngle = activeElement.startAngle; const endAngle = activeElement.endAngle;
      const innerRadius = activeElement.innerRadius; const outerRadius = activeElement.outerRadius + 10;
      ctx.beginPath();
      ctx.arc(activeElement.x, activeElement.y, outerRadius, startAngle, endAngle);
      ctx.arc(activeElement.x, activeElement.y, innerRadius, endAngle, startAngle, true);
      ctx.closePath(); ctx.fillStyle = activeElement.options.backgroundColor; ctx.fill();
      ctx.restore();
    }
  }
};

export default function Data() {
  const [stats, setStats] = useState<any>(null);
  const [datasetStats, setDatasetStats] = useState<any>(null);
  const [histogram, setHistogram] = useState<any>(null);
  const [sample, setSample] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAll = async () => {
      const headers = { 'x-api-key': API_KEY };
      
      // Dùng Promise.allSettled thay vì Promise.all để tránh "chết chùm"
      const results = await Promise.allSettled([
        axios.get(`${API_URL}/admin/data-stats`, { headers }),
        axios.get(`${API_URL}/admin/dataset-stats`, { headers }),
        axios.get(`${API_URL}/admin/dataset-histogram`, { headers }),
        axios.get(`${API_URL}/admin/dataset-sample`, { headers })
      ]);

      // 1. Xử lý data-stats (bắt buộc)
      if (results[0].status === 'fulfilled') setStats(results[0].value.data);
      
      // 2. Xử lý dataset-stats (bắt buộc)
      if (results[1].status === 'fulfilled') setDatasetStats(results[1].value.data);
      
      // 3. Xử lý histogram (nếu lỗi thì bỏ qua)
      if (results[2].status === 'fulfilled') setHistogram(results[2].value.data);
      
      // 4. Xử lý sample (nếu lỗi thì bỏ qua)
      if (results[3].status === 'fulfilled') {
        setSample(results[3].value.data);
      } else {
        setSample([]);
      }

      setLoading(false);
    };
    fetchAll();
  }, []);

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Đang tải dữ liệu...</div>;
  if (!stats || !datasetStats) return <div style={{ padding: 40, textAlign: 'center' }}>Không có dữ liệu.</div>;

  const doughnutData = {
    labels: ['Bình thường', 'Tấn công'],
    datasets: [{
      data: [datasetStats.normal, datasetStats.attack],
      backgroundColor: ['#10b981', '#ef4444'],
      borderWidth: 0, hoverOffset: 0, borderRadius: 6, spacing: 4
    }]
  };

  const firstFeature = histogram ? Object.keys(histogram)[0] : null;
  const histogramData = firstFeature ? {
    labels: histogram[firstFeature].bins,
    datasets: [{
      label: `Phân bố ${firstFeature}`,
      data: histogram[firstFeature].counts,
      backgroundColor: 'rgba(79, 70, 229, 0.6)',
      borderRadius: 4,
    }]
  } : null;

  return (
    <div className="data-page">
      <div className="page-header">
        <h1>Phân tích Dữ liệu</h1>
        <p>Tổng quan về Dataset huấn luyện và dữ liệu thực tế.</p>
      </div>

      <div className="data-stats-grid">
        <div className="data-card">
          <div className="data-icon primary"><Database size={24} /></div>
          <div>
            <span className="data-label">Tổng bản ghi (Dataset)</span>
            <span className="data-value">{datasetStats.total.toLocaleString()}</span>
          </div>
        </div>
        <div className="data-card">
          <div className="data-icon danger"><AlertTriangle size={24} /></div>
          <div>
            <span className="data-label">Tỷ lệ tấn công</span>
            <span className="data-value">{((datasetStats.attack / datasetStats.total) * 100).toFixed(1)}%</span>
          </div>
        </div>
        <div className="data-card">
          <div className="data-icon success"><ShieldCheck size={24} /></div>
          <div>
            <span className="data-label">Số đặc trưng</span>
            <span className="data-value">{datasetStats.num_features}</span>
          </div>
        </div>
        <div className="data-card">
          <div className="data-icon warning"><Ban size={24} /></div>
          <div>
            <span className="data-label">Missing values</span>
            <span className="data-value">{datasetStats.missing_values}</span>
          </div>
        </div>
      </div>

      <div className="data-charts-grid">
        <div className="chart-container">
          <h3>Phân bố nhãn (Dataset)</h3>
          <div className="chart-wrapper doughnut-wrapper">
            <Doughnut data={doughnutData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }} plugins={[doughnutHoverPlugin]} />
          </div>
        </div>
        <div className="chart-container">
          <h3>Phân bố {firstFeature || 'đặc trưng'}</h3>
          <div className="chart-wrapper">
            {histogramData ? (
              <Bar data={histogramData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} />
            ) : (
              <p className="text-muted">Không có dữ liệu histogram.</p>
            )}
          </div>
        </div>
      </div>

      <div className="feature-table-container">
        <div className="chart-header">
          <h3>Top 10 đặc trưng quan trọng</h3>
          <span className="text-muted text-sm">Nguồn: ML Service (LightGBM)</span>
        </div>
        {stats.features.length === 0 ? (
          <p className="text-muted" style={{ padding: '20px 0' }}>Không thể lấy dữ liệu từ ML Service.</p>
        ) : (
          <table className="feature-table">
            <thead>
              <tr>
                <th style={{ width: '50px' }}>#</th>
                <th>Tên gốc</th>
                <th>Mô tả</th>
                <th style={{ width: '120px' }}>Độ quan trọng</th>
                <th>Biểu đồ</th>
              </tr>
            </thead>
            <tbody>
              {stats.features.map((f: any, i: number) => (
                <tr key={i}>
                  <td><span className="rank-badge">{i + 1}</span></td>
                  <td className="font-mono">{f.original}</td>
                  <td>{f.display}</td>
                  <td><span className="importance-value">{f.importance}</span></td>
                  <td>
                    <div className="bar-wrapper">
                      <div className="bar-fill" style={{ width: `${(f.importance / stats.features[0].importance) * 100}%` }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="feature-table-container">
        <div className="chart-header">
          <h3>Mẫu dữ liệu (10 dòng đầu)</h3>
          <span className="text-muted text-sm">Nguồn: Dataset RBA</span>
        </div>
        {sample.length === 0 ? (
          <p className="text-muted" style={{ padding: '20px 0' }}>Không có dữ liệu mẫu.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="feature-table" style={{ fontSize: '0.8rem' }}>
              <thead>
                <tr>
                  {Object.keys(sample[0]).slice(0, 6).map((key) => (
                    <th key={key}>{key}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sample.map((row, i) => (
                  <tr key={i}>
                    {Object.values(row).slice(0, 6).map((val: any, j) => (
                      <td key={j} className="font-mono">{String(val).substring(0, 20)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}