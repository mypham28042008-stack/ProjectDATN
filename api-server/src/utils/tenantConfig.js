const db = require('../database/db');

const DEFAULTS = {
  low_risk_threshold: 35,
  high_risk_threshold: 75,
  max_attempts_user: 5,
  max_attempts_ip: 20,
  otp_ttl_minutes: 5,
  otp_max_attempts: 5,
  otp_max_resends: 3,
  concurrent_window_minutes: 5,
};

const getTenantConfig = async (tenantId) => {
  try {
    const res = await db.query('SELECT * FROM system_config WHERE tenant_id = $1', [tenantId]);
    if (res.rows.length === 0) return { ...DEFAULTS };
    return { ...DEFAULTS, ...res.rows[0] };
  } catch (_err) {
    return { ...DEFAULTS };
  }
};

module.exports = { DEFAULTS, getTenantConfig };
