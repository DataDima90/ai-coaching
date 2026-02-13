import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function test() {
  console.log('Sending POST request...');
  const start = Date.now();
  
  const response = await fetch('http://localhost:3000/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', parts: [{ type: 'text', text: 'Hallo' }] }]
    })
  });
  
  console.log('Response status:', response.status);
  console.log('Response headers:', Object.fromEntries(response.headers.entries()));
  
  // Read stream with timeout
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  
  const timeout = setTimeout(() => {
    console.log('Timeout after 10s, received so far:', text.length, 'bytes');
    console.log('Content:', text.slice(0, 200));
    process.exit(1);
  }, 10000);
  
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value);
    text += chunk;
    console.log('Chunk received:', chunk.length, 'bytes');
  }
  
  clearTimeout(timeout);
  console.log('Total:', text.length, 'bytes in', Date.now() - start, 'ms');
  console.log('Response:', text.slice(0, 500));
}

test().catch(e => console.error('Error:', e));
