import { streamText } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

async function test() {
  console.log('API Key present:', !!process.env.ANTHROPIC_API_KEY);
  console.log('API Key prefix:', process.env.ANTHROPIC_API_KEY?.slice(0, 10));
  
  try {
    const result = streamText({
      model: anthropic('claude-sonnet-4-20250514'),
      system: 'Du bist ein hilfreicher Assistent.',
      messages: [{ role: 'user', content: [{ type: 'text', text: 'Sage nur Hallo' }] }],
    });
    
    console.log('Stream created, converting to response...');
    
    // Consume the stream
    for await (const chunk of result.textStream) {
      process.stdout.write(chunk);
    }
    console.log('\nDone!');
  } catch (error) {
    console.error('Error:', error);
  }
}

test();
