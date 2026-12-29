const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('./config/env');

const clients = new Set();

const initWebSocket = (server) => {
  const wss = new WebSocket.Server({ server });

  wss.on('connection', (ws, req) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const token = url.searchParams.get('token');
      if (!token) {
        ws.close(4401, 'Missing token');
        return;
      }
      const decoded = jwt.verify(token, JWT_SECRET);
      ws.tenantId = decoded.tenant_id;
      ws.userRole = String(decoded.role || '').toUpperCase();
      clients.add(ws);
    } catch (_err) {
      ws.close(4403, 'Invalid token');
      return;
    }

    ws.on('close', () => {
      clients.delete(ws);
    });
  });
};

const broadcast = (tenantId, payload) => {
  const message = JSON.stringify(payload);
  clients.forEach((client) => {
    if (
      client.readyState === WebSocket.OPEN &&
      String(client.tenantId) === String(tenantId)
    ) {
      client.send(message);
    }
  });
};

module.exports = { initWebSocket, broadcast };
