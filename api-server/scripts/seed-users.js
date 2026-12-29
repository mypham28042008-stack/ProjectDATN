const bcrypt = require('bcryptjs');
const db = require('../src/database/db');
const { encrypt } = require('../src/utils/encryption');

const SEED_ACCOUNTS = [
  { tenantCode: 'tenant_a', username: 'platform_admin', role: 'SUPER_ADMIN', email: 'platform.owner@example.com' },
  { tenantCode: 'tenant_a', username: 'admin', role: 'SUPER_ADMIN', email: 'admin.demo@example.com' },
  { tenantCode: 'tenant_a', username: 'tenant_a_admin', role: 'TENANT_ADMIN', email: 'security.hrm@example.com' },
  { tenantCode: 'tenant_a', username: 'hr_admin', role: 'HR', email: 'hr.demo@example.com' },
  { tenantCode: 'tenant_a', username: 'nhanvien_01', role: 'EMPLOYEE', email: 'emp01.demo@example.com' },
  { tenantCode: 'tenant_b', username: 'portal_admin', role: 'TENANT_ADMIN', email: 'portal.admin@example.com' },
  { tenantCode: 'tenant_b', username: 'portal_user', role: 'EMPLOYEE', email: 'portal.user@example.com' },
];

const run = async () => {
  const password = process.env.SEED_PASSWORD || 'Demo@123456';
  const hash = await bcrypt.hash(password, 10);

  for (const acc of SEED_ACCOUNTS) {
    const tRes = await db.query('SELECT id FROM tenants WHERE code = $1', [acc.tenantCode]);
    if (tRes.rows.length === 0) continue;
    const tenantId = tRes.rows[0].id;
    const encEmail = encrypt(acc.email);

    await db.query(
      `INSERT INTO users
        (tenant_id, username, password_hash, role, email_ciphertext, email_encrypted_data_key, email_iv, email_blind_index)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (tenant_id, username)
       DO UPDATE SET role = EXCLUDED.role`,
      [tenantId, acc.username, hash, acc.role, encEmail.ciphertext, encEmail.encryptedDataKey, encEmail.iv, encEmail.blindIndex]
    );
  }

  console.log(`Seed completed. Default password: ${password}`);
  process.exit(0);
};

run().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
