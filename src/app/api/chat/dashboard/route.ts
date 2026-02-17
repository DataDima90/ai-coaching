import { streamText, convertToModelMessages, stepCountIs } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { DASHBOARD_SYSTEM_PROMPT } from '@/lib/agents/conversational-coordinator';
import { listClients } from '@/lib/db/clients';
import { loadFindingCounts } from '@/lib/db/ausgangslage';
import { loadSources } from '@/lib/db/sources';
import { hasResearch } from '@/lib/db/research';
import { CLAUDE_MODEL } from '@/lib/claude';
import type { Client } from '@/types/client';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // Dashboard queries should be fast

const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

interface ClientSummary extends Client {
  findingCount: number;
  coveredDimensions: number;
  sourceCount: number;
  hasResearch: boolean;
}

async function loadClientsWithSummary(): Promise<ClientSummary[]> {
  const clients = await listClients();
  if (clients.length === 0) return [];

  const summaries = await Promise.all(
    clients.map(async (client) => {
      const [findings, sources, research] = await Promise.all([
        loadFindingCounts(client.id),
        loadSources(client.id),
        hasResearch(client.id),
      ]);

      const totalFindings = Object.values(findings).reduce((sum, count) => sum + count, 0);
      const coveredDimensions = Object.values(findings).filter(count => count > 0).length;

      return {
        ...client,
        findingCount: totalFindings,
        coveredDimensions,
        sourceCount: sources.length,
        hasResearch: research,
      } as ClientSummary;
    })
  );

  return summaries;
}

function formatProjectsContext(clients: ClientSummary[]): string {
  if (clients.length === 0) {
    return '\n\n**Aktueller Stand:** Noch keine Projekte angelegt.';
  }

  const lines = clients.map((c) => {
    const stats = [];
    if (c.sourceCount > 0) stats.push(`${c.sourceCount} Quellen`);
    if (c.findingCount > 0) stats.push(`${c.findingCount} Erkenntnisse (${c.coveredDimensions}/8 Dimensionen)`);
    if (c.hasResearch) stats.push('Research vorhanden');
    const statsStr = stats.length > 0 ? ` (${stats.join(', ')})` : '';
    const status = c.findingCount > 0 ? '📊' : c.sourceCount > 0 ? '📁' : c.hasResearch ? '🔍' : '🆕';
    return `- ${status} **${c.name}** (${c.industry ?? 'Keine Branche'}) — ${c.current_milestone ?? 'Neu'}${statsStr}`;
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

    // Load all clients with their Ausgangslage summary
    const clients = await loadClientsWithSummary();

    // Build system prompt with project context
    const systemPrompt = DASHBOARD_SYSTEM_PROMPT + formatProjectsContext(clients);

    // Convert UIMessage[] to ModelMessage[]
    const modelMessages = await convertToModelMessages(messages);

    const result = streamText({
      model: anthropic(CLAUDE_MODEL),
      system: systemPrompt,
      messages: modelMessages,
      stopWhen: stepCountIs(3),
      tools: {
        get_projects_overview: {
          description: 'Gibt den aktuellen Status aller Kundenprojekte zurück. Nutze dieses Tool um dem Berater einen Überblick zu geben.',
          inputSchema: z.object({
            reason: z.string().optional().describe('Warum wird der Überblick angefragt'),
          }),
          execute: async () => {
            const freshClients = await loadClientsWithSummary();

            if (freshClients.length === 0) {
              return {
                success: true,
                projectCount: 0,
                message: 'Noch keine Projekte angelegt. Erstelle ein neues Projekt um zu starten.',
                projects: [],
              };
            }

            return {
              success: true,
              projectCount: freshClients.length,
              projects: freshClients.map((c) => ({
                id: c.id,
                name: c.name,
                industry: c.industry,
                milestone: c.current_milestone ?? 'Neu',
                findings: c.findingCount,
                coveredDimensions: c.coveredDimensions,
                sourceCount: c.sourceCount,
                hasResearch: c.hasResearch,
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
