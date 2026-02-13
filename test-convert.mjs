import { convertToModelMessages } from 'ai';

const input = [{ role: 'user', parts: [{ type: 'text', text: 'Hallo' }] }];
console.log('Input:', JSON.stringify(input));

const result = await convertToModelMessages(input);
console.log('Output:', JSON.stringify(result));
