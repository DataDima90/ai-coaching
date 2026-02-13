import type { AgentId } from '@/types/agent';
import type { AgentProfile } from '@/types/agent-profile';

export const AGENT_PROFILES: Record<AgentId, AgentProfile> = {
  coordinator: {
    id: 'coordinator',
    name: 'ORION',
    role: 'Teamleitung & Orchestrierung',
    description:
      'ORION ist der Teamleiter deines Agent-Teams. Er analysiert jede Anfrage, ' +
      'entscheidet welcher Spezialist als naechstes arbeiten soll, und ueberwacht ' +
      'die Qualitaet der Ergebnisse. Wenn ein Ergebnis nicht den Standards entspricht, ' +
      'fordert ORION eine Ueberarbeitung an.',
    isTeamLead: true,
    icon: 'Network',
    tools: [
      { name: 'extract_insights', description: 'SCOUT mit Transkript-Analyse beauftragen' },
      { name: 'generate_use_cases', description: 'SPARK mit Use-Case-Generierung beauftragen' },
      { name: 'request_rerun', description: 'Qualitaetspruefung: Spezialisten zur Nachbesserung auffordern' },
      { name: 'notify_user', description: 'Proaktive Benachrichtigung an den Berater senden' },
    ],
    input: 'Transkript + optionaler Checkpoint von vorherigem Lauf',
    output: 'Orchestrierungs-Entscheidungen, Qualitaetschecks, Pipeline-Steuerung',
    dependencies: {
      receivesFrom: [],
      sendsTo: ['extractor', 'generator'],
    },
    badges: ['Planung', 'Qualitaetskontrolle', 'Delegation'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  extractor: {
    id: 'extractor',
    name: 'SCOUT',
    role: 'Erkenntnis-Analyse',
    description:
      'SCOUT ist dein Analyst. Er liest Interview-Transkripte und identifiziert ' +
      'Pain Points, bestehende Prozesse und Chancen fuer KI-Einsatz. Seine Analyse ' +
      'bildet die Grundlage fuer alle weiteren Schritte.',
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
      '8-15 konkrete KI-Anwendungsfaelle. Jeder Use Case ist direkt mit einem ' +
      'identifizierten Pain Point verknuepft — keine theoretischen Vorschlaege.',
    isTeamLead: false,
    icon: 'Sparkles',
    tools: [
      { name: 'generate_use_cases', description: '8-15 KI-Anwendungsfaelle aus Erkenntnissen generieren' },
    ],
    input: 'Extrahierte Pain Points, Prozesse, Chancen (von SCOUT)',
    output: '8-15 Use Cases mit Titel, Beschreibung, Quellverweis',
    dependencies: {
      receivesFrom: ['coordinator', 'extractor'],
      sendsTo: ['evaluator'],
    },
    badges: ['Ideengenerierung', 'KI-Anwendungsfaelle', 'Kreativitaet'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  evaluator: {
    id: 'evaluator',
    name: 'PRISM',
    role: 'Bewertung & Scoring',
    description:
      'PRISM bewertet jeden Use Case aus drei Perspektiven: Machbarkeit, ' +
      'Business Impact und technische Komplexitaet. Jede Bewertung ist ' +
      'evidenzbasiert mit Konfidenzlevel und Begruendung.',
    isTeamLead: false,
    icon: 'BarChart3',
    tools: [
      { name: 'evaluate_use_cases', description: 'Machbarkeit, Business Impact und Komplexitaet bewerten' },
    ],
    input: 'Generierte Use Cases (von SPARK)',
    output: 'Bewertete Use Cases mit Scores (1-10) auf 3 Dimensionen',
    dependencies: {
      receivesFrom: ['generator'],
      sendsTo: ['ranker'],
    },
    badges: ['Machbarkeit', 'Business Impact', 'Komplexitaet'],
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
      'uebergreifenden Mustern — das grosse Bild fuer die Geschaeftsleitung.',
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
  'coordinator', 'extractor', 'generator', 'evaluator', 'ranker', 'synthesizer',
];
