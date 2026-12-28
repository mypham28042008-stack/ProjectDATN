const express = require('express');
const http = require('http');
const cors = require('cors');
require('dotenv').config();

const db = require('./database/db');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { initWebSocket } = require('./websocket');

const app = express();
app.set('trust proxy', true);
const server = http.createServer(app);

initWebSocket(server);

app.use(cors());
app.use(express.json());

app.use('/api', authRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/health', async (req, res) => {
    try {
        const result = await db.query('SELECT NOW()');
        res.json({ status: 'OK', message: 'Hệ thống đang chạy tốt!', database_time: result.rows[0].now });
    } catch (error) {
        res.status(500).json({ status: 'ERROR', message: error.message });
    }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`🚀 API Server đang chạy tại http://localhost:${PORT}`);
    console.log(`🔌 WebSocket Server đang chạy tại ws://localhost:${PORT}`);
});