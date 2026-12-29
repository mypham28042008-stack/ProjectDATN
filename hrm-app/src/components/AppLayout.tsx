import { useState, useRef, useEffect, useCallback } from 'react';
import { Layout, Menu, Drawer, Button, Dropdown, Avatar } from 'antd';
import {
  MenuOutlined, HomeOutlined, FileTextOutlined, CalendarOutlined,
  ClockCircleOutlined, CheckSquareOutlined, UserOutlined, TeamOutlined,
  SettingOutlined, PieChartOutlined, TableOutlined, FileProtectOutlined,
  LeftOutlined, RightOutlined, LogoutOutlined
} from '@ant-design/icons';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:3000/api`;
const API_KEY = import.meta.env.VITE_API_KEY || 'demo_tenant_key_a_2026';

const { Header, Sider, Content } = Layout;

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();

  const dockRef = useRef<HTMLElement>(null);
  const [scrollState, setScrollState] = useState({ canLeft: false, canRight: false, thumbWidth: 100, thumbLeft: 0 });

  // LẤY QUYỀN ĐÃ ĐƯỢC MAP TỪ LÚC LOGIN
  const currentRole = localStorage.getItem('hicas_role') || 'Nhân viên';
  const userJson = localStorage.getItem('user');
  const displayName = userJson ? JSON.parse(userJson).username : 'Guest';

  // =========================================================
  // PHÂN QUYỀN CHUẨN (Dựa trên tiếng Việt)
  // =========================================================
  const isEmployee = currentRole === 'Nhân viên';
  const isApprover = ['PM', 'Leader', 'BGĐ'].includes(currentRole);
  const isHR = currentRole === 'HR';
  const isBGD = currentRole === 'BGĐ';

  const menuItems = [
    { key: '/', icon: <HomeOutlined />, label: 'Trang chủ' },
    { key: '/timesheet', icon: <TableOutlined />, label: 'Bảng công' },
    { type: 'divider' as const },
    
    // 1. CÁC MENU CƠ BẢN (Tất cả mọi người đều thấy)
    { key: '/leave', icon: <CalendarOutlined />, label: 'Đơn nghỉ phép' },
    { key: '/wfh', icon: <FileTextOutlined />, label: 'Đơn WFH' },
    { key: '/late', icon: <ClockCircleOutlined />, label: 'Đơn đi muộn' },
    
    // 2. MENU DÀNH CHO NHÂN VIÊN (Khớp với file MyProfile cũ)
    ...(isEmployee ? [{ key: '/profile', icon: <UserOutlined />, label: 'Thông tin nhân sự' }] : []),
    
    // 3. MENU DÀNH CHO NGƯỜI DUYỆT
    ...(isApprover ? [
      { type: 'divider' as const },
      { key: '/approval', icon: <CheckSquareOutlined />, label: 'Phê duyệt đơn' }
    ] : []),
    
    // 4. MENU DÀNH RIÊNG CHO HR
    ...(isHR ? [
      { type: 'divider' as const },
      { key: '/order-management', icon: <FileProtectOutlined />, label: 'Quản lý đơn từ' },
      { key: '/leave/balance', icon: <TeamOutlined />, label: 'Quản lý Quỹ & Hạn mức' },
      { key: '/admin-settings', icon: <SettingOutlined />, label: 'Quản trị hệ thống' },
    ] : []),

    // 5. MENU DÀNH RIÊNG CHO BGĐ
    ...(isBGD ? [
      { type: 'divider' as const },
      { key: '/leave/balance', icon: <PieChartOutlined />, label: 'Báo cáo Quỹ & Hạn mức' },
    ] : []),
  ];

  const mobileBottomTabs = [
    { key: '/', icon: <HomeOutlined />, label: 'Trang chủ' },
    { key: '/timesheet', icon: <TableOutlined />, label: 'Bảng công' },
    { key: '/leave', icon: <CalendarOutlined />, label: 'Đơn nghỉ phép' },
    { key: '/wfh', icon: <FileTextOutlined />, label: 'Đơn WFH' },
    { key: '/late', icon: <ClockCircleOutlined />, label: 'Đơn đi muộn' },
    ...(isEmployee ? [{ key: '/profile', icon: <UserOutlined />, label: 'Thông tin nhân sự' }] : []),
    ...(isApprover ? [{ key: '/approval', icon: <CheckSquareOutlined />, label: 'Phê duyệt đơn' }] : []),
    ...(isHR ? [{ key: '/admin-settings', icon: <SettingOutlined />, label: 'Quản trị' }] : []),
    ...(isBGD ? [{ key: '/leave/balance', icon: <PieChartOutlined />, label: 'Báo cáo' }] : []),
  ];

  const updateDockScroll = useCallback(() => {
    const el = dockRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const isOverflow = scrollWidth > clientWidth + 2;
    const thumbWidth = isOverflow ? Math.max((clientWidth / scrollWidth) * 100, 18) : 100;
    const maxScroll = scrollWidth - clientWidth;
    const thumbLeft = isOverflow && maxScroll > 0 ? (scrollLeft / maxScroll) * (100 - thumbWidth) : 0;

    setScrollState({ canLeft: scrollLeft > 4, canRight: scrollLeft + clientWidth < scrollWidth - 4, thumbWidth, thumbLeft });
  }, []);

  useEffect(() => {
    updateDockScroll();
    window.addEventListener('resize', updateDockScroll);
    return () => window.removeEventListener('resize', updateDockScroll);
  }, [updateDockScroll, currentRole]);

  useEffect(() => {
    const el = dockRef.current;
    if (!el) return;
    const activeEl = el.querySelector('.mobile-dock-item.active') as HTMLElement | null;
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
    const timer = setTimeout(updateDockScroll, 250);
    return () => clearTimeout(timer);
  }, [loc.pathname, updateDockScroll]);

  const handleScrollDock = (dir: 'left' | 'right') => {
    const el = dockRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'right' ? 150 : -150, behavior: 'smooth' });
  };

  const menu = (
    <Menu mode="inline" selectedKeys={[loc.pathname]} items={menuItems as any} onClick={({ key }) => { nav(key); setOpen(false); }} style={{ border: 'none', padding: '12px 8px', background: 'transparent' }} />
  );

  // MENU GÓC PHẢI: ĐÃ XÓA HOÀN TOÀN CHỨC NĂNG ĐỔI QUYỀN
  const roleMenu = {
    items: [
      { key: 'header-user', label: <span style={{ fontWeight: 'bold', color: 'var(--hicas-orange)' }}>{displayName} ({currentRole})</span>, disabled: true },
      { type: 'divider' as const },
      { key: 'logout', label: 'Đăng xuất', icon: <LogoutOutlined />, danger: true },
    ],
    onClick: async ({ key }: any) => {
      if (key === 'header-user') return;
      if (key === 'logout') {
        try {
          const token = localStorage.getItem('token');
          await axios.post(
            `${API_URL}/logout`,
            {},
            {
              headers: {
                'x-api-key': API_KEY,
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
            }
          );
        } catch {
          // ignore network error on logout
        }
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('hicas_role');
        window.location.href = '/login';
      }
    }
  };

  const hasOverflow = scrollState.canLeft || scrollState.canRight;

  return (
    <Layout style={{ minHeight: '100dvh', background: 'transparent', position: 'relative' }}>
      <div aria-hidden="true" className="anim-float" style={{ position: 'fixed', top: '18%', right: '6%', width: 260, height: 260, borderRadius: '50%', background: 'radial-gradient(circle, rgba(243, 112, 33, 0.085) 0%, transparent 70%)', filter: 'blur(24px)', pointerEvents: 'none', zIndex: 0 }} />
      <div aria-hidden="true" className="anim-float-reverse" style={{ position: 'fixed', bottom: '12%', left: '18%', width: 300, height: 220, borderRadius: '50%', background: 'radial-gradient(circle, rgba(35, 34, 38, 0.05) 0%, transparent 72%)', filter: 'blur(28px)', pointerEvents: 'none', zIndex: 0 }} />

      <Header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 100, lineHeight: 'normal' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Button type="text" icon={<MenuOutlined style={{ color: '#232226', fontSize: 18 }} />} onClick={() => setOpen(true)} className="lg:hidden" style={{ padding: 0, width: 36, height: 36, borderRadius: 10 }} />
          <div className="header-logo" onClick={() => nav('/')} style={{ fontSize: 18, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>HICAS <span>HRM</span></div>
        </div>

        <Dropdown menu={roleMenu} placement="bottomRight" trigger={['click']}>
          <div className="role-badge">
            <span style={{ fontSize: 12.5, fontWeight: 700 }}>{displayName}</span>
            <Avatar size="small" style={{ backgroundColor: '#F37021', color: '#FFFFFF' }} icon={<UserOutlined />} />
          </div>
        </Dropdown>
      </Header>

      <Layout style={{ background: 'transparent', position: 'relative', zIndex: 1 }}>
        <Sider width={244} theme="light" style={{ display: 'none' }} className="hidden lg:block" breakpoint="lg">{menu}</Sider>
        <Drawer placement="left" open={open} onClose={() => setOpen(false)} width={270} styles={{ body: { padding: 0, background: '#FAF9F6' }, header: { borderBottom: '1px solid #E6E2DA', background: '#FAF9F6' } }} title={<span className="header-logo">HICAS <span>HRM</span></span>}>{menu}</Drawer>

        <Content className="pb-20 lg:pb-8" style={{ background: 'transparent', paddingTop: 10, paddingLeft: 'clamp(12px, 2.5vw, 24px)', paddingRight: 'clamp(12px, 2.5vw, 24px)', minHeight: 'calc(100dvh - 52px)', overflowX: 'hidden' }}>
          <div style={{ maxWidth: 1200, margin: '0 auto' }}><Outlet /></div>
        </Content>
      </Layout>

      <div className="mobile-bottom-dock-wrap">
        <div style={{ position: 'relative', width: '100%', background: '#232226', borderRadius: 18, overflow: 'hidden' }}>
          {hasOverflow && (
            <div aria-hidden="true" style={{ position: 'absolute', top: 4, left: '50%', transform: 'translateX(-50%)', width: 'min(120px, 34%)', height: 3, borderRadius: 999, background: 'rgba(255, 255, 255, 0.16)', zIndex: 12, pointerEvents: 'none', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${scrollState.thumbLeft}%`, width: `${scrollState.thumbWidth}%`, borderRadius: 999, background: '#F37021', transition: 'left 0.12s ease-out, width 0.15s ease-out' }} />
            </div>
          )}
          {scrollState.canLeft && (
            <button type="button" onClick={() => handleScrollDock('left')} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 22, zIndex: 10, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'flex-start', paddingLeft: 3, background: 'linear-gradient(to right, rgba(35, 34, 38, 0.78) 25%, rgba(35, 34, 38, 0))', color: '#F37021' }}><LeftOutlined style={{ fontSize: 10 }} /></button>
          )}
          <nav ref={dockRef} onScroll={updateDockScroll} className="mobile-bottom-dock" style={{ paddingTop: hasOverflow ? 10 : undefined }}>
            {mobileBottomTabs.map((tab) => {
              const isActive = loc.pathname === tab.key || (tab.key !== '/' && loc.pathname.startsWith(tab.key) && !(tab.key === '/leave' && loc.pathname.startsWith('/leave/balance')));
              return (
                <div key={tab.key + tab.label} className={`mobile-dock-item ${isActive ? 'active' : ''}`} onClick={() => nav(tab.key)}>
                  {tab.icon}<span className="dock-label" title={tab.label}>{tab.label}</span>
                </div>
              );
            })}
          </nav>
          {scrollState.canRight && (
            <button type="button" onClick={() => handleScrollDock('right')} style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 22, zIndex: 10, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 4, background: 'linear-gradient(to left, rgba(35, 34, 38, 0.78) 25%, rgba(35, 34, 38, 0))', color: '#F37021' }}><RightOutlined style={{ fontSize: 10 }} /></button>
          )}
        </div>
      </div>
    </Layout>
  );
}