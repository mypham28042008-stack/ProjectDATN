const jwt = require('jsonwebtoken');
const db = require('../database/db');
const { JWT_SECRET } = require('../config/env');
const { sha256 } = require('../utils/encryption');

const PLATFORM_ROLES = new Set(['SUPER_ADMIN']);
const TENANT_ADMIN_ROLES = new Set(['SUPER_ADMIN', 'TENANT_ADMIN', 'ADMIN']);
const BUSINESS_ROLES = new Set(['EMPLOYEE', 'HR', 'PM', 'LEADER', 'BGD']);

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ message: 'Thiếu mã xác thực Bearer token.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const tokenHash = sha256(token);
    const sessionRes = await db.query(
      'SELECT id, status, expires_at FROM sessions WHERE token_hash = $1 AND tenant_id = $2',
      [tokenHash, decoded.tenant_id]
    );

    if (sessionRes.rows.length === 0) {
      return res.status(401).json({ message: 'Phiên đăng nhập không tồn tại hoặc đã bị thu hồi.' });
    }

    const session = sessionRes.rows[0];
    if (session.status !== 'ACTIVE' || new Date(session.expires_at) <= new Date()) {
      return res.status(401).json({ message: 'Phiên đăng nhập đã hết hạn.' });
    }

    if (req.tenant_id && String(decoded.tenant_id) !== String(req.tenant_id) && String(decoded.role).toUpperCase() !== 'SUPER_ADMIN') {
      return res.status(403).json({ message: 'Không có quyền truy cập dữ liệu của tổ chức khác.' });
    }

    req.user = decoded;
    req.tokenHash = tokenHash;
    req.sessionId = session.id;
    return next();
  } catch (_err) {
    return res.status(401).json({ message: 'Token không hợp lệ hoặc đã hết hạn.' });
  }
};

const requirePlatformAdmin = (req, res, next) => {
  const role = String((req.user && req.user.role) || '').toUpperCase();
  if (!PLATFORM_ROLES.has(role)) {
    return res.status(403).json({ message: 'Chỉ chủ nền tảng (SUPER_ADMIN) mới có quyền này.' });
  }
  return next();
};

const requireTenantAdmin = (req, res, next) => {
  const role = String((req.user && req.user.role) || '').toUpperCase();
  if (!TENANT_ADMIN_ROLES.has(role)) {
    return res.status(403).json({ message: 'Tài khoản nghiệp vụ không có quyền truy cập cổng quản trị.' });
  }
  return next();
};

module.exports = {
  verifyToken,
  requirePlatformAdmin,
  requireTenantAdmin,
  requireAdmin: requireTenantAdmin,
  PLATFORM_ROLES,
  TENANT_ADMIN_ROLES,
  BUSINESS_ROLES,
};
