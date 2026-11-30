const WebSocket = require('ws');

function testMatchmaking() {
  return new Promise((resolve, reject) => {
    const ws1 = new WebSocket('ws://localhost:8000/api/connect/ws');
    const ws2 = new WebSocket('ws://localhost:8000/api/connect/ws');

    let ws1Matched = false;
    let ws2Matched = false;
    let ws2ReceivedChat = false;

    ws1.on('open', () => {
      console.log('User 1 (No account / guest) connected to WS');
      ws1.send(JSON.stringify({ event: 'match:join_queue', zipCode: '1000', alias: 'GuestUser1' }));
    });

    ws2.on('open', () => {
      console.log('User 2 (Normal user / guest) connected to WS');
      ws2.send(JSON.stringify({ event: 'match:join_queue', zipCode: '1000', alias: 'GuestUser2' }));
    });

    ws1.on('message', (data) => {
      const msg = JSON.parse(data.toString());
      console.log('User 1 received:', msg);
      if (msg.event === 'match:found') {
        ws1Matched = true;
        ws1.send(JSON.stringify({ event: 'chat:message', text: 'Hello from Guest User 1!' }));
      }
    });

    ws2.on('message', (data) => {
      const msg = JSON.parse(data.toString());
      console.log('User 2 received:', msg);
      if (msg.event === 'match:found') {
        ws2Matched = true;
      }
      if (msg.event === 'chat:message' && msg.text === 'Hello from Guest User 1!') {
        ws2ReceivedChat = true;
        console.log('SUCCESS: Real-time chat message delivered between peers!');
        ws1.close();
        ws2.close();
        resolve(true);
      }
    });

    setTimeout(() => {
      ws1.close();
      ws2.close();
      if (ws1Matched && ws2Matched && ws2ReceivedChat) {
        resolve(true);
      } else {
        reject(new Error(`Test failed: ws1Matched=${ws1Matched}, ws2Matched=${ws2Matched}, ws2ReceivedChat=${ws2ReceivedChat}`));
      }
    }, 5000);
  });
}

testMatchmaking()
  .then(() => console.log('CONNECT MATCHMAKING & CHAT TEST PASSED!'))
  .catch((err) => {
    console.error('CONNECT MATCHMAKING TEST FAILED:', err);
    process.exit(1);
  });
