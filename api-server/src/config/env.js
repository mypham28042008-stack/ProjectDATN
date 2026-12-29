const crypto = require('crypto');
require('dotenv').config();

const ensureSecret = (name) => {
  const value = process.env[name];
  if (value && value.trim().length >= 16) return value.trim();
  const generated = crypto.randomBytes(32).toString('hex');
  console.warn(`WARNING: ${name} is missing or too short. Using ephemeral runtime key.`);
  return generated;
};

module.exports = {
  HOST: process.env.HOST || '0.0.0.0',
  PORT: parseInt(process.env.PORT || '3000', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
  ML_SERVICE_URL: (process.env.ML_SERVICE_URL || 'http://localhost:8000').replace(/\/$/, ''),
  JWT_SECRET: ensureSecret('JWT_SECRET'),
  BLIND_INDEX_SECRET: ensureSecret('BLIND_INDEX_SECRET'),
  LOG_INTEGRITY_SECRET: ensureSecret('LOG_INTEGRITY_SECRET'),
  ML_API_KEY: process.env.ML_API_KEY || '',
  ALLOWED_ORIGINS: (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};
