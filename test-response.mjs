import { streamText } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

async function test() {
  const result = streamText({
    model: anthropic('claude-sonnet-4-20250514'),
    system: 'Du bist ein Assistent.',
    messages: [{ role: 'user', content: [{ type: 'text', text: 'Sage Hallo' }] }],
  });
  
  const response = result.toTextStreamResponse();
  console.log('Response type:', response.constructor.name);
  console.log('Response headers:', Object.fromEntries(response.headers.entries()));
  
  // Read the stream
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value);
  }
  console.log('Response body:', text);
}

test().catch(console.error);
