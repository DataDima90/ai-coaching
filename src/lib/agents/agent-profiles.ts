import type { AgentId } from '@/types/agent';
import type { AgentProfile } from '@/types/agent-profile';

export const AGENT_PROFILES: Record<AgentId, AgentProfile> = {
  coordinator: {
    id: 'coordinator',
    name: 'ORION',
    role: 'Teamleitung & Orchestrierung',
    description:
      'ORION ist der Teamleiter deines Agent-Teams. Er analysiert jede Anfrage, ' +
      'entscheidet welcher Spezialist als nächstes arbeiten soll, und überwacht ' +
      'die Qualität der Ergebnisse. Wenn ein Ergebnis nicht den Standards entspricht, ' +
      'fordert ORION eine Überarbeitung an.',
    isTeamLead: true,
    icon: 'Network',
    tools: [
      { name: 'run_client_research', description: 'Unternehmens-Research mit Web-Suche starten (VEGA)' },
      { name: 'save_source', description: 'Quelle speichern (Transkript, Fragebogen, Notizen, Dokument)' },
      { name: 'extract_insights', description: 'Ausgangslage-Analyse in 8 Dimensionen starten (SCOUT)' },
    ],
    input: 'Berater-Nachrichten, Quellen, Projektkontext',
    output: 'Orchestrierungs-Entscheidungen, Qualitätschecks, Pipeline-Steuerung',
    dependencies: {
      receivesFrom: [],
      sendsTo: ['researcher', 'analyst'],
    },
    badges: ['Planung', 'Qualitätskontrolle', 'Delegation'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  researcher: {
    id: 'researcher',
    name: 'VEGA',
    role: 'Unternehmens-Research & Kontextanalyse',
    description:
      'VEGA ist dein Recherche-Spezialist. Er analysiert Unternehmen mithilfe von ' +
      'Web-Recherche und liefert strukturierte Erkenntnisse über 7 Dimensionen: ' +
      'Unternehmensprofil, Branche, Wettbewerb, Technologie, Regulierung, ' +
      'strategische Herausforderungen und KI-Reife. Seine Ergebnisse bilden den ' +
      'Kontext für alle weiteren Analysen.',
    isTeamLead: false,
    icon: 'Globe',
    tools: [
      { name: 'research_company', description: 'Strukturierte Unternehmens-Recherche über 7 Dimensionen mit Web-Suche' },
    ],
    input: 'Unternehmensname (+ optionale Branche)',
    output: '7 Research-Dimensionen mit Confidence-Levels, Branchenerkennung, Quellenangaben',
    dependencies: {
      receivesFrom: ['coordinator'],
      sendsTo: ['analyst'],
    },
    badges: ['Web-Research', 'Branchenanalyse', 'Wettbewerbskontext', 'KI-Reifegrad'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  analyst: {
    id: 'analyst',
    name: 'SCOUT',
    role: 'Ausgangslage-Analyse',
    description:
      'SCOUT ist dein Analyst. Er analysiert Interview-Transkripte, Fragebogen und Dokumente ' +
      'und extrahiert Erkenntnisse in 8 Dimensionen der Ausgangslage: ' +
      'Strategie, Prozesse, Daten, Technologie, Organisation (Reifegrad) sowie ' +
      'Schmerzpunkte, Erwartungen, Rahmenbedingungen (Kontext). ' +
      'Neue Erkenntnisse werden akkumuliert — jede weitere Quelle ergänzt das Gesamtbild.',
    isTeamLead: false,
    icon: 'ScanSearch',
    tools: [
      { name: 'extract_insights', description: 'Analyse in 8 Dimensionen der Ausgangslage (Reifegrad + Kontext)' },
    ],
    input: 'Interview-Transkript, Fragebogen, Notizen, Dokument (Freitext)',
    output: 'Findings in 8 Dimensionen mit Citations, Severity, Tags',
    dependencies: {
      receivesFrom: ['coordinator'],
      sendsTo: ['verifier'],
    },
    badges: ['Transkript-Analyse', '8 Dimensionen', 'Reifegrad', 'Kontext'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  verifier: {
    id: 'verifier',
    name: 'SENTINEL',
    role: 'Qualitaetssicherung & Verifikation',
    description:
      'SENTINEL ist der Qualitaetswaechter im Team. Er prueft automatisch jede Analyse von SCOUT: ' +
      'Sind die Zitate korrekt? Stimmt die Dimensions-Zuordnung? Wurden Informationen halluziniert? ' +
      'Wurden wichtige Erkenntnisse uebersehen? Gibt es Widersprueche zwischen Findings? ' +
      'SENTINEL liefert einen Quality Score und detaillierte Hinweise zur Verbesserung.',
    isTeamLead: false,
    icon: 'ShieldCheck',
    tools: [
      { name: 'verify_findings', description: 'Verifiziert extrahierte Findings gegen die Originalquelle (Zitate, Dimensionen, Halluzinationen)' },
    ],
    input: 'Originalquelle + SCOUTs extrahierte Findings',
    output: 'Quality Score (0-100), Finding-Status (verified/flagged/rejected), uebersehene Erkenntnisse, Konsistenz-Check',
    dependencies: {
      receivesFrom: ['analyst'],
      sendsTo: ['coordinator'],
    },
    badges: ['Zitat-Pruefung', 'Halluzinations-Erkennung', 'Vollstaendigkeit', 'Konsistenz'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

};

export function getAgentProfile(id: AgentId): AgentProfile {
  return AGENT_PROFILES[id];
}

export function getAgentDisplayName(id: AgentId): string {
  return AGENT_PROFILES[id].name;
}

export const AGENT_ORDER: AgentId[] = [
  'coordinator', 'researcher', 'analyst', 'verifier',
];
