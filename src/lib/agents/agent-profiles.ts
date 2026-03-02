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
      { name: 'extract_insights', description: 'Erkenntnisse-Analyse in 8 Dimensionen starten (SCOUT)' },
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
    role: 'Erkenntnisse-Analyse',
    description:
      'SCOUT ist dein Analyst. Er analysiert Interview-Transkripte, Fragebogen und Dokumente ' +
      'und extrahiert Erkenntnisse in 8 Dimensionen: ' +
      'Strategie, Prozesse, Daten, Technologie, Organisation (Reifegrad) sowie ' +
      'Schmerzpunkte, Erwartungen, Rahmenbedingungen (Kontext). ' +
      'Neue Erkenntnisse werden akkumuliert — jede weitere Quelle ergänzt das Gesamtbild.',
    isTeamLead: false,
    icon: 'ScanSearch',
    tools: [
      { name: 'extract_insights', description: 'Analyse in 8 Dimensionen (Reifegrad + Kontext) → Erkenntnisse' },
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

  synthesizer: {
    id: 'synthesizer',
    name: 'ATLAS',
    role: 'Strategische Einordnung & Synthese',
    description:
      'ATLAS ist der Synthesizer im Team. Er ordnet alle Erkenntnisse strategisch ein und ' +
      'erstellt das Gesamtbild: Welche cross-dimensionalen Muster existieren? Wo gibt es Spannungen ' +
      'und Widersprueche? Was sind die Wurzelursachen? Wo liegen die strategischen Hebelpunkte? ' +
      'ATLAS ist die Bruecke zwischen Verstehen und Gestalten.',
    isTeamLead: false,
    icon: 'Map',
    tools: [
      { name: 'strategic_overview', description: 'Erstellt das strategische Gesamtbild aus allen Erkenntnissen (Muster, Kausalketten, Hebelpunkte)' },
    ],
    input: 'Alle Erkenntnisse + Unternehmensprofil + Research-Ergebnisse',
    output: 'Kernherausforderung, Muster & Spannungen, Ursache-Wirkungs-Ketten, Hebelpunkte',
    dependencies: {
      receivesFrom: ['analyst', 'verifier'],
      sendsTo: ['coordinator'],
    },
    badges: ['Strategische Einordnung', 'Mustererkennung', 'Hebelpunkte', 'Synthese'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 16_384,
  },

  strategist: {
    id: 'strategist',
    name: 'COMPASS',
    role: 'Strategieentwicklung & Empfehlung',
    description:
      'COMPASS ist der Stratege im Team. Er entwickelt aus dem Gesamtbild (ATLAS) konkrete ' +
      'strategische Empfehlungen: Strategische These, Zielbild, Handlungsfelder mit Priorisierung, ' +
      'Top 5 Empfehlungen mit Flywheel-Logik und detaillierte Massnahmen pro Handlungsfeld.',
    isTeamLead: false,
    icon: 'Compass',
    tools: [
      { name: 'strategy', description: 'Erstellt die vollstaendige Strategie aus dem Gesamtbild (These, Zielbild, Handlungsfelder, Top 5, Szenarien)' },
    ],
    input: 'Gesamtbild (ATLAS) + Erkenntnisse + Research + Client-Ziele',
    output: 'Strategische These, Zielbild, Handlungsfelder (P1/P2/P3), Top 5 Empfehlungen, Massnahmen',
    dependencies: {
      receivesFrom: ['synthesizer', 'analyst', 'researcher'],
      sendsTo: ['coordinator'],
    },
    badges: ['Strategische These', 'Zielbild', 'Handlungsfelder', 'Empfehlungen'],
    model: 'Claude Sonnet 4.5',
    maxTokens: 20_480,
  },

};

export function getAgentProfile(id: AgentId): AgentProfile {
  return AGENT_PROFILES[id];
}

export function getAgentDisplayName(id: AgentId): string {
  return AGENT_PROFILES[id].name;
}

export const AGENT_ORDER: AgentId[] = [
  'coordinator', 'researcher', 'analyst', 'verifier', 'synthesizer', 'strategist',
];
