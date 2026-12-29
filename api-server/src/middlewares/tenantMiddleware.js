const db = require('../database/db');
const { sha256 } = require('../utils/encryption');
const { ML_API_KEY } = require('../config/env');

const verifyTenant = async (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  if (!apiKey) {
    return res.status(401).json({ message: 'Thiếu khóa truy cập x-api-key.' });
  }

  try {
    const keyHash = sha256(apiKey);
    const result = await db.query(
      'SELECT id, code, name FROM tenants WHERE api_key_hash = $1 AND is_active = TRUE',
      [keyHash]
    );
    if (result.rows.length === 0) {
      return res.status(403).json({ message: 'Khóa truy cập x-api-key không hợp lệ.' });
    }

    req.tenant_id = result.rows[0].id;
    req.tenant_code = result.rows[0].code;
    req.tenant_name = result.rows[0].name;
    return next();
  } catch (err) {
    console.error('verifyTenant error:', err.message);
    return res.status(503).json({ message: 'Dịch vụ cơ sở dữ liệu tạm thời gián đoạn.' });
  }
};

const verifyInternalMlKey = (req, res, next) => {
  const key = req.headers['x-ml-api-key'];
  if (!ML_API_KEY || !key || key !== ML_API_KEY) {
    return res.status(401).json({ message: 'Internal ML API key không hợp lệ.' });
  }
  return next();
};

module.exports = { verifyTenant, verifyInternalMlKey };
