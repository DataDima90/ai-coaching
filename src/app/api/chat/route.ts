import { streamText, tool } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { CONVERSATIONAL_SYSTEM_PROMPT } from '@/lib/agents/conversational-coordinator';
import { saveMessage } from '@/lib/db/messages';
import { runExtraction } from '@/lib/stages/extract';
import { CLAUDE_MODEL } from '@/lib/claude';

export const dynamic = 'force-dynamic';
export const maxDuration = 300; // 5 min timeout for chat

const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { messages, clientId } = body;

    if (!clientId || typeof clientId !== 'string') {
      return Response.json({ error: 'clientId is required' }, { status: 400 });
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: 'messages array is required' }, { status: 400 });
    }

    // Save the latest user message to Supabase
    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role === 'user') {
      await saveMessage({
        client_id: clientId,
        role: 'user',
        content: lastMessage.content,
      });
    }

    // Use streamText from Vercel AI SDK with Anthropic provider
    const result = streamText({
      model: anthropic(CLAUDE_MODEL),
      system: CONVERSATIONAL_SYSTEM_PROMPT,
      messages,
      tools: {
        extract_insights: {
          description: 'Analyzes an interview transcript and extracts structured insights (pain points, processes, opportunities). Use when the user shares a transcript or explicitly asks for analysis.',
          inputSchema: z.object({
            transcript: z.string().describe('The full interview transcript text to analyze'),
          }),
          execute: async ({ transcript }: { transcript: string }) => {
            try {
              const extraction = await runExtraction(transcript);
              return {
                success: true,
                painPoints: extraction.painPoints.length,
                processes: extraction.processes.length,
                opportunities: extraction.opportunities.length,
                summary: extraction.summary,
                details: extraction,
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Extraction failed',
              };
            }
          },
        },
      },
      onFinish: async ({ text }) => {
        // Save assistant response to Supabase after streaming completes
        if (text) {
          await saveMessage({
            client_id: clientId,
            role: 'assistant',
            content: text,
            agent_identity: 'coordinator',
          });
        }
      },
    });

    // Return the streaming response using Vercel AI SDK
    return result.toTextStreamResponse();
  } catch (error) {
    console.error('Chat API error:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Chat request failed' },
      { status: 500 }
    );
  }
}
