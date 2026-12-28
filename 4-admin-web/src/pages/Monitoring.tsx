import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Activity, ShieldAlert, Ban, Pause, Play, Wifi, WifiOff, Clock, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './Monitoring.css';

const API_URL = import.meta.env.VITE_API_URL;
const API_KEY = import.meta.env.VITE_API_KEY;

interface LoginEvent {
  username: string;
  ip: string;
  country: string;
  risk_score: number;
  decision: string;
  timestamp: string;
}

export default function Monitoring() {
  const { t } = useTranslation();
  const [events, setEvents] = useState<LoginEvent[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [blockedIPs, setBlockedIPs] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchBlocked, setSearchBlocked] = useState('');
  
  const [currentPage, setCurrentPage] = useState(1);
  const eventsPerPage = 50;

  const [blockedPage, setBlockedPage] = useState(1);
  const blockedPerPage = 50;

  const wsRef = useRef<WebSocket | null>(null);
  const isPausedRef = useRef(false);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [eventsRes, blockedRes] = await Promise.all([
          axios.get(`${API_URL}/admin/recent-events`, { headers: { 'x-api-key': API_KEY } }),
          axios.get(`${API_URL}/admin/blocked-ips`, { headers: { 'x-api-key': API_KEY } })
        ]);
        setEvents(eventsRes.data);
        setBlockedIPs(blockedRes.data);
      } catch (error) {
        console.error('Lỗi lấy dữ liệu ban đầu:', error);
      }
    };
    fetchInitialData();
  }, []);

  useEffect(() => {
    const connectWS = () => {
      const wsUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace('http', 'ws').replace('/api', '');
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('🟢 WebSocket connected');
        setWsStatus('connected');
      };

      ws.onmessage = (event) => {
        if (isPausedRef.current) return;
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'login_event') {
            setEvents(prev => [message.data, ...prev].slice(0, 1000));
          }
        } catch (err) {
          console.error('Lỗi parse WebSocket message:', err);
        }
      };

      ws.onclose = () => {
        console.log('🔴 WebSocket disconnected');
        setWsStatus('disconnected');
        setTimeout(connectWS, 3000);
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        ws.close();
      };
    };

    connectWS();

    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const handleBlockIP = async (ip: string) => {
    if (!window.confirm(`Bạn có chắc muốn chặn IP ${ip} vĩnh viễn?`)) return;
    try {
      await axios.post(`${API_URL}/admin/block-ip`, { ip }, { headers: { 'x-api-key': API_KEY } });
      const res = await axios.get(`${API_URL}/admin/blocked-ips`, { headers: { 'x-api-key': API_KEY } });
      setBlockedIPs(res.data);
    } catch (error) {
      console.error('Lỗi chặn IP:', error);
      alert('Chặn IP thất bại');
    }
  };

  const handleUnblockIP = async (ip: string) => {
    if (!window.confirm(`Bạn có chắc muốn bỏ chặn IP ${ip}?`)) return;
    try {
      await axios.post(`${API_URL}/admin/unblock-ip`, { ip }, { headers: { 'x-api-key': API_KEY } });
      const res = await axios.get(`${API_URL}/admin/blocked-ips`, { headers: { 'x-api-key': API_KEY } });
      setBlockedIPs(res.data);
    } catch (error) {
      console.error('Lỗi bỏ chặn IP:', error);
      alert('Bỏ chặn IP thất bại');
    }
  };

  const filteredEvents = events.filter(e => 
    e.ip.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.username.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(filteredEvents.length / eventsPerPage);
  const startIndex = (currentPage - 1) * eventsPerPage;
  const currentEvents = filteredEvents.slice(startIndex, startIndex + eventsPerPage);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const filteredBlockedIPs = blockedIPs.filter(ip => 
    ip.ip.toLowerCase().includes(searchBlocked.toLowerCase())
  );

  const totalBlockedPages = Math.ceil(filteredBlockedIPs.length / blockedPerPage);
  const blockedStartIndex = (blockedPage - 1) * blockedPerPage;
  const currentBlockedIPs = filteredBlockedIPs.slice(blockedStartIndex, blockedStartIndex + blockedPerPage);

  useEffect(() => {
    setBlockedPage(1);
  }, [searchBlocked]);

  const eventsLastMinute = events.filter(e => {
    const time = new Date(e.timestamp).getTime();
    return Date.now() - time < 60000;
  }).length;

  const getDecisionBadge = (decision: string) => {
    switch (decision) {
      case 'BLOCK': return <span className="badge badge-danger">BLOCK</span>;
      case 'REQUIRE_OTP': return <span className="badge badge-warning">OTP</span>;
      case 'FAILED': return <span className="badge badge-secondary">FAILED</span>;
      default: return <span className="badge badge-success">ALLOW</span>;
    }
  };

  const renderPagination = (current: number, total: number, setPage: (p: number) => void) => {
    if (total <= 1) return null;

    const pages = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(1, current - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(total, startPage + maxVisiblePages - 1);

    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(
        <button key={i} className={`page-btn ${current === i ? 'active' : ''}`} onClick={() => setPage(i)}>
          {i}
        </button>
      );
    }

    return (
      <div className="pagination">
        <button className="page-btn" disabled={current === 1} onClick={() => setPage(1)}>
          <ChevronLeft size={14} /><ChevronLeft size={14} />
        </button>
        <button className="page-btn" disabled={current === 1} onClick={() => setPage(current - 1)}>
          <ChevronLeft size={14} />
        </button>
        {startPage > 1 && <span className="page-dots">...</span>}
        {pages}
        {endPage < total && <span className="page-dots">...</span>}
        <button className="page-btn" disabled={current === total} onClick={() => setPage(current + 1)}>
          <ChevronRight size={14} />
        </button>
        <button className="page-btn" disabled={current === total} onClick={() => setPage(total)}>
          <ChevronRight size={14} /><ChevronRight size={14} />
        </button>
      </div>
    );
  };

  return (
    <div className="monitoring-page">
      <div className="page-header">
        <div>
          <h1>{t('admin.monitoring.title')}</h1>
          <p>{t('admin.monitoring.desc')}</p>
        </div>
        <div className="header-controls">
          <span className={`ws-status ${wsStatus}`}>
            {wsStatus === 'connected' ? <><Wifi size={16} /> {t('admin.monitoring.connected')}</> : wsStatus === 'connecting' ? <><Clock size={16} /> {t('admin.monitoring.connecting')}</> : <><WifiOff size={16} /> {t('admin.monitoring.disconnected')}</>}
          </span>
          <button className="btn-pause" onClick={() => setIsPaused(!isPaused)}>
            {isPaused ? <><Play size={16} /> {t('admin.monitoring.resume')}</> : <><Pause size={16} /> {t('admin.monitoring.pause')}</>}
          </button>
        </div>
      </div>

      <div className="monitoring-stats">
        <div className="monitor-card">
          <div className="monitor-icon primary"><Activity size={24} /></div>
          <div>
            <span className="monitor-label">{t('admin.monitoring.events_per_min')}</span>
            <span className="monitor-value">{eventsLastMinute}</span>
          </div>
        </div>
        <div className="monitor-card">
          <div className="monitor-icon danger"><Ban size={24} /></div>
          <div>
            <span className="monitor-label">{t('admin.monitoring.blocked_ips')}</span>
            <span className="monitor-value">{blockedIPs.length}</span>
          </div>
        </div>
        <div className="monitor-card">
          <div className="monitor-icon warning"><ShieldAlert size={24} /></div>
          <div>
            <span className="monitor-label">{t('admin.monitoring.total_events')}</span>
            <span className="monitor-value">{events.length}</span>
          </div>
        </div>
      </div>

      <div className="monitoring-content">
        <div className="events-table-container">
          <div className="chart-header">
            <h3>{t('admin.monitoring.recent')}</h3>
            <div className="table-tools">
              <div className="search-box">
                <Search size={16} />
                <input 
                  type="text" 
                  placeholder={t('admin.monitoring.search')} 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <span className="text-muted text-sm">{filteredEvents.length} {t('admin.monitoring.events_count')}</span>
            </div>
          </div>
          <div className="table-wrapper">
            <table className="events-table">
              <thead>
                <tr>
                  <th style={{ width: '120px' }}>{t('admin.monitoring.table.time')}</th>
                  <th style={{ width: '120px' }}>{t('admin.monitoring.table.username')}</th>
                  <th style={{ width: '140px' }}>{t('admin.monitoring.table.ip')}</th>
                  <th style={{ width: '120px' }}>{t('admin.monitoring.table.country')}</th>
                  <th style={{ width: '70px' }}>{t('admin.monitoring.table.risk')}</th>
                  <th style={{ width: '120px' }}>{t('admin.monitoring.table.decision')}</th>
                  <th>{t('admin.monitoring.table.action')}</th>
                </tr>
              </thead>
              <tbody>
                {currentEvents.length === 0 ? (
                  <tr><td colSpan={7} className="text-center text-muted" style={{ padding: 40 }}>{t('admin.monitoring.no_events')}</td></tr>
                ) : (
                  currentEvents.map((e, index) => (
                    <tr key={index} className={e.decision === 'BLOCK' ? 'row-danger' : e.decision === 'REQUIRE_OTP' ? 'row-warning' : ''}>
                      <td className="font-mono text-sm">{new Date(e.timestamp).toLocaleTimeString('vi-VN')}</td>
                      <td className="font-bold">{e.username}</td>
                      <td className="font-mono">{e.ip}</td>
                      <td>{e.country}</td>
                      <td>{e.risk_score}</td>
                      <td>{getDecisionBadge(e.decision)}</td>
                      <td>
                        <button className="btn-block" onClick={() => handleBlockIP(e.ip)}>
                          <Ban size={14} /> {t('admin.monitoring.table.block_btn')}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {renderPagination(currentPage, totalPages, setCurrentPage)}
        </div>

        <div className="blocked-list-container">
          <div className="chart-header">
            <h3>{t('admin.monitoring.blocked')}</h3>
            <span className="badge badge-danger">{blockedIPs.length}</span>
          </div>
          <div className="search-box" style={{ marginBottom: '12px' }}>
            <Search size={16} />
            <input 
              type="text" 
              placeholder={t('admin.monitoring.search_blocked')} 
              value={searchBlocked}
              onChange={(e) => setSearchBlocked(e.target.value)}
            />
          </div>
          <div className="blocked-list">
            {currentBlockedIPs.length === 0 ? (
              <p className="text-muted text-center" style={{ padding: 20 }}>{t('admin.monitoring.no_blocked_ips')}</p>
            ) : (
              currentBlockedIPs.map((ip, index) => (
                <div key={index} className="blocked-item">
                  <div className="blocked-info">
                    <span className="font-mono font-bold">{ip.ip}</span>
                    <span className="text-xs text-muted">{t('admin.monitoring.penalty')}: {ip.block_level}</span>
                  </div>
                  <button className="btn-unblock" onClick={() => handleUnblockIP(ip.ip)}>
                    {t('admin.monitoring.table.unblock_btn')}
                  </button>
                </div>
              ))
            )}
          </div>
          {renderPagination(blockedPage, totalBlockedPages, setBlockedPage)}
        </div>
      </div>
    </div>
  );
}