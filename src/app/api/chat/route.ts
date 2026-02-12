import { streamText, convertToModelMessages } from 'ai';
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

// Extract text content from a message (handles both plain content and UIMessage parts)
function extractContent(message: Record<string, unknown>): string {
  if (typeof message.content === 'string') return message.content;
  if (Array.isArray(message.parts)) {
    return (message.parts as Array<{ type: string; text?: string }>)
      .filter((p) => p.type === 'text' && p.text)
      .map((p) => p.text)
      .join('\n');
  }
  return '';
}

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

    // Save the latest user message to Supabase (non-blocking — don't fail the request)
    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role === 'user') {
      const content = extractContent(lastMessage);
      if (content) {
        saveMessage({
          client_id: clientId,
          role: 'user',
          content,
        }).catch((err) => console.error('Failed to save user message:', err));
      }
    }

    // Convert UIMessage[] (from TextStreamChatTransport) to ModelMessage[] (for streamText)
    const modelMessages = await convertToModelMessages(messages);

    const result = streamText({
      model: anthropic(CLAUDE_MODEL),
      system: CONVERSATIONAL_SYSTEM_PROMPT,
      messages: modelMessages,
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
        if (text) {
          saveMessage({
            client_id: clientId,
            role: 'assistant',
            content: text,
            agent_identity: 'coordinator',
          }).catch((err) => console.error('Failed to save assistant message:', err));
        }
      },
    });

    return result.toTextStreamResponse();
  } catch (error) {
    console.error('Chat API error:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Chat request failed' },
      { status: 500 }
    );
  }
}
