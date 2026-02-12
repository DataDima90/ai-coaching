import { streamText, convertToModelMessages, stepCountIs } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { DASHBOARD_SYSTEM_PROMPT } from '@/lib/agents/conversational-coordinator';
import { listClientsWithStatus, ClientWithStatus } from '@/lib/db/clients';
import { CLAUDE_MODEL } from '@/lib/claude';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // Dashboard queries should be fast

const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

function formatProjectsContext(clients: ClientWithStatus[]): string {
  if (clients.length === 0) {
    return '\n\n**Aktueller Stand:** Noch keine Projekte angelegt.';
  }

  const statusEmoji: Record<string, string> = {
    new: '🆕',
    extracted: '📊',
    generated: '💡',
    evaluated: '⚖️',
    complete: '✅',
  };

  const lines = clients.map((c) => {
    const emoji = statusEmoji[c.pipelineStatus] ?? '❓';
    const stats = [];
    if (c.pipelineSummary.painPointsCount > 0) {
      stats.push(`${c.pipelineSummary.painPointsCount} Pain Points`);
    }
    if (c.pipelineSummary.useCasesCount > 0) {
      stats.push(`${c.pipelineSummary.useCasesCount} Use Cases`);
    }
    if (c.pipelineSummary.topFiveReady) {
      stats.push('Top 5 ready');
    }
    const statsStr = stats.length > 0 ? ` (${stats.join(', ')})` : '';
    return `- ${emoji} **${c.name}** (${c.industry}) — ${c.nextStep}${statsStr}`;
  });

  return `\n\n**Deine Projekte (${clients.length}):**\n${lines.join('\n')}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { messages } = body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: 'messages array is required' }, { status: 400 });
    }

    // Load all clients with their status
    const clients = await listClientsWithStatus();

    // Build system prompt with project context
    const systemPrompt = DASHBOARD_SYSTEM_PROMPT + formatProjectsContext(clients);

    // Convert UIMessage[] to ModelMessage[]
    const modelMessages = await convertToModelMessages(messages);

    const result = streamText({
      model: anthropic(CLAUDE_MODEL),
      system: systemPrompt,
      messages: modelMessages,
      stopWhen: stepCountIs(3), // Allow tool calls and follow-up responses (up to 3 steps)
      tools: {
        get_projects_overview: {
          description: 'Gibt den aktuellen Status aller Kundenprojekte zurueck. Nutze dieses Tool um dem Berater einen Ueberblick zu geben.',
          inputSchema: z.object({
            reason: z.string().optional().describe('Warum wird der Ueberblick angefragt'),
          }),
          execute: async () => {
            // Reload fresh data
            const freshClients = await listClientsWithStatus();

            if (freshClients.length === 0) {
              return {
                success: true,
                projectCount: 0,
                message: 'Noch keine Projekte angelegt. Erstelle ein neues Projekt um zu starten.',
                projects: [],
              };
            }

            const byStatus = {
              new: freshClients.filter((c) => c.pipelineStatus === 'new').length,
              inProgress: freshClients.filter((c) => ['extracted', 'generated', 'evaluated'].includes(c.pipelineStatus)).length,
              complete: freshClients.filter((c) => c.pipelineStatus === 'complete').length,
            };

            return {
              success: true,
              projectCount: freshClients.length,
              summary: byStatus,
              projects: freshClients.map((c) => ({
                id: c.id,
                name: c.name,
                industry: c.industry,
                status: c.pipelineStatus,
                nextStep: c.nextStep,
                painPoints: c.pipelineSummary.painPointsCount,
                useCases: c.pipelineSummary.useCasesCount,
                topFiveReady: c.pipelineSummary.topFiveReady,
                url: `/clients/${c.id}`,
              })),
            };
          },
        },
      },
    });

    return result.toTextStreamResponse();
  } catch (error) {
    console.error('Dashboard Chat API error:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Dashboard chat request failed' },
      { status: 500 }
    );
  }
}
