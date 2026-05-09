// Real-time chat WebSocket test
const { io } = require('socket.io-client');

const [,, token1, token2, conversationId] = process.argv;
if (!token1 || !token2 || !conversationId) {
  console.log('Usage: node test-chat.js <TOKEN_JOHN> <TOKEN_ALICE> <CONV_ID>');
  process.exit(1);
}

// Connect John
const john = io('http://localhost:8000/chat', { auth: { token: token1 }, transports: ['websocket'] });
// Connect Alice
const alice = io('http://localhost:8000/chat', { auth: { token: token2 }, transports: ['websocket'] });

let step = 0;

john.on('connect', () => {
  console.log('[John] ✅ Connected');
  john.emit('joinConversation', { conversationId });
});

alice.on('connect', () => {
  console.log('[Alice] ✅ Connected');
  alice.emit('joinConversation', { conversationId });

  // Wait for both to join, then start chat
  setTimeout(() => {
    console.log('\n--- Real-time Chat Test ---');

    // John sends a message
    john.emit('sendMessage', { conversationId, content: 'Hey Alice! This is via WebSocket 🚀' });
  }, 500);
});

// Listen for messages
john.on('newMessage', (msg) => {
  console.log(`[John sees] ${msg.users.first_last_name}: ${msg.content}`);
  step++;
  if (step === 2) finishTest();
});

alice.on('newMessage', (msg) => {
  console.log(`[Alice sees] ${msg.users.first_last_name}: ${msg.content}`);
  step++;

  // Alice replies after seeing John's message
  if (msg.content.includes('WebSocket')) {
    // Test typing indicator first
    alice.emit('typingStart', { conversationId });
    setTimeout(() => {
      alice.emit('typingStop', { conversationId });
      alice.emit('sendMessage', { conversationId, content: 'Works perfectly! Real-time! 🎉' });
    }, 500);
  }

  if (step === 2) finishTest();
});

// Listen for typing
john.on('userTyping', (data) => {
  console.log(`[John sees] Someone is typing...`);
});
john.on('userStoppedTyping', (data) => {
  console.log(`[John sees] Stopped typing`);
});

// Listen for online status
john.on('userOnline', (data) => {
  // skip logging for cleanliness
});

function finishTest() {
  setTimeout(() => {
    console.log('\n✅ Real-time chat test complete!');
    john.close();
    alice.close();
    process.exit(0);
  }, 1000);
}

setTimeout(() => { john.close(); alice.close(); process.exit(0); }, 10000);
