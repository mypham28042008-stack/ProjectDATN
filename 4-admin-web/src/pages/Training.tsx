import { useState, useRef, useEffect } from 'react';
import { UploadCloud, Play, CheckCircle, Clock, Database, Cpu, History } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import './Training.css';

const API_URL = import.meta.env.VITE_API_URL;
const API_KEY = import.meta.env.VITE_API_KEY;

export default function Training() {
  const { t } = useTranslation();
  const [file, setFile] = useState<File | null>(null);
  const [isTraining, setIsTraining] = useState(false);
  const [trainingStatus, setTrainingStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [history, setHistory] = useState<any[]>([]);
  const [latestModel, setLatestModel] = useState<any>(null);

  const fetchHistory = async () => {
    try {
      const res = await axios.get(`${API_URL}/admin/training-history`, {
        headers: { 'x-api-key': API_KEY }
      });
      
      const dataArray = Array.isArray(res.data) ? res.data : (res.data.history || []);
      setHistory(dataArray);
      
      const latestLgb = dataArray.find((h: any) => h.model_name === 'LightGBM');
      if (latestLgb) setLatestModel(latestLgb);
      else if (dataArray.length > 0) setLatestModel(dataArray[0]);

    } catch (error) {
      console.error('Lỗi lấy lịch sử:', error);
    }
  };

  useEffect(() => { fetchHistory(); }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => e.preventDefault();

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const handleTrain = () => {
    if (!file) return alert('Vui lòng chọn file.');
    setIsTraining(true);
    setTrainingStatus(t('admin.training.training_wait'));
    
    setTimeout(() => {
      setIsTraining(false);
      setTrainingStatus(t('admin.training.training_done'));
      fetchHistory();
    }, 3000);
  };

  return (
    <div className="training-page">
      <div className="page-header">
        <div>
          <h1>{t('admin.training.title')}</h1>
          <p>{t('admin.training.desc')}</p>
        </div>
      </div>

      <div className="status-grid">
        <div className="status-card">
          <div className="status-icon primary"><Cpu size={24} /></div>
          <div>
            <span className="status-label">{t('admin.training.model')}</span>
            <span className="status-value">{latestModel ? latestModel.model_name : '--'}</span>
          </div>
        </div>
        <div className="status-card">
          <div className="status-icon success"><CheckCircle size={24} /></div>
          <div>
            <span className="status-label">{t('admin.training.f1_score')}</span>
            <span className="status-value">{latestModel ? latestModel.f1_score : '--'}</span>
          </div>
        </div>
        <div className="status-card">
          <div className="status-icon warning"><Database size={24} /></div>
          <div>
            <span className="status-label">{t('admin.training.dataset')}</span>
            <span className="status-value">{latestModel ? latestModel.dataset_name : '--'}</span>
          </div>
        </div>
        <div className="status-card">
          <div className="status-icon danger"><Clock size={24} /></div>
          <div>
            <span className="status-label">{t('admin.training.last_train')}</span>
            <span className="status-value">
              {latestModel ? new Date(latestModel.created_at).toLocaleString() : '--'}
            </span>
          </div>
        </div>
      </div>

      <div className="training-content">
        <div className="upload-container">
          <div className="chart-header">
            <h3>{t('admin.training.upload_title')}</h3>
            <span className="text-muted text-sm">{t('admin.training.upload_note')}</span>
          </div>
          <div 
            className={`drop-zone ${file ? 'has-file' : ''}`} 
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input type="file" accept=".csv" ref={fileInputRef} style={{ display: 'none' }} onChange={handleFileChange} />
            <UploadCloud size={48} className="drop-icon" />
            {file ? (
              <div className="file-info">
                <span className="file-name">{file.name}</span>
              </div>
            ) : (
              <p className="drop-text">{t('admin.training.drop_text')} <span className="highlight">{t('admin.training.choose_file')}</span></p>
            )}
          </div>
          <button className="btn-train" onClick={handleTrain} disabled={!file || isTraining}>
            {isTraining ? t('admin.training.training') : <><Play size={18} /> {t('admin.training.start_train')}</>}
          </button>
          {trainingStatus && <div className="status-message success">{trainingStatus}</div>}
        </div>

        <div className="history-container">
          <div className="chart-header">
            <h3>{t('admin.training.history')}</h3>
            <History size={18} />
          </div>
          <div className="table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>{t('admin.training.table.time')}</th>
                  <th>{t('admin.training.table.model')}</th>
                  <th>{t('admin.training.table.dataset')}</th>
                  <th>{t('admin.training.table.f1')}</th>
                  <th>{t('admin.training.table.acc')}</th>
                  <th>{t('admin.training.table.samples')}</th>
                </tr>
              </thead>
              <tbody>
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center text-muted" style={{ padding: '40px' }}>
                      {t('admin.training.no_history')}
                    </td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <tr key={h.id}>
                      <td className="font-mono text-sm">
                        {new Date(h.created_at).toLocaleString('vi-VN')}
                      </td>
                      <td className="font-bold">{h.model_name}</td>
                      <td>{h.dataset_name}</td>
                      <td>{h.f1_score}</td>
                      <td>{h.accuracy}</td>
                      <td>{h.num_samples.toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}