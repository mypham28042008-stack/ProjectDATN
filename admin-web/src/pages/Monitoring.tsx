import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Pause, Play, RefreshCw, Search, ShieldBan, ShieldCheck, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api, getWsUrl } from '../lib/api';

interface LoginEvent {
  username: string;
  ip: string;
  country: string;
  risk_score: number;
  decision: string;
  reason?: string;
  timestamp: string;
}

interface BlockedIp {
  ip: string;
  block_level: number;
  blocked_until: string | null;
}

export default function Monitoring() {
  const { t } = useTranslation();
  const [events, setEvents] = useState<LoginEvent[]>([]);
  const [blockedIps, setBlockedIps] = useState<BlockedIp[]>([]);
  const [search, setSearch] = useState('');
  const [searchBlocked, setSearchBlocked] = useState('');
  const [manualIp, setManualIp] = useState('');
  const [connected, setConnected] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  const loadInitial = async () => {
    try {
      const [evRes, blkRes] = await Promise.all([
        api.get('/admin/recent-events'),
        api.get('/admin/blocked-ips'),
      ]);
      setEvents(evRes.data || []);
      setBlockedIps(blkRes.data || []);
    } catch {
      // handled by interceptor
    }
  };

  useEffect(() => {
    loadInitial();
    const ws = new WebSocket(getWsUrl());
    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);
    ws.onmessage = (evt) => {
      if (pausedRef.current) return;
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'login_event' && msg.data) {
          setEvents((prev) => [msg.data, ...prev].slice(0, 100));
        }
      } catch {
        // ignore invalid payload
      }
    };
    return () => ws.close();
  }, []);

  const blockIp = async (ip: string) => {
    const clean = ip.trim();
    if (!clean) return;
    await api.post('/admin/block-ip', { ip: clean });
    const res = await api.get('/admin/blocked-ips');
    setBlockedIps(res.data || []);
  };

  const handleManualBlock = async (e: FormEvent) => {
    e.preventDefault();
    if (!manualIp.trim()) return;
    await blockIp(manualIp);
    setManualIp('');
  };

  const unblockIp = async (ip: string) => {
    await api.post('/admin/unblock-ip', { ip });
    const res = await api.get('/admin/blocked-ips');
    setBlockedIps(res.data || []);
  };

  const eventsLastMin = useMemo(() => {
    const cutoff = Date.now() - 60_000;
    return events.filter((e) => new Date(e.timestamp).getTime() >= cutoff).length;
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return events;
    return events.filter((e) => e.username.toLowerCase().includes(q) || e.ip.toLowerCase().includes(q));
  }, [events, search]);

  const filteredBlocked = useMemo(() => {
    const q = searchBlocked.trim().toLowerCase();
    if (!q) return blockedIps;
    return blockedIps.filter((b) => b.ip.toLowerCase().includes(q));
  }, [blockedIps, searchBlocked]);

  const badgeClass = (decision: string) => {
    if (decision === 'ALLOW') return 'badge badge-allow';
    if (decision === 'REQUIRE_OTP') return 'badge badge-otp';
    if (decision === 'BLOCK') return 'badge badge-block';
    return 'badge badge-failed';
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h1 className="page-title">{t('admin.monitoring.title')}</h1>
          <span className={connected ? 'badge badge-allow' : 'badge badge-block'}>
            {connected ? t('admin.monitoring.connected') : t('admin.monitoring.disconnected')}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button className="btn" onClick={() => setPaused((p) => !p)}>
            {paused ? <Play size={13} /> : <Pause size={13} />}
            {paused ? t('admin.monitoring.resume') : t('admin.monitoring.pause')}
          </button>
          <button className="btn" onClick={loadInitial}>
            <RefreshCw size={13} /> Làm mới
          </button>
        </div>
      </div>

      <div className="kpi-grid kpi-3">
        <div className="kpi-card">
          <div className="kpi-icon navy"><Activity size={17} /></div>
          <div>
            <div className="kpi-label">{t('admin.monitoring.events_per_min')}</div>
            <div className="kpi-value">{eventsLastMin}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon danger"><ShieldAlert size={17} /></div>
          <div>
            <div className="kpi-label">{t('admin.monitoring.blocked_ips')}</div>
            <div className="kpi-value">{blockedIps.length}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon warning"><ShieldBan size={17} /></div>
          <div>
            <div className="kpi-label">{t('admin.monitoring.total_events')}</div>
            <div className="kpi-value">{events.length}</div>
          </div>
        </div>
      </div>

      <div className="grid-asym">
        <div className="card card-flush">
          <div className="card-panel-head">
            <h3>{t('admin.monitoring.recent')} ({filteredEvents.length})</h3>
            <div style={{ position: 'relative', width: 220 }}>
              <Search size={13} style={{ position: 'absolute', left: 9, top: 8, color: 'var(--surf-text-muted)' }} />
              <input className="input" style={{ paddingLeft: 28, height: 26 }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('admin.monitoring.search')} />
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t('admin.monitoring.table.time')}</th>
                  <th>{t('admin.monitoring.table.username')}</th>
                  <th>{t('admin.monitoring.table.ip')}</th>
                  <th>{t('admin.monitoring.table.country')}</th>
                  <th className="num">{t('admin.monitoring.table.risk')}</th>
                  <th>{t('admin.monitoring.table.decision')}</th>
                  <th>{t('admin.monitoring.table.action')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--surf-text-muted)', padding: 24 }}>{t('admin.monitoring.no_events')}</td></tr>
                ) : filteredEvents.map((e, i) => (
                  <tr key={`${e.timestamp}-${i}`}>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(e.timestamp).toLocaleString('vi-VN')}</td>
                    <td style={{ fontWeight: 600 }}>{e.username}</td>
                    <td className="mono">{e.ip}</td>
                    <td>{e.country}</td>
                    <td className="num">{Number(e.risk_score).toFixed(1)}</td>
                    <td><span className={badgeClass(e.decision)}>{e.decision}</span></td>
                    <td>
                      <button className="btn btn-danger" style={{ height: 24, padding: '0 8px', fontSize: 11 }} onClick={() => blockIp(e.ip)}>
                        <ShieldBan size={11} /> {t('admin.monitoring.table.block_btn')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card card-flush">
          <div className="card-panel-head">
            <h3>{t('admin.monitoring.blocked')} ({filteredBlocked.length})</h3>
          </div>
          <div style={{ padding: '8px 12px', display: 'grid', gap: 6, borderBottom: '1px solid var(--surf-border-light)', flexShrink: 0 }}>
            <form onSubmit={handleManualBlock} style={{ display: 'flex', gap: 6 }}>
              <input className="input mono" placeholder="Nhập IP cần chặn..." value={manualIp} onChange={(e) => setManualIp(e.target.value)} />
              <button type="submit" className="btn btn-danger">Chặn</button>
            </form>
            <input className="input" style={{ height: 26 }} placeholder={t('admin.monitoring.search_blocked')} value={searchBlocked} onChange={(e) => setSearchBlocked(e.target.value)} />
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>IP</th>
                  <th>Mức</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredBlocked.length === 0 ? (
                  <tr><td colSpan={3} style={{ textAlign: 'center', color: 'var(--surf-text-muted)', padding: 20 }}>{t('admin.monitoring.no_blocked_ips')}</td></tr>
                ) : filteredBlocked.map((b) => (
                  <tr key={b.ip}>
                    <td className="mono">{b.ip}</td>
                    <td>{b.block_level >= 99 ? 'Vĩnh viễn' : `Mức ${b.block_level}`}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn btn-success" style={{ height: 24, padding: '0 8px', fontSize: 11 }} onClick={() => unblockIp(b.ip)}>
                        <ShieldCheck size={11} /> {t('admin.monitoring.table.unblock_btn')}
                      </button>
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
