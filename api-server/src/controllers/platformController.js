const crypto = require('crypto');
const db = require('../database/db');
const { sha256 } = require('../utils/encryption');

const listTenants = async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT t.id, t.code, t.name, t.type, t.is_active, t.created_at,
              (SELECT COUNT(*)::int FROM users u WHERE u.tenant_id = t.id) AS user_count,
              (SELECT COUNT(*)::int FROM login_history l WHERE l.tenant_id = t.id) AS login_count
       FROM tenants t
       ORDER BY t.created_at ASC`
    );
    return res.json(result.rows);
  } catch (err) {
    console.error('listTenants error:', err.message);
    return res.status(500).json({ message: 'Không tải được danh sách khách hàng.' });
  }
};

const createTenant = async (req, res) => {
  const { code, name, type = 1 } = req.body || {};
  if (!code || !name) {
    return res.status(400).json({ message: 'Vui lòng nhập mã (code) và tên tổ chức.' });
  }

  const cleanCode = String(code).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  const rawApiKey = `ak_${cleanCode}_${crypto.randomBytes(16).toString('hex')}`;

  try {
    const inserted = await db.query(
      `INSERT INTO tenants (code, name, api_key_hash, type)
       VALUES ($1, $2, $3, $4)
       RETURNING id, code, name, type, is_active, created_at`,
      [cleanCode, String(name).trim(), sha256(rawApiKey), Number(type) || 1]
    );
    await db.query(
      'INSERT INTO system_config (tenant_id) VALUES ($1) ON CONFLICT (tenant_id) DO NOTHING',
      [inserted.rows[0].id]
    );
    return res.status(201).json({
      success: true,
      tenant: inserted.rows[0],
      api_key: rawApiKey,
      note: 'Khóa API chỉ hiển thị một lần duy nhất. Hãy gửi an toàn cho khách hàng.',
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ message: 'Mã tổ chức đã tồn tại.' });
    }
    console.error('createTenant error:', err.message);
    return res.status(500).json({ message: 'Không tạo được tổ chức mới.' });
  }
};

const toggleTenantStatus = async (req, res) => {
  const { id } = req.params;
  const { is_active } = req.body || {};
  try {
    const updated = await db.query(
      'UPDATE tenants SET is_active = $1 WHERE id = $2 RETURNING id, code, name, is_active',
      [Boolean(is_active), id]
    );
    if (updated.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy tổ chức.' });
    }
    return res.json({ success: true, tenant: updated.rows[0] });
  } catch (err) {
    console.error('toggleTenantStatus error:', err.message);
    return res.status(500).json({ message: 'Không cập nhật được trạng thái.' });
  }
};

const rotateApiKey = async (req, res) => {
  const { id } = req.params;
  try {
    const found = await db.query('SELECT id, code FROM tenants WHERE id = $1', [id]);
    if (found.rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy tổ chức.' });
    }
    const newKey = `ak_${found.rows[0].code}_${crypto.randomBytes(16).toString('hex')}`;
    await db.query('UPDATE tenants SET api_key_hash = $1 WHERE id = $2', [sha256(newKey), id]);
    return res.json({
      success: true,
      api_key: newKey,
      note: 'Khóa cũ đã bị vô hiệu hóa ngay lập tức.',
    });
  } catch (err) {
    console.error('rotateApiKey error:', err.message);
    return res.status(500).json({ message: 'Không xoay vòng được khóa API.' });
  }
};

module.exports = { listTenants, createTenant, toggleTenantStatus, rotateApiKey };
