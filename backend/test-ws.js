// Quick WebSocket test script
const { io } = require('socket.io-client');

// Get token from command line
const token = process.argv[2];
if (!token) {
  console.log('Usage: node test-ws.js <JWT_TOKEN>');
  process.exit(1);
}

console.log('[TEST] Connecting to WebSocket...');

const socket = io('http://localhost:8000/notifications', {
  auth: { token },
  transports: ['websocket'],
});

socket.on('connect', () => {
  console.log('[TEST] ✅ Connected! Socket ID:', socket.id);
  console.log('[TEST] Waiting for notifications... (trigger one from another terminal)');
});

socket.on('notification', (data) => {
  console.log('[TEST] 🔔 REAL-TIME NOTIFICATION RECEIVED:');
  console.log(JSON.stringify(data, null, 2));
});

socket.on('connect_error', (err) => {
  console.log('[TEST] ❌ Connection error:', err.message);
  process.exit(1);
});

socket.on('disconnect', (reason) => {
  console.log('[TEST] Disconnected:', reason);
});

// Auto-exit after 30 seconds
setTimeout(() => {
  console.log('[TEST] Timeout, closing...');
  socket.close();
  process.exit(0);
}, 30000);
