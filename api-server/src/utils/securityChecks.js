const SUSPICIOUS_PATTERNS = [
  /(\.\.\/|\.\.\\)/i,
  /(union\s+select|or\s+1\s*=\s*1|drop\s+table|xp_cmdshell)/i,
  /(<script|javascript:|onerror\s*=|onload\s*=)/i,
  /(cmd\.exe|\$\{|%00|\bbase64_decode\b|\bshell_exec\b|\beval\()/i,
  /(\/etc\/passwd|\/wp-admin|\.env\b|webshell)/i,
];

const inspectRequest = (req, res, next) => {
  const target = [
    req.originalUrl || '',
    JSON.stringify(req.query || {}),
    typeof req.body === 'object' && req.body ? JSON.stringify(req.body) : '',
  ].join(' ');

  if (SUSPICIOUS_PATTERNS.some((pattern) => pattern.test(target))) {
    return res.status(403).json({
      success: false,
      message: 'Yeu cau bi tu choi do dau hieu bat thuong.',
      code: 'SECURITY_VIOLATION',
    });
  }

  const bodyTenantId = req.body && req.body.tenant_id;
  if (req.tenant_id && bodyTenantId && String(bodyTenantId) !== String(req.tenant_id)) {
    return res.status(403).json({
      success: false,
      message: 'Khong co quyen truy cap du lieu cua to chuc khac.',
      code: 'TENANT_ISOLATION_VIOLATION',
    });
  }

  return next();
};

const getClientIp = (req) => {
  let ip = req.ip || (req.socket && req.socket.remoteAddress) || '127.0.0.1';
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  return ip;
};

module.exports = { inspectRequest, getClientIp };
