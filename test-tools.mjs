import { streamText } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const tools = {
  get_projects_overview: {
    description: 'Returns the current status of all customer projects.',
    inputSchema: z.object({
      reason: z.string().describe('Brief description of why the overview is needed'),
    }),
    execute: async () => {
      return { success: true, projectCount: 2 };
    },
  },
};

async function test() {
  try {
    const result = streamText({
      model: anthropic('claude-sonnet-4-20250514'),
      system: 'Du bist ein Assistent. Du hast 2 Projekte: BMW und Siemens.',
      messages: [{ role: 'user', content: [{ type: 'text', text: 'Hallo, wie ist der Stand?' }] }],
      tools,
    });
    
    console.log('Streaming...');
    for await (const chunk of result.textStream) {
      process.stdout.write(chunk);
    }
    console.log('\nDone!');
  } catch (error) {
    console.error('Error:', error);
  }
}

test();
