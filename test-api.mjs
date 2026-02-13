// Test the chat API directly
async function test() {
  const response = await fetch('http://localhost:3000/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', parts: [{ type: 'text', text: 'Hallo' }] }]
    })
  });
  
  console.log('Status:', response.status);
  console.log('Headers:', Object.fromEntries(response.headers.entries()));
  
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  
  let received = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value);
    received += chunk;
    console.log('Chunk:', chunk);
  }
  
  console.log('Total received:', received.length, 'bytes');
}

test().catch(console.error);
