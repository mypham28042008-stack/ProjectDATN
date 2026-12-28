const WebSocket = require('ws');

let wss = null;
const clients = new Set();

const initWebSocket = (server) => {
    wss = new WebSocket.Server({ server });
    
    wss.on('connection', (ws) => {
        console.log('🟢 WebSocket client connected');
        clients.add(ws);

        ws.on('close', () => {
            console.log('🔴 WebSocket client disconnected');
            clients.delete(ws);
        });
    });
};

const broadcast = (data) => {
    const message = JSON.stringify(data);
    clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
};

module.exports = { initWebSocket, broadcast };