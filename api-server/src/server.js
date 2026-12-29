const http = require('http');
const express = require('express');
const cors = require('cors');
const { HOST, PORT, ALLOWED_ORIGINS } = require('./config/env');
const db = require('./database/db');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const platformRoutes = require('./routes/platformRoutes');
const adminController = require('./controllers/adminController');
const { verifyInternalMlKey } = require('./middlewares/tenantMiddleware');
const { inspectRequest } = require('./utils/securityChecks');
const { initWebSocket } = require('./websocket');

const app = express();
app.set('trust proxy', true);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || ALLOWED_ORIGINS.length === 0 || ALLOWED_ORIGINS.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin not allowed by CORS'));
  },
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));
app.use(inspectRequest);

// ─── Route KHÔNG qua verifyTenant → đặt TRƯỚC app.use('/api', ...) ───
app.post(
  '/api/internal/training-result',
  verifyInternalMlKey,
  adminController.saveTrainingResult
);

app.get('/api/health', async (_req, res) => {
  try {
    const result = await db.query('SELECT NOW() AS db_time');
    return res.json({ status: 'OK', database_time: result.rows[0].db_time });
  } catch (err) {
    return res.status(503).json({ status: 'ERROR', message: err.message });
  }
});

// ─── Router nghiệp vụ (đều có verifyTenant) ───
app.use('/api', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/platform', platformRoutes);

const server = http.createServer(app);
initWebSocket(server);

const ensureSchema = async () => {
  try {
    await db.query(`
      ALTER TABLE training_history
        ADD COLUMN IF NOT EXISTS roc_auc NUMERIC(6,4),
        ADD COLUMN IF NOT EXISTS fn_rate NUMERIC(6,4),
        ADD COLUMN IF NOT EXISTS fp_rate NUMERIC(6,4),
        ADD COLUMN IF NOT EXISTS is_selected BOOLEAN NOT NULL DEFAULT FALSE
    `);
  } catch (err) {
    console.error('Schema check warning:', err.message);
  }
};

ensureSchema().finally(() => {
  server.listen(PORT, HOST, () => {
    console.log(`API Server listening at http://${HOST}:${PORT}`);
    console.log(`WebSocket Server listening at ws://${HOST}:${PORT}`);
  });
});