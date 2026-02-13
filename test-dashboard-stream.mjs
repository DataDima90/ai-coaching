import { streamText } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const dashboardTools = {
  get_projects_overview: {
    description: 'Returns the current status of all customer projects.',
    inputSchema: z.object({
      reason: z.string().describe('Brief description'),
    }),
    execute: async () => {
      console.log('[Tool] get_projects_overview called');
      return { success: true, projectCount: 2 };
    },
  },
};

const systemPrompt = `Du bist ein Assistent auf dem Dashboard.

**Aktuelle Projekt-Uebersicht:**

1. **BMW** (Automotive)
   Status: Extraktion abgeschlossen
   Naechster Schritt: Synthese oder Use Cases

2. **Siemens AG** (Technology)
   Status: Neu
   Naechster Schritt: Transkript hochladen

Begruesse den Berater mit dieser Uebersicht.`;

async function test() {
  console.log('Starting streamText...');
  const result = streamText({
    model: anthropic('claude-sonnet-4-20250514'),
    system: systemPrompt,
    messages: [{ role: 'user', content: [{ type: 'text', text: 'Hallo' }] }],
    tools: dashboardTools,
  });
  
  console.log('Getting response...');
  const response = result.toTextStreamResponse();
  console.log('Response type:', response.constructor.name);
  
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value);
    process.stdout.write('.');
  }
  
  console.log('\nTotal bytes:', text.length);
  console.log('Content:', text.slice(0, 300));
}

test().catch(e => console.error('Error:', e));
