const crypto = require('crypto');
const axios = require('axios');
const bcrypt = require('bcryptjs');
const geoip = require('geoip-lite');
const jwt = require('jsonwebtoken');
const db = require('../database/db');
const { JWT_SECRET, ML_SERVICE_URL, ML_API_KEY, NODE_ENV } = require('../config/env');
const { encrypt, decrypt, createBlindIndex, sha256, signLogRecord } = require('../utils/encryption');
const { sendOtpEmail } = require('../utils/mailer');
const { getClientIp } = require('../utils/securityChecks');
const { getTenantConfig } = require('../utils/tenantConfig');
const { TENANT_ADMIN_ROLES } = require('../middlewares/authMiddleware');
const { broadcast } = require('../websocket');

const ACCESS_TOKEN_TTL_SECONDS = 3600;
const REFRESH_TOKEN_TTL_DAYS = 7;
const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{4,32}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_POLICY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

const lookupIP = (ip) => {
  if (
    ip.startsWith('127.') ||
    ip.startsWith('10.') ||
    ip.startsWith('172.16.') ||
    ip.startsWith('192.168.') ||
    ip === '::1' ||
    ip === 'localhost'
  ) {
    return { country: 'VN', asn: 0 };
  }
  const geo = geoip.lookup(ip);
  return { country: (geo && geo.country) || 'Unknown', asn: 0 };
};

const checkRateLimit = async (tenantId, type, identifier) => {
  const result = await db.query(
    'SELECT count, block_level, blocked_until FROM failed_attempts WHERE tenant_id = $1 AND type = $2 AND identifier = $3',
    [tenantId, type, identifier]
  );
  if (result.rows.length === 0) return { blocked: false };
  const record = result.rows[0];
  if (record.block_level >= 99) return { blocked: true, remaining: 'vĩnh viễn' };
  if (record.blocked_until && new Date(record.blocked_until) > new Date()) {
    const remaining = Math.ceil((new Date(record.blocked_until) - new Date()) / 60000);
    return { blocked: true, remaining: `${remaining} phút` };
  }
  if (record.blocked_until && new Date(record.blocked_until) <= new Date()) {
    await db.query(
      'DELETE FROM failed_attempts WHERE tenant_id = $1 AND type = $2 AND identifier = $3',
      [tenantId, type, identifier]
    );
  }
  return { blocked: false };
};

const recordFailedAttempt = async (tenantId, type, identifier, maxAttempts) => {
  const result = await db.query(
    'SELECT count, block_level FROM failed_attempts WHERE tenant_id = $1 AND type = $2 AND identifier = $3',
    [tenantId, type, identifier]
  );
  if (result.rows.length === 0) {
    await db.query(
      'INSERT INTO failed_attempts (tenant_id, type, identifier, count, block_level) VALUES ($1, $2, $3, 1, 0)',
      [tenantId, type, identifier]
    );
    return;
  }
  const record = result.rows[0];
  const newCount = record.count + 1;
  let newBlockLevel = record.block_level;
  let blockUntil = null;
  if (newCount % maxAttempts === 0) {
    newBlockLevel += 1;
    const minutesMap = { 1: 5, 2: 15, 3: 30 };
    const blockMinutes = minutesMap[newBlockLevel] || 60 * 24;
    blockUntil = new Date(Date.now() + blockMinutes * 60000);
  }
  await db.query(
    'UPDATE failed_attempts SET count = $1, block_level = $2, blocked_until = $3 WHERE tenant_id = $4 AND type = $5 AND identifier = $6',
    [newCount, newBlockLevel, blockUntil, tenantId, type, identifier]
  );
};

const writeLoginLog = async ({ tenantId, userId = null, username, ip, country, asn = 0, userAgent, riskScore, decision, reason = null }) => {
  const encryptedIp = encrypt(ip);
  const encryptedUa = encrypt(userAgent || 'Unknown');
  const now = new Date();
  const timestampIso = now.toISOString();
  const integrityHash = signLogRecord({
    tenantId,
    username,
    ipBlindIndex: encryptedIp.blindIndex,
    country,
    riskScore,
    decision,
    timestampIso,
  });
  await db.query(
    `INSERT INTO login_history
      (tenant_id, user_id, username, ip_ciphertext, ip_encrypted_data_key, ip_iv, ip_blind_index,
       user_agent_ciphertext, user_agent_encrypted_data_key, user_agent_iv,
       country, asn, user_agent, risk_score, decision, reason, integrity_hash, timestamp)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
    [
      tenantId,
      userId,
      username,
      encryptedIp.ciphertext,
      encryptedIp.encryptedDataKey,
      encryptedIp.iv,
      encryptedIp.blindIndex,
      encryptedUa.ciphertext,
      encryptedUa.encryptedDataKey,
      encryptedUa.iv,
      country,
      asn,
      userAgent || 'Unknown',
      riskScore,
      decision,
      reason,
      integrityHash,
      now,
    ]
  );
  broadcast(tenantId, {
    type: 'login_event',
    data: {
      username,
      ip,
      country,
      risk_score: riskScore,
      decision,
      reason,
      timestamp: timestampIso,
    },
  });
};

const issueSession = async ({ user, tenantId, ip, userAgent }) => {
  const accessToken = jwt.sign(
    { id: user.id, username: user.username, role: user.role, tenant_id: tenantId },
    JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_TTL_SECONDS }
  );
  const refreshToken = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000);
  await db.query(
    `INSERT INTO sessions (tenant_id, user_id, token_hash, refresh_token_hash, ip_blind_index, user_agent_hash, status, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE', $7)`,
    [tenantId, user.id, sha256(accessToken), sha256(refreshToken), createBlindIndex(ip), sha256(userAgent || ''), expiresAt]
  );
  return { token: accessToken, refresh_token: refreshToken, expires_in: ACCESS_TOKEN_TTL_SECONDS };
};

const checkConcurrentSessions = async (tenantId, username, currentIp, currentUa, windowMinutes) => {
  const result = await db.query(
    `SELECT ip_ciphertext, ip_encrypted_data_key, ip_iv, user_agent, timestamp
     FROM login_history
     WHERE tenant_id = $1 AND username = $2 AND decision = 'ALLOW'
     ORDER BY timestamp DESC LIMIT 10`,
    [tenantId, username]
  );
  const cutoff = Date.now() - windowMinutes * 60000;
  for (const row of result.rows) {
    if (new Date(row.timestamp).getTime() <= cutoff) continue;
    const pastIp = decrypt(row.ip_ciphertext, row.ip_encrypted_data_key, row.ip_iv);
    if ((pastIp && pastIp !== currentIp) || (row.user_agent && row.user_agent !== currentUa)) {
      return true;
    }
  }
  return false;
};

const issueOtpForUser = async ({ tenantId, user, config }) => {
  const otpCode = crypto.randomInt(100000, 999999).toString();
  const otpHash = sha256(otpCode);
  const expiresAt = new Date(Date.now() + config.otp_ttl_minutes * 60000);
  await db.query(
    `INSERT INTO otp_tokens (tenant_id, user_id, username, otp_hash, attempts, max_attempts, resend_count, expires_at)
     VALUES ($1, $2, $3, $4, 0, $5, 0, $6)`,
    [tenantId, user.id, user.username, otpHash, config.otp_max_attempts, expiresAt]
  );
  const email = decrypt(user.email_ciphertext, user.email_encrypted_data_key, user.email_iv);
  const delivery = await sendOtpEmail({
    to: email,
    username: user.username,
    otpCode,
    ttlMinutes: config.otp_ttl_minutes,
  });
  return {
    channel: delivery.channel,
    delivered: delivery.delivered,
    previewUrl: NODE_ENV !== 'production' ? delivery.previewUrl : null,
    expiresInSeconds: config.otp_ttl_minutes * 60,
  };
};

const login = async (req, res) => {
  const { username, password, client_type } = req.body || {};
  if (!username || !password || typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' });
  }
  const cleanUser = username.trim();
  if (!USERNAME_REGEX.test(cleanUser)) {
    return res.status(400).json({
      success: false,
      message: 'Tên đăng nhập gồm 4–32 ký tự không dấu, số hoặc dấu _ . - (không chứa khoảng trắng).',
    });
  }
  const tenantId = req.tenant_id;
  const clientIp = getClientIp(req);
  const clientUa = req.headers['user-agent'] || 'Unknown';
  const ipInfo = lookupIP(clientIp);
  try {
    const config = await getTenantConfig(tenantId);
    const ipLimit = await checkRateLimit(tenantId, 'IP', clientIp);
    if (ipLimit.blocked) {
      return res.status(429).json({ success: false, message: `Địa chỉ IP tạm khóa. Thử lại sau ${ipLimit.remaining}.` });
    }
    const userLimit = await checkRateLimit(tenantId, 'USERNAME', cleanUser);
    if (userLimit.blocked) {
      return res.status(429).json({ success: false, message: `Tài khoản tạm khóa. Thử lại sau ${userLimit.remaining}.` });
    }
    const userRes = await db.query(
      'SELECT * FROM users WHERE tenant_id = $1 AND username = $2 AND is_active = TRUE',
      [tenantId, cleanUser]
    );
    const user = userRes.rows[0];
    const passwordOk = user && user.password_hash.startsWith('$2')
      ? await bcrypt.compare(password, user.password_hash)
      : false;
    if (!user || !passwordOk) {
      await recordFailedAttempt(tenantId, 'IP', clientIp, config.max_attempts_ip);
      await recordFailedAttempt(tenantId, 'USERNAME', cleanUser, config.max_attempts_user);
      await writeLoginLog({
        tenantId,
        userId: user ? user.id : null,
        username: cleanUser,
        ip: clientIp,
        country: ipInfo.country,
        asn: ipInfo.asn,
        userAgent: clientUa,
        riskScore: 0,
        decision: 'FAILED',
        reason: 'Sai thông tin đăng nhập',
      });
      return res.status(401).json({ success: false, message: 'Tên đăng nhập hoặc mật khẩu không đúng.' });
    }

    if (client_type === 'admin' && !TENANT_ADMIN_ROLES.has(String(user.role || '').toUpperCase())) {
      await writeLoginLog({
        tenantId,
        userId: user.id,
        username: user.username,
        ip: clientIp,
        country: ipInfo.country,
        asn: ipInfo.asn,
        userAgent: clientUa,
        riskScore: 0,
        decision: 'BLOCK',
        reason: 'Tài khoản nghiệp vụ không có quyền truy cập cổng quản trị',
      });
      return res.status(403).json({
        success: false,
        message: 'Tài khoản nghiệp vụ (HRM/nhân viên) không có quyền truy cập cổng quản trị.',
      });
    }

    const suspiciousConcurrent = await checkConcurrentSessions(
      tenantId,
      user.username,
      clientIp,
      clientUa,
      config.concurrent_window_minutes
    );
    if (suspiciousConcurrent) {
      await writeLoginLog({
        tenantId,
        userId: user.id,
        username: user.username,
        ip: clientIp,
        country: ipInfo.country,
        asn: ipInfo.asn,
        userAgent: clientUa,
        riskScore: 100,
        decision: 'BLOCK',
        reason: 'Phát hiện phiên song song từ IP/thiết bị khác',
      });
      return res.status(403).json({
        success: false,
        message: 'Phát hiện đăng nhập từ thiết bị khác trong thời gian ngắn. Vui lòng thử lại sau.',
        risk_info: { risk_score: 100, decision: 'BLOCK' },
      });
    }

    const histRes = await db.query(
      `SELECT ip_ciphertext, ip_encrypted_data_key, ip_iv, country, user_agent, timestamp
       FROM login_history
       WHERE tenant_id = $1 AND username = $2 AND decision = 'ALLOW'
       ORDER BY timestamp DESC LIMIT 10`,
      [tenantId, user.username]
    );
    const failCountRes = await db.query(
      `SELECT COUNT(*)::int AS cnt FROM login_history
       WHERE tenant_id = $1 AND username = $2 AND decision = 'FAILED' AND timestamp >= NOW() - INTERVAL '1 hour'`,
      [tenantId, user.username]
    );
    const freqRes = await db.query(
      `SELECT COUNT(*)::int AS cnt FROM login_history
       WHERE tenant_id = $1 AND username = $2 AND decision = 'ALLOW' AND timestamp >= NOW() - INTERVAL '24 hours'`,
      [tenantId, user.username]
    );
    const userHistory = {
      ips: histRes.rows.map((r) => decrypt(r.ip_ciphertext, r.ip_encrypted_data_key, r.ip_iv)).filter(Boolean),
      countries: histRes.rows.map((r) => r.country),
      devices: histRes.rows.map((r) => r.user_agent),
      last_login: histRes.rows.length > 0 ? new Date(histRes.rows[0].timestamp).getTime() / 1000 : null,
      login_freq_24h: freqRes.rows[0].cnt,
      failed_attempts_1h: failCountRes.rows[0].cnt,
    };
    let riskData = { risk_score: 50, decision: 'REQUIRE_OTP' };
    let reason = 'Đánh giá rủi ro bằng mô hình ML';
    try {
      const mlRes = await axios.post(
        `${ML_SERVICE_URL}/predict`,
        {
          ip: clientIp,
          user_agent: clientUa,
          timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
          asn: ipInfo.asn,
          country: ipInfo.country,
          user_history: userHistory,
          low_threshold: config.low_risk_threshold,
          high_threshold: config.high_risk_threshold,
        },
        {
          timeout: 3000,
          headers: ML_API_KEY ? { 'x-api-key': ML_API_KEY } : {},
        }
      );
      riskData = mlRes.data;
    } catch (err) {
      console.error('ML service unavailable, using fallback:', err.message);
      reason = 'ML không phản hồi (áp dụng dự phòng OTP)';
    }
    const finalScore = Math.max(0, Math.min(100, Number(riskData.risk_score || 0)));
    const finalDecision = riskData.decision || 'REQUIRE_OTP';
    await writeLoginLog({
      tenantId,
      userId: user.id,
      username: user.username,
      ip: clientIp,
      country: ipInfo.country,
      asn: ipInfo.asn,
      userAgent: clientUa,
      riskScore: finalScore,
      decision: finalDecision,
      reason,
    });
    if (finalDecision === 'BLOCK') {
      return res.status(403).json({
        success: false,
        message: 'Hệ thống phát hiện rủi ro cao và đã tạm chặn lượt đăng nhập này.',
        risk_info: { risk_score: finalScore, decision: 'BLOCK' },
      });
    }
    if (finalDecision === 'REQUIRE_OTP') {
      const otpMeta = await issueOtpForUser({ tenantId, user, config });
      return res.status(200).json({
        success: true,
        require_otp: true,
        message: 'Cần xác minh mã OTP (6 chữ số) để hoàn tất đăng nhập.',
        otp_channel: otpMeta.channel,
        otp_expires_in: otpMeta.expiresInSeconds,
        dev_preview_url: otpMeta.previewUrl,
        risk_info: { risk_score: finalScore, decision: 'REQUIRE_OTP' },
      });
    }
    const session = await issueSession({ user, tenantId, ip: clientIp, userAgent: clientUa });
    return res.json({
      success: true,
      message: 'Đăng nhập thành công.',
      user: { id: user.id, username: user.username, role: user.role, tenant_code: req.tenant_code },
      ...session,
      risk_info: { risk_score: finalScore, decision: 'ALLOW' },
    });
  } catch (err) {
    console.error('Login error:', err.message);
    return res.status(500).json({ message: 'Lỗi hệ thống. Vui lòng thử lại sau.' });
  }
};

const verifyOTP = async (req, res) => {
  const { username, otp_code, client_type } = req.body || {};
  const cleanUser = String(username || '').trim();
  const cleanOtp = String(otp_code || '').trim();
  if (!cleanUser || !/^\d{6}$/.test(cleanOtp)) {
    return res.status(400).json({ message: 'Vui lòng nhập đúng mã OTP gồm 6 chữ số.' });
  }
  const tenantId = req.tenant_id;
  const clientIp = getClientIp(req);
  const clientUa = req.headers['user-agent'] || 'Unknown';
  const ipInfo = lookupIP(clientIp);
  try {
    const otpRes = await db.query(
      `SELECT * FROM otp_tokens
       WHERE tenant_id = $1 AND username = $2 AND consumed_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
      [tenantId, cleanUser]
    );
    if (otpRes.rows.length === 0) {
      return res.status(400).json({ message: 'Không tìm thấy mã OTP hợp lệ.' });
    }
    const record = otpRes.rows[0];
    if (record.attempts >= record.max_attempts) {
      return res.status(429).json({ message: 'Đã nhập sai OTP quá số lần cho phép. Vui lòng đăng nhập lại.' });
    }
    if (new Date(record.expires_at) < new Date()) {
      return res.status(401).json({ message: 'Mã OTP đã hết hạn. Vui lòng gửi lại mã mới.' });
    }
    if (record.otp_hash !== sha256(cleanOtp)) {
      await db.query('UPDATE otp_tokens SET attempts = attempts + 1 WHERE id = $1', [record.id]);
      return res.status(401).json({ message: 'Mã OTP không chính xác.' });
    }
    await db.query('UPDATE otp_tokens SET consumed_at = NOW() WHERE id = $1', [record.id]);
    const userRes = await db.query(
      'SELECT id, username, role FROM users WHERE tenant_id = $1 AND username = $2',
      [tenantId, cleanUser]
    );
    const user = userRes.rows[0];
    if (!user) return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
    if (client_type === 'admin' && !TENANT_ADMIN_ROLES.has(String(user.role || '').toUpperCase())) {
      return res.status(403).json({ message: 'Tài khoản nghiệp vụ không có quyền truy cập cổng quản trị.' });
    }
    await writeLoginLog({
      tenantId,
      userId: user.id,
      username: user.username,
      ip: clientIp,
      country: ipInfo.country,
      asn: ipInfo.asn,
      userAgent: clientUa,
      riskScore: 0,
      decision: 'ALLOW',
      reason: 'Xác thực OTP thành công',
    });
    const session = await issueSession({ user, tenantId, ip: clientIp, userAgent: clientUa });
    return res.json({
      success: true,
      message: 'Xác thực OTP thành công.',
      user: { id: user.id, username: user.username, role: user.role, tenant_code: req.tenant_code },
      ...session,
    });
  } catch (err) {
    console.error('verifyOTP error:', err.message);
    return res.status(500).json({ message: 'Lỗi hệ thống. Vui lòng thử lại sau.' });
  }
};

const resendOTP = async (req, res) => {
  const { username } = req.body || {};
  if (!username) return res.status(400).json({ message: 'Thiếu tên đăng nhập.' });
  const tenantId = req.tenant_id;
  try {
    const config = await getTenantConfig(tenantId);
    const lastRes = await db.query(
      `SELECT * FROM otp_tokens
       WHERE tenant_id = $1 AND username = $2 AND consumed_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
      [tenantId, String(username).trim()]
    );
    if (lastRes.rows.length === 0) {
      return res.status(400).json({ message: 'Không có yêu cầu OTP đang chờ.' });
    }
    const last = lastRes.rows[0];
    if (last.resend_count >= config.otp_max_resends) {
      return res.status(429).json({ message: 'Đã vượt quá số lần gửi lại OTP.' });
    }
    const userRes = await db.query(
      'SELECT * FROM users WHERE tenant_id = $1 AND username = $2',
      [tenantId, String(username).trim()]
    );
    if (userRes.rows.length === 0) return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
    const otpCode = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + config.otp_ttl_minutes * 60000);
    await db.query(
      `UPDATE otp_tokens
       SET otp_hash = $1, attempts = 0, resend_count = resend_count + 1, expires_at = $2
       WHERE id = $3`,
      [sha256(otpCode), expiresAt, last.id]
    );
    const user = userRes.rows[0];
    const email = decrypt(user.email_ciphertext, user.email_encrypted_data_key, user.email_iv);
    const delivery = await sendOtpEmail({
      to: email,
      username: user.username,
      otpCode,
      ttlMinutes: config.otp_ttl_minutes,
    });
    return res.json({
      success: true,
      message: 'Đã gửi lại mã OTP mới.',
      otp_channel: delivery.channel,
      otp_expires_in: config.otp_ttl_minutes * 60,
      dev_preview_url: NODE_ENV !== 'production' ? delivery.previewUrl : null,
    });
  } catch (err) {
    console.error('resendOTP error:', err.message);
    return res.status(500).json({ message: 'Lỗi hệ thống. Vui lòng thử lại sau.' });
  }
};

const refresh = async (req, res) => {
  const { refresh_token } = req.body || {};
  if (!refresh_token) return res.status(400).json({ message: 'Thiếu refresh_token.' });
  const tenantId = req.tenant_id;
  try {
    const resSession = await db.query(
      `SELECT s.*, u.username, u.role
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.refresh_token_hash = $1 AND s.tenant_id = $2 AND s.status = 'ACTIVE'`,
      [sha256(refresh_token), tenantId]
    );
    if (resSession.rows.length === 0) {
      return res.status(401).json({ message: 'Refresh token không hợp lệ.' });
    }
    const row = resSession.rows[0];
    const createdAt = new Date(row.created_at).getTime();
    if (Date.now() - createdAt > REFRESH_TOKEN_TTL_DAYS * 86400 * 1000) {
      await db.query("UPDATE sessions SET status = 'REVOKED', revoked_at = NOW() WHERE id = $1", [row.id]);
      return res.status(401).json({ message: 'Refresh token đã hết hạn.' });
    }
    await db.query("UPDATE sessions SET status = 'REVOKED', revoked_at = NOW() WHERE id = $1", [row.id]);
    const session = await issueSession({
      user: { id: row.user_id, username: row.username, role: row.role },
      tenantId,
      ip: getClientIp(req),
      userAgent: req.headers['user-agent'] || 'Unknown',
    });
    return res.json({ success: true, ...session });
  } catch (err) {
    console.error('refresh error:', err.message);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
};

const logout = async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (token) {
      await db.query(
        "UPDATE sessions SET status = 'REVOKED', revoked_at = NOW() WHERE token_hash = $1 AND tenant_id = $2",
        [sha256(token), req.tenant_id]
      );
    }
    return res.json({ success: true, message: 'Đã đăng xuất và thu hồi phiên.' });
  } catch (err) {
    console.error('logout error:', err.message);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
};

const register = async (req, res) => {
  const { username, password, email } = req.body || {};
  const tenantId = req.tenant_id;
  if (!username || !password || !email) {
    return res.status(400).json({ message: 'Vui lòng nhập đầy đủ tên đăng nhập, email và mật khẩu.' });
  }
  const cleanUser = String(username).trim();
  const cleanEmail = String(email).trim().toLowerCase();
  if (!USERNAME_REGEX.test(cleanUser)) {
    return res.status(400).json({
      message: 'Tên đăng nhập gồm 4–32 ký tự không dấu, số hoặc dấu _ . - (không chứa khoảng trắng).',
    });
  }
  if (!EMAIL_REGEX.test(cleanEmail)) {
    return res.status(400).json({ message: 'Định dạng email không hợp lệ (ví dụ: ten@congty.com).' });
  }
  if (!PASSWORD_POLICY_REGEX.test(String(password))) {
    return res.status(400).json({
      message: 'Mật khẩu tối thiểu 8 ký tự, gồm ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số.',
    });
  }
  try {
    const existsUser = await db.query(
      'SELECT id FROM users WHERE tenant_id = $1 AND username = $2',
      [tenantId, cleanUser]
    );
    if (existsUser.rows.length > 0) {
      return res.status(400).json({ message: 'Tên đăng nhập đã tồn tại trong tổ chức này.' });
    }
    const encryptedEmail = encrypt(cleanEmail);
    const existsEmail = await db.query(
      'SELECT id FROM users WHERE tenant_id = $1 AND email_blind_index = $2',
      [tenantId, encryptedEmail.blindIndex]
    );
    if (existsEmail.rows.length > 0) {
      return res.status(400).json({ message: 'Email đã được sử dụng trong tổ chức này.' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const inserted = await db.query(
      `INSERT INTO users
        (tenant_id, username, password_hash, role, email_ciphertext, email_encrypted_data_key, email_iv, email_blind_index)
       VALUES ($1,$2,$3,'EMPLOYEE',$4,$5,$6,$7)
       RETURNING id, username, role`,
      [
        tenantId,
        cleanUser,
        passwordHash,
        encryptedEmail.ciphertext,
        encryptedEmail.encryptedDataKey,
        encryptedEmail.iv,
        encryptedEmail.blindIndex,
      ]
    );
    return res.status(201).json({
      success: true,
      message: 'Đăng ký tài khoản thành công.',
      user: inserted.rows[0],
    });
  } catch (err) {
    console.error('register error:', err.message);
    return res.status(500).json({ message: 'Lỗi hệ thống. Vui lòng thử lại sau.' });
  }
};

module.exports = { login, register, verifyOTP, resendOTP, refresh, logout };
