const axios = require('axios');
const db = require('../database/db');
const { ML_SERVICE_URL, ML_API_KEY } = require('../config/env');
const { decrypt, signLogRecord } = require('../utils/encryption');
const { getTenantConfig } = require('../utils/tenantConfig');

const FEATURE_LABELS = {
  hour_of_day: 'Giờ đăng nhập',
  day_of_week: 'Ngày trong tuần',
  is_weekend: 'Cuối tuần',
  is_night: 'Ban đêm (22h-6h)',
  device_type: 'Loại thiết bị',
  os_type: 'Hệ điều hành',
  browser_type: 'Trình duyệt',
  ua_length: 'Độ dài User-Agent',
  ua_is_bot: 'Dấu hiệu Bot/Scanner',
  asn_value: 'Số hiệu mạng (ASN)',
  asn_log_freq: 'Tần suất ASN',
  rtt_ms: 'Độ trễ mạng (RTT)',
  is_new_ip: 'IP mới',
  country_changed: 'Đổi quốc gia',
  is_new_device: 'Thiết bị mới',
  time_since_last_login_h: 'Khoảng cách lần đăng nhập trước',
  login_freq_24h: 'Tần suất đăng nhập 24h',
  failed_attempts_1h: 'Số lần sai 1h gần nhất',
};

const buildFilters = ({ tenantId, range = 'today', startDate, endDate, country = 'all' }) => {
  const conditions = ['tenant_id = $1'];
  const params = [tenantId];

  if (range === 'today') {
    conditions.push("timestamp >= (CURRENT_DATE AT TIME ZONE 'Asia/Ho_Chi_Minh')");
  } else if (range === 'week') {
    conditions.push("timestamp >= date_trunc('week', CURRENT_DATE)");
  } else if (range === 'month') {
    conditions.push("timestamp >= date_trunc('month', CURRENT_DATE)");
  } else if (range === 'quarter') {
    conditions.push("timestamp >= date_trunc('quarter', CURRENT_DATE)");
  } else if (range === 'year') {
    conditions.push("timestamp >= date_trunc('year', CURRENT_DATE)");
  } else if (range === 'custom' && startDate && endDate) {
    params.push(`${startDate} 00:00:00`, `${endDate} 23:59:59`);
    conditions.push(`timestamp BETWEEN $${params.length - 1}::timestamptz AND $${params.length}::timestamptz`);
  }

  if (country && country !== 'all') {
    params.push(String(country).slice(0, 16));
    conditions.push(`country = $${params.length}`);
  }

  return { whereSql: conditions.join(' AND '), params };
};

const getStats = async (req, res) => {
  try {
    const { whereSql, params } = buildFilters({ tenantId: req.tenant_id, ...req.query });
    const q = await db.query(
      `SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE decision = 'ALLOW')::int AS allow,
        COUNT(*) FILTER (WHERE decision = 'REQUIRE_OTP')::int AS otp,
        COUNT(*) FILTER (WHERE decision = 'BLOCK')::int AS blocked,
        COUNT(*) FILTER (WHERE decision = 'FAILED')::int AS failed
       FROM login_history
       WHERE ${whereSql}`,
      params
    );
    const row = q.rows[0];
    const threatRate = row.total > 0 ? Number((((row.otp + row.blocked) / row.total) * 100).toFixed(1)) : 0;
    return res.json({ ...row, threatRate });
  } catch (err) {
    console.error('getStats error:', err.message);
    return res.status(500).json({ message: 'Không tải được thống kê.' });
  }
};

const getChartData = async (req, res) => {
  try {
    const { whereSql, params } = buildFilters({ tenantId: req.tenant_id, ...req.query });
    const totalsRes = await db.query(
      `SELECT
        COUNT(*) FILTER (WHERE decision = 'ALLOW')::int AS allow,
        COUNT(*) FILTER (WHERE decision = 'REQUIRE_OTP')::int AS otp,
        COUNT(*) FILTER (WHERE decision = 'BLOCK')::int AS blocked
       FROM login_history WHERE ${whereSql}`,
      params
    );
    const t = totalsRes.rows[0];

    const countriesRes = await db.query(
      `SELECT
        country,
        COUNT(*) FILTER (WHERE decision = 'ALLOW')::int AS allow_count,
        COUNT(*) FILTER (WHERE decision = 'BLOCK')::int AS block_count
       FROM login_history
       WHERE ${whereSql} AND country IS NOT NULL AND country <> 'Unknown'
       GROUP BY country
       ORDER BY allow_count DESC
       LIMIT 5`,
      params
    );

    return res.json({
      doughnut: {
        labels: ['Cho phép', 'Yêu cầu OTP', 'Chặn'],
        data: [t.allow, t.otp, t.blocked],
      },
      countries: {
        labels: countriesRes.rows.map((r) => r.country),
        allow: countriesRes.rows.map((r) => r.allow_count),
        block: countriesRes.rows.map((r) => r.block_count),
      },
    });
  } catch (err) {
    console.error('getChartData error:', err.message);
    return res.status(500).json({ message: 'Không tải được biểu đồ.' });
  }
};

const getTimeSeries = async (req, res) => {
  try {
    const { range = 'today' } = req.query;
    const { whereSql, params } = buildFilters({ tenantId: req.tenant_id, ...req.query });
    let groupExpr = "to_char(timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:00')";
    if (range === 'week' || range === 'month' || range === 'custom') {
      groupExpr = "to_char(timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM')";
    } else if (range === 'quarter') {
      groupExpr = "CONCAT('Quy ', EXTRACT(QUARTER FROM timestamp))";
    } else if (range === 'year') {
      groupExpr = "CONCAT('Thang ', EXTRACT(MONTH FROM timestamp))";
    }

    const result = await db.query(
      `SELECT
        ${groupExpr} AS label,
        COUNT(*)::int AS total_count,
        COUNT(*) FILTER (WHERE decision = 'ALLOW')::int AS allow_count,
        COUNT(*) FILTER (WHERE decision = 'REQUIRE_OTP')::int AS otp_count,
        COUNT(*) FILTER (WHERE decision = 'BLOCK')::int AS block_count
       FROM login_history
       WHERE ${whereSql}
       GROUP BY label
       ORDER BY label ASC`,
      params
    );

    return res.json({
      labels: result.rows.map((r) => r.label),
      total: result.rows.map((r) => r.total_count),
      allow: result.rows.map((r) => r.allow_count),
      otp: result.rows.map((r) => r.otp_count),
      block: result.rows.map((r) => r.block_count),
    });
  } catch (err) {
    console.error('getTimeSeries error:', err.message);
    return res.status(500).json({ message: 'Không tải được dữ liệu chuỗi thời gian.' });
  }
};

const getCountries = async (req, res) => {
  try {
    const result = await db.query(
      "SELECT DISTINCT country FROM login_history WHERE tenant_id = $1 AND country IS NOT NULL AND country <> 'Unknown' ORDER BY country ASC",
      [req.tenant_id]
    );
    return res.json(result.rows.map((r) => r.country));
  } catch (_err) {
    return res.json([]);
  }
};

const blockIP = async (req, res) => {
  const { ip } = req.body || {};
  if (!ip) return res.status(400).json({ message: 'Thiếu địa chỉ IP.' });
  try {
    await db.query(
      `INSERT INTO failed_attempts (tenant_id, type, identifier, count, block_level, blocked_until)
       VALUES ($1, 'IP', $2, 999, 99, NULL)
       ON CONFLICT (tenant_id, type, identifier)
       DO UPDATE SET block_level = 99, blocked_until = NULL`,
      [req.tenant_id, String(ip).trim()]
    );
    return res.json({ success: true, message: `Da chan IP ${ip}.` });
  } catch (err) {
    console.error('blockIP error:', err.message);
    return res.status(500).json({ message: 'Không thể chặn IP.' });
  }
};

const getBlockedIPs = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT identifier AS ip, block_level, blocked_until
       FROM failed_attempts
       WHERE tenant_id = $1 AND type = 'IP' AND (block_level >= 1 OR blocked_until > NOW())
       ORDER BY block_level DESC`,
      [req.tenant_id]
    );
    return res.json(result.rows);
  } catch (err) {
    console.error('getBlockedIPs error:', err.message);
    return res.status(500).json({ message: 'Không tải được danh sách IP bị chặn.' });
  }
};

const unblockIP = async (req, res) => {
  const { ip } = req.body || {};
  if (!ip) return res.status(400).json({ message: 'Thiếu địa chỉ IP.' });
  try {
    await db.query(
      "DELETE FROM failed_attempts WHERE tenant_id = $1 AND type = 'IP' AND identifier = $2",
      [req.tenant_id, String(ip).trim()]
    );
    return res.json({ success: true, message: `Da bo chan IP ${ip}.` });
  } catch (err) {
    console.error('unblockIP error:', err.message);
    return res.status(500).json({ message: 'Không thể bỏ chặn IP.' });
  }
};

const getDataStats = async (req, res) => {
  try {
    const summaryRes = await db.query(
      `SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE decision = 'ALLOW')::int AS allow,
        COUNT(*) FILTER (WHERE decision = 'FAILED')::int AS failed,
        COUNT(*) FILTER (WHERE decision = 'BLOCK')::int AS block,
        COUNT(*) FILTER (WHERE decision = 'REQUIRE_OTP')::int AS otp
       FROM login_history WHERE tenant_id = $1`,
      [req.tenant_id]
    );
    const s = summaryRes.rows[0];

    const hourRes = await db.query(
      `SELECT EXTRACT(HOUR FROM timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')::int AS hour, COUNT(*)::int AS count
       FROM login_history WHERE tenant_id = $1
       GROUP BY hour ORDER BY hour ASC`,
      [req.tenant_id]
    );
    const hourlyData = Array.from({ length: 24 }, (_, h) => {
      const found = hourRes.rows.find((r) => r.hour === h);
      return found ? found.count : 0;
    });

    let features = [];
    try {
      const mlRes = await axios.get(`${ML_SERVICE_URL}/feature-importances`, {
        headers: ML_API_KEY ? { 'x-api-key': ML_API_KEY } : {},
        timeout: 6000,
      });
      features = (mlRes.data.features || []).map((f) => ({
        original: f.original,
        display: FEATURE_LABELS[f.original] || f.original,
        importance: f.importance,
      }));
    } catch (_err) {
      features = [];
    }

    return res.json({
      total: s.total,
      labels: { allow: s.allow, failed: s.failed, block: s.block, otp: s.otp },
      hourlyData,
      features,
    });
  } catch (err) {
    console.error('getDataStats error:', err.message);
    return res.status(500).json({ message: 'Không tải được thống kê dữ liệu.' });
  }
};

const getRecentEvents = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT id, username, ip_ciphertext, ip_encrypted_data_key, ip_iv, country, risk_score, decision, reason, timestamp
       FROM login_history
       WHERE tenant_id = $1
       ORDER BY timestamp DESC
       LIMIT 50`,
      [req.tenant_id]
    );
    const events = result.rows.map((row) => ({
      id: row.id,
      username: row.username,
      ip: decrypt(row.ip_ciphertext, row.ip_encrypted_data_key, row.ip_iv) || 'Không giải mã được',
      country: row.country || 'Unknown',
      risk_score: Number(row.risk_score),
      decision: row.decision,
      reason: row.reason || '',
      timestamp: row.timestamp,
    }));
    return res.json(events);
  } catch (err) {
    console.error('getRecentEvents error:', err.message);
    return res.status(500).json({ message: 'Không tải được lịch sử đăng nhập.' });
  }
};

const getEncryptionSamples = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT id, username, ip_ciphertext, ip_encrypted_data_key, ip_iv, ip_blind_index,
              country, risk_score, decision, integrity_hash, timestamp
       FROM login_history
       WHERE tenant_id = $1
       ORDER BY timestamp DESC
       LIMIT 10`,
      [req.tenant_id]
    );

    const rows = result.rows.map((row) => {
      const decryptedIp = decrypt(row.ip_ciphertext, row.ip_encrypted_data_key, row.ip_iv);
      const expectedHash = signLogRecord({
        tenantId: req.tenant_id,
        username: row.username,
        ipBlindIndex: row.ip_blind_index,
        country: row.country,
        riskScore: Number(row.risk_score),
        decision: row.decision,
        timestampIso: new Date(row.timestamp).toISOString(),
      });
      const verified = Boolean(row.integrity_hash && row.integrity_hash === expectedHash);
      return {
        id: row.id,
        username: row.username,
        decision: row.decision,
        timestamp: row.timestamp,
        stored: {
          ip_ciphertext: `${String(row.ip_ciphertext || '').slice(0, 32)}...`,
          ip_encrypted_data_key: `${String(row.ip_encrypted_data_key || '').slice(0, 32)}...`,
          ip_iv: row.ip_iv,
          ip_blind_index: row.ip_blind_index,
          integrity_hash: row.integrity_hash,
        },
        decrypted_ip: decryptedIp,
        integrity_valid: verified,
      };
    });

    return res.json({ algorithm: 'AES-256-GCM + RSA-OAEP (SHA-256) + HMAC-SHA256 Blind Index', rows });
  } catch (err) {
    console.error('getEncryptionSamples error:', err.message);
    return res.status(500).json({ message: 'Không tải được mẫu mã hóa.' });
  }
};

const getDatasetStats = async (_req, res) => {
  try {
    const mlRes = await axios.get(`${ML_SERVICE_URL}/dataset-stats`, {
      headers: ML_API_KEY ? { 'x-api-key': ML_API_KEY } : {},
      timeout: 10000,
    });
    return res.json(mlRes.data);
  } catch (err) {
    return res.status(503).json({ message: 'Chưa kết nối được dịch vụ ML hoặc chưa có file CSV.' });
  }
};

const getDatasetHistogram = async (_req, res) => {
  try {
    const mlRes = await axios.get(`${ML_SERVICE_URL}/dataset-histogram`, {
      headers: ML_API_KEY ? { 'x-api-key': ML_API_KEY } : {},
      timeout: 10000,
    });
    return res.json(mlRes.data);
  } catch (_err) {
    return res.json({});
  }
};

const getDatasetSample = async (_req, res) => {
  try {
    const mlRes = await axios.get(`${ML_SERVICE_URL}/dataset-sample`, {
      headers: ML_API_KEY ? { 'x-api-key': ML_API_KEY } : {},
      timeout: 10000,
    });
    return res.json(mlRes.data);
  } catch (_err) {
    return res.json([]);
  }
};

const getTrainingHistory = async (_req, res) => {
  try {
    const result = await db.query('SELECT * FROM training_history ORDER BY created_at DESC LIMIT 100');
    return res.json(result.rows);
  } catch (err) {
    console.error('getTrainingHistory error:', err.message);
    return res.status(500).json({ message: 'Không tải được lịch sử huấn luyện.' });
  }
};

const saveTrainingResult = async (req, res) => {
  const {
    run_id,
    model_name,
    dataset_name,
    num_samples,
    threshold,
    precision_score,
    recall_score,
    f1_score,
    accuracy,
    pr_auc,
    roc_auc,
    fn_rate,
    fp_rate,
    is_selected,
    train_time_seconds,
  } = req.body || {};

  if (!model_name) return res.status(400).json({ message: 'Thiếu model_name.' });

  try {
    await db.query(
      `INSERT INTO training_history
        (run_id, model_name, dataset_name, num_samples, threshold, precision_score, recall_score, f1_score, accuracy, pr_auc, roc_auc, fn_rate, fp_rate, is_selected, train_time_seconds)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [
        run_id || null,
        model_name,
        dataset_name || null,
        num_samples || null,
        threshold ?? null,
        precision_score ?? null,
        recall_score ?? null,
        f1_score ?? null,
        accuracy ?? null,
        pr_auc ?? null,
        roc_auc ?? null,
        fn_rate ?? null,
        fp_rate ?? null,
        Boolean(is_selected),
        train_time_seconds ?? null,
      ]
    );
    return res.json({ success: true });
  } catch (err) {
    console.error('saveTrainingResult error:', err.message);
    return res.status(500).json({ message: 'Không lưu được kết quả huấn luyện.' });
  }
};

const getConfig = async (req, res) => {
  const config = await getTenantConfig(req.tenant_id);
  const auditRes = await db.query(
    `SELECT actor_username, setting_key, old_value, new_value, created_at
     FROM config_audit_logs
     WHERE tenant_id = $1
     ORDER BY created_at DESC LIMIT 20`,
    [req.tenant_id]
  );
  return res.json({ config, audit_logs: auditRes.rows });
};

const updateConfig = async (req, res) => {
  const allowedKeys = [
    'low_risk_threshold',
    'high_risk_threshold',
    'max_attempts_user',
    'max_attempts_ip',
    'otp_ttl_minutes',
    'otp_max_attempts',
    'otp_max_resends',
    'concurrent_window_minutes',
  ];

  const current = await getTenantConfig(req.tenant_id);
  const updates = {};
  for (const key of allowedKeys) {
    if (req.body[key] === undefined) continue;
    const val = parseInt(req.body[key], 10);
    if (Number.isNaN(val) || val < 1) {
      return res.status(400).json({ message: `Gia tri ${key} khong hop le.` });
    }
    updates[key] = val;
  }

  const nextLow = updates.low_risk_threshold ?? current.low_risk_threshold;
  const nextHigh = updates.high_risk_threshold ?? current.high_risk_threshold;
  if (nextLow >= nextHigh || nextHigh > 100) {
    return res.status(400).json({ message: 'Ngưỡng rủi ro phải thỏa mãn 1 ≤ ngưỡng thấp < ngưỡng cao ≤ 100.' });
  }

  try {
    const merged = { ...current, ...updates };
    await db.query(
      `INSERT INTO system_config
        (tenant_id, low_risk_threshold, high_risk_threshold, max_attempts_user, max_attempts_ip,
         otp_ttl_minutes, otp_max_attempts, otp_max_resends, concurrent_window_minutes, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
       ON CONFLICT (tenant_id) DO UPDATE SET
         low_risk_threshold = EXCLUDED.low_risk_threshold,
         high_risk_threshold = EXCLUDED.high_risk_threshold,
         max_attempts_user = EXCLUDED.max_attempts_user,
         max_attempts_ip = EXCLUDED.max_attempts_ip,
         otp_ttl_minutes = EXCLUDED.otp_ttl_minutes,
         otp_max_attempts = EXCLUDED.otp_max_attempts,
         otp_max_resends = EXCLUDED.otp_max_resends,
         concurrent_window_minutes = EXCLUDED.concurrent_window_minutes,
         updated_at = NOW()`,
      [
        req.tenant_id,
        merged.low_risk_threshold,
        merged.high_risk_threshold,
        merged.max_attempts_user,
        merged.max_attempts_ip,
        merged.otp_ttl_minutes,
        merged.otp_max_attempts,
        merged.otp_max_resends,
        merged.concurrent_window_minutes,
      ]
    );

    for (const [key, newVal] of Object.entries(updates)) {
      if (String(current[key]) === String(newVal)) continue;
      await db.query(
        `INSERT INTO config_audit_logs (tenant_id, actor_user_id, actor_username, setting_key, old_value, new_value)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [req.tenant_id, req.user.id, req.user.username, key, String(current[key]), String(newVal)]
      );
    }

    return res.json({ success: true, config: merged });
  } catch (err) {
    console.error('updateConfig error:', err.message);
    return res.status(500).json({ message: 'Không cập nhật được cấu hình.' });
  }
};

const getMe = async (req, res) => {
  return res.json({
    id: req.user.id,
    username: req.user.username,
    role: req.user.role,
    tenant_id: req.tenant_id,
    tenant_name: req.tenant_name,
  });
};


const { BUSINESS_ROLES } = require('../middlewares/authMiddleware');

const listTenantUsers = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT id, username, role, is_active, created_at
       FROM users
       WHERE tenant_id = $1
       ORDER BY created_at DESC`,
      [req.tenant_id]
    );
    return res.json(result.rows);
  } catch (err) {
    console.error('listTenantUsers error:', err.message);
    return res.status(500).json({ message: 'Không tải được danh sách tài khoản.' });
  }
};

const updateTenantUserRole = async (req, res) => {
  const { id } = req.params;
  const nextRole = String((req.body && req.body.role) || '').toUpperCase();
  if (!BUSINESS_ROLES.has(nextRole)) {
    return res.status(400).json({ message: 'Chỉ được phân vai trò nghiệp vụ: EMPLOYEE, HR, PM, LEADER, BGD.' });
  }
  if (String(id) === String(req.user.id)) {
    return res.status(400).json({ message: 'Không thể tự thay đổi vai trò của chính mình.' });
  }
  try {
    const target = await db.query(
      'SELECT id, username, role FROM users WHERE id = $1 AND tenant_id = $2',
      [id, req.tenant_id]
    );
    if (target.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy tài khoản trong tổ chức này.' });
    }
    const currentRole = String(target.rows[0].role).toUpperCase();
    if (currentRole === 'SUPER_ADMIN' || currentRole === 'TENANT_ADMIN') {
      return res.status(403).json({ message: 'Không được thay đổi vai trò quản trị hệ thống tại đây.' });
    }
    await db.query(
      'UPDATE users SET role = $1 WHERE id = $2 AND tenant_id = $3',
      [nextRole, id, req.tenant_id]
    );
    await db.query(
      `INSERT INTO config_audit_logs (tenant_id, actor_user_id, actor_username, setting_key, old_value, new_value)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.tenant_id, req.user.id, req.user.username, `user_role:${target.rows[0].username}`, currentRole, nextRole]
    );
    return res.json({ success: true, username: target.rows[0].username, role: nextRole });
  } catch (err) {
    console.error('updateTenantUserRole error:', err.message);
    return res.status(500).json({ message: 'Không cập nhật được vai trò.' });
  }
};

module.exports = {
  getStats,
  getChartData,
  getTimeSeries,
  getCountries,
  blockIP,
  getBlockedIPs,
  unblockIP,
  getDataStats,
  getRecentEvents,
  getEncryptionSamples,
  getDatasetStats,
  getDatasetHistogram,
  getDatasetSample,
  getTrainingHistory,
  saveTrainingResult,
  getConfig,
  updateConfig,
  getMe,
  listTenantUsers,
  updateTenantUserRole,
};
