const crypto = require('crypto');

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const esc = (pem) => pem.trim().replace(/\n/g, '\\n');

console.log(`JWT_SECRET=${crypto.randomBytes(32).toString('hex')}`);
console.log(`BLIND_INDEX_SECRET=${crypto.randomBytes(32).toString('hex')}`);
console.log(`LOG_INTEGRITY_SECRET=${crypto.randomBytes(32).toString('hex')}`);
console.log(`ML_API_KEY=${crypto.randomBytes(24).toString('hex')}`);
console.log(`RSA_PUBLIC_KEY="${esc(publicKey)}"`);
console.log(`RSA_PRIVATE_KEY="${esc(privateKey)}"`);
