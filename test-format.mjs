import { convertToModelMessages } from 'ai';

// Test different message formats
const formats = [
  // Format 1: parts array (UIMessage style)
  { role: 'user', parts: [{ type: 'text', text: 'Hallo' }] },
  // Format 2: content string (traditional)
  { role: 'user', content: 'Hallo' },
];

for (const msg of formats) {
  try {
    const result = await convertToModelMessages([msg]);
    console.log('Input:', JSON.stringify(msg));
    console.log('Output:', JSON.stringify(result));
    console.log('---');
  } catch (e) {
    console.log('Input:', JSON.stringify(msg));
    console.log('Error:', e.message);
    console.log('---');
  }
}
