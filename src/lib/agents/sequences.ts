import type { AgentSequence, ClientDataSummary } from '@/types/agent-registry';

export const SEQUENCES: AgentSequence[] = [
  {
    id: 'client-research',
    name: 'Unternehmens-Research',
    description:
      'Recherchiert ein Unternehmen per Web-Suche und erstellt ein strukturiertes Profil über 7 Dimensionen: ' +
      'Unternehmensprofil, Branche, Wettbewerb, Technologie, Regulierung, Herausforderungen, KI-Reife (VEGA).',
    agents: ['researcher'],
    inputTypes: ['free-text'],
    availableWhen: (data: ClientDataSummary) => !data.hasResearch,
  },
  {
    id: 'analyse-source',
    name: 'Quellen-Analyse',
    description:
      'Analysiert eine Quelle (Transkript, Fragebogen, Notizen oder Dokument) vollständig: ' +
      'Analysiert Erkenntnisse in 8 Dimensionen (SCOUT) und generiert 8-15 KI-Anwendungsfälle (SPARK).',
    agents: ['analyst', 'generator'],
    inputTypes: ['transcript', 'questionnaire', 'notes', 'document'],
    availableWhen: () => true, // Always available — primary workflow
  },
  {
    id: 'brainstorm-use-cases',
    name: 'Use-Case-Brainstorming',
    description:
      'Generiert neue KI-Anwendungsfälle aus bestehenden Erkenntnissen. ' +
      'Nutzt vorhandene Pain Points und Prozesse als Grundlage (SPARK).',
    agents: ['generator'],
    inputTypes: ['pain-points', 'notes', 'free-text'],
    availableWhen: (data: ClientDataSummary) => data.hasExtraction,
  },
];

export function getSequence(id: string): AgentSequence | undefined {
  return SEQUENCES.find((s) => s.id === id);
}

export function getAvailableSequences(clientData: ClientDataSummary): AgentSequence[] {
  return SEQUENCES.filter((seq) => seq.availableWhen(clientData));
}
