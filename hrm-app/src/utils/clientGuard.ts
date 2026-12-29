const OVERLAY_ID = 'hrm-client-guard-overlay';

const setOverlayVisible = (visible: boolean) => {
  let el = document.getElementById(OVERLAY_ID);
  if (!visible) {
    if (el) el.remove();
    return;
  }
  if (el) return;
  el = document.createElement('div');
  el.id = OVERLAY_ID;
  Object.assign(el.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '2147483647',
    background: '#ffffff',
    display: 'grid',
    placeItems: 'center',
    padding: '24px',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    textAlign: 'center',
    color: '#202226',
  });
  const msg = document.createElement('div');
  msg.innerHTML = '';
  const title = document.createElement('h2');
  title.textContent = 'Phát hiện thao tác không hợp lệ';
  title.style.margin = '0 0 8px';
  const desc = document.createElement('p');
  desc.textContent = 'Vui lòng đóng công cụ kiểm tra trình duyệt (DevTools) để tiếp tục sử dụng.';
  desc.style.margin = '0';
  desc.style.color = '#64748b';
  msg.append(title, desc);
  el.appendChild(msg);
  document.body.appendChild(el);
};

export const installClientGuard = () => {
  if (typeof window === 'undefined') return;
  if (import.meta.env.VITE_ENABLE_CLIENT_GUARD === 'false') return;

  window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    const isDevCombo =
      key === 'f12' ||
      ((e.ctrlKey || e.metaKey) && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) ||
      ((e.ctrlKey || e.metaKey) && key === 'u');
    if (isDevCombo) {
      e.preventDefault();
      e.stopPropagation();
      setOverlayVisible(true);
    }
  });

  const checkViewport = () => {
    const widthDelta = Math.abs(window.outerWidth - window.innerWidth);
    const heightDelta = Math.abs(window.outerHeight - window.innerHeight);
    const suspectedOpen = widthDelta > 200 || heightDelta > 200;
    setOverlayVisible(suspectedOpen);
  };

  window.addEventListener('resize', checkViewport);
  window.setInterval(checkViewport, 1200);
};
