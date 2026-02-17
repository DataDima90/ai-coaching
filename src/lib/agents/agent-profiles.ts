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
      { name: 'run_analyse_source', description: 'Vollständige Analyse-Sequenz starten (SCOUT → SPARK)' },
      { name: 'run_brainstorm_use_cases', description: 'Neues Brainstorming aus bestehenden Erkenntnissen (SPARK)' },
    ],
    input: 'Transkript + optionaler Checkpoint von vorherigem Lauf',
    output: 'Orchestrierungs-Entscheidungen, Qualitätschecks, Pipeline-Steuerung',
    dependencies: {
      receivesFrom: [],
      sendsTo: ['researcher', 'extractor', 'generator'],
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
      sendsTo: ['extractor', 'generator'],
    },
    badges: ['Web-Research', 'Branchenanalyse', 'Wettbewerbskontext', 'KI-Reifegrad'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  extractor: {
    id: 'extractor',
    name: 'SCOUT',
    role: 'Erkenntnis-Analyse',
    description:
      'SCOUT ist dein Analyst. Er liest Interview-Transkripte und identifiziert ' +
      'Pain Points, bestehende Prozesse und Chancen für KI-Einsatz. Seine Analyse ' +
      'bildet die Grundlage für alle weiteren Schritte.',
    isTeamLead: false,
    icon: 'ScanSearch',
    tools: [
      { name: 'extract_insights', description: 'Strukturierte Extraktion von Pain Points, Prozessen und Chancen' },
    ],
    input: 'Interview-Transkript (Freitext)',
    output: 'Pain Points, Prozesse, Opportunities, Zusammenfassung',
    dependencies: {
      receivesFrom: ['coordinator'],
      sendsTo: ['generator', 'synthesizer'],
    },
    badges: ['Transkript-Analyse', 'Pain Points', 'Prozesse', 'Chancen'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  generator: {
    id: 'generator',
    name: 'SPARK',
    role: 'Use-Case-Entwicklung',
    description:
      'SPARK ist dein Ideengeber. Basierend auf SCOUTs Erkenntnissen generiert er ' +
      '8-15 konkrete KI-Anwendungsfälle. Jeder Use Case ist direkt mit einem ' +
      'identifizierten Pain Point verknuepft — keine theoretischen Vorschlaege.',
    isTeamLead: false,
    icon: 'Sparkles',
    tools: [
      { name: 'generate_use_cases', description: '8-15 KI-Anwendungsfälle aus Erkenntnissen generieren' },
    ],
    input: 'Extrahierte Pain Points, Prozesse, Chancen (von SCOUT)',
    output: '8-15 Use Cases mit Titel, Beschreibung, Quellverweis',
    dependencies: {
      receivesFrom: ['coordinator', 'extractor'],
      sendsTo: [],
    },
    badges: ['Ideengenerierung', 'KI-Anwendungsfälle', 'Kreativität'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  evaluator: {
    id: 'evaluator',
    name: 'PRISM',
    role: 'Bewertung & Scoring (inaktiv)',
    description:
      'PRISM ist derzeit nicht im aktiven Team. Zukuenftig kann PRISM Use Cases ' +
      'bewerten und ranken — aktuell fokussiert sich das Team auf Extraktion und Use-Case-Generierung.',
    isTeamLead: false,
    icon: 'BarChart3',
    tools: [],
    input: 'Generierte Use Cases (von SPARK)',
    output: 'Bewertete Use Cases mit Scores',
    dependencies: {
      receivesFrom: ['generator'],
      sendsTo: [],
    },
    badges: ['Machbarkeit', 'Business Impact'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  ranker: {
    id: 'ranker',
    name: 'COMPASS',
    role: 'Priorisierung & Ranking',
    description:
      'COMPASS erstellt das finale Ranking aller Use Cases. Er verwendet eine ' +
      'transparente Methodik mit gewichteten Kriterien, die auf die Prioritaeten ' +
      'des Kunden abgestimmt sind. Ergebnis: Top 5 Empfehlungen.',
    isTeamLead: false,
    icon: 'ArrowUpDown',
    tools: [
      { name: 'rank_use_cases', description: 'Gewichtetes Ranking mit Top-5-Selektion und Methodik' },
    ],
    input: 'Bewertete Use Cases (von PRISM)',
    output: 'Ranking-Methodik, Scoring, Top 5 Use Cases mit Begruendung',
    dependencies: {
      receivesFrom: ['evaluator'],
      sendsTo: [],
    },
    badges: ['Priorisierung', 'Top-5-Selektion', 'Methodik'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  synthesizer: {
    id: 'synthesizer',
    name: 'ATLAS',
    role: 'Strategische Synthese',
    description:
      'ATLAS verdichtet alle Erkenntnisse zu strategischen Themes auf Executive-Level. ' +
      'Er erstellt eine Connection-Matrix zwischen Pain Points, Use Cases und ' +
      'übergreifenden Mustern — das große Bild für die Geschäftsleitung.',
    isTeamLead: false,
    icon: 'Globe',
    tools: [
      { name: 'strategic_synthesis', description: 'Strategische Themes und Executive Summary erstellen' },
    ],
    input: 'Extrahierte Insights (von SCOUT)',
    output: 'Strategische Themes, Connection Matrix, Executive Summary',
    dependencies: {
      receivesFrom: ['extractor'],
      sendsTo: [],
    },
    badges: ['Strategische Themes', 'Executive Summary', 'Gesamtbild'],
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
  'coordinator', 'researcher', 'extractor', 'generator', 'evaluator', 'ranker', 'synthesizer',
];
