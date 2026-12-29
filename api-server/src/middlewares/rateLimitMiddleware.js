const rateLimit = require('express-rate-limit');
const { getClientIp } = require('../utils/securityChecks');

const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.tenant_id || 'global'}:${getClientIp(req)}`,
  message: { message: 'Ban thao tac qua nhanh. Vui long thu lai sau 1 phut.' },
  validate: { trustProxy: false },
});

const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.tenant_id || 'global'}:${getClientIp(req)}`,
  message: { message: 'Qua nhieu yeu cau dang nhap. Vui long thu lai sau 1 phut.' },
  validate: { trustProxy: false },
});

module.exports = { adminLimiter, loginLimiter };
