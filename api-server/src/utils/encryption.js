const crypto = require('crypto');
const { BLIND_INDEX_SECRET, LOG_INTEGRITY_SECRET } = require('../config/env');

let publicKey = (process.env.RSA_PUBLIC_KEY || '').replace(/\\n/g, '\n').replace(/\n/g, '\n').trim();
let privateKey = (process.env.RSA_PRIVATE_KEY || '').replace(/\\n/g, '\n').replace(/\n/g, '\n').trim();

if (!publicKey || !privateKey) {
  const pair = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  publicKey = pair.publicKey;
  privateKey = pair.privateKey;
  console.warn('WARNING: RSA keys missing in .env. Generated temporary RSA-2048 pair (run npm run gen-keys for persistent keys).');
}

const createBlindIndex = (text) => {
  if (!text) return null;
  return crypto
    .createHmac('sha256', BLIND_INDEX_SECRET)
    .update(String(text).trim().toLowerCase())
    .digest('hex');
};

const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');

const signLogRecord = ({ tenantId, username, ipBlindIndex, country, riskScore, decision, timestampIso }) => {
  const payload = [tenantId, username, ipBlindIndex || '', country || '', String(riskScore), decision, timestampIso].join('|');
  return crypto.createHmac('sha256', LOG_INTEGRITY_SECRET).update(payload).digest('hex');
};

const encrypt = (text) => {
  if (!text) return null;
  const plain = String(text);
  const dataKey = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv('aes-256-gcm', dataKey, iv);
  let ciphertext = cipher.update(plain, 'utf8', 'hex');
  ciphertext += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  const encryptedDataKey = crypto
    .publicEncrypt(
      { key: publicKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
      dataKey
    )
    .toString('base64');

  return {
    ciphertext: `${ciphertext}:${authTag}`,
    encryptedDataKey,
    iv: iv.toString('hex'),
    blindIndex: createBlindIndex(plain),
  };
};

const decrypt = (ciphertextWithTag, encryptedDataKeyBase64, ivHex) => {
  if (!ciphertextWithTag || !encryptedDataKeyBase64 || !ivHex) return null;
  try {
    const [ciphertext, authTagHex] = ciphertextWithTag.split(':');
    if (!ciphertext || !authTagHex) return null;

    const dataKey = crypto.privateDecrypt(
      { key: privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
      Buffer.from(encryptedDataKeyBase64, 'base64')
    );

    const decipher = crypto.createDecipheriv('aes-256-gcm', dataKey, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

    let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (err) {
    console.error('Decrypt failed:', err.message);
    return null;
  }
};

module.exports = {
  encrypt,
  decrypt,
  createBlindIndex,
  sha256,
  signLogRecord,
};
