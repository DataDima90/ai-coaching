// Ausgangslage — Accumulating knowledge model for client status quo assessment
// 8 Dimensions: 5 Reifegrad (maturity) + 3 Kontext (qualitative)

// ── Dimension Keys ──────────────────────────────────────

export type AusganglageDimensionKey =
  | 'strategie'
  | 'prozesse'
  | 'daten'
  | 'technologie'
  | 'organisation'
  | 'schmerzpunkte'
  | 'erwartungen'
  | 'rahmenbedingungen';

export type DimensionCategory = 'reifegrad' | 'kontext';

// ── Reifegrad (Maturity) Scale ──────────────────────────

export type ReifegradLevel = 1 | 2 | 3 | 4 | 5;

export interface ReifegradDefinition {
  level: ReifegradLevel;
  label: string;
  description: string;
}

export const REIFEGRAD_SCALE: ReifegradDefinition[] = [
  { level: 1, label: 'Einstieg', description: 'Kein systematischer Ansatz, ad-hoc, kaum Bewusstsein' },
  { level: 2, label: 'Aufbau', description: 'Erste Initiativen, punktuelle Ansaetze, wachsendes Bewusstsein' },
  { level: 3, label: 'Etabliert', description: 'Definierte Prozesse/Standards, regelmaessige Nutzung' },
  { level: 4, label: 'Integriert', description: 'Durchgaengig vernetzt, datengetriebene Entscheidungen' },
  { level: 5, label: 'Transformativ', description: 'Kontinuierliche Innovation, AI-native Arbeitsweisen' },
];

// ── Finding Types ───────────────────────────────────────

export type FindingStatus = 'confirmed' | 'contested' | 'superseded';
export type FindingConfidence = 'high' | 'medium' | 'low';
export type FindingSeverity = 'critical' | 'high' | 'medium' | 'low';
export type StakeholderLevel = 'operativ' | 'management' | 'c-level' | 'querschnitt';

// ── Finding Note (agent or consultant annotation) ───────

export interface FindingNote {
  author: string;      // Agent name ('SCOUT', 'SENTINEL', 'ORION') or Berater name ('Dimitri Wilhelm')
  text: string;
  created_at: string;
}

// ── Citation (source evidence) ──────────────────────────

export interface Citation {
  id: string;
  finding_id: string;
  source_id: string;
  source_name: string;            // Denormalized: "Interview CEO 15.01.2026"
  quote: string;                  // Exact quote from source
  speaker: string | null;         // "Hr. Mueller, CEO"
  position_label: string | null;  // "Minute 12:34" or "Frage 5"
  position_index: number | null;  // Sortable (seconds or line number)
  created_at: string;
}

// ── Finding (core knowledge item) ───────────────────────

export interface Finding {
  id: string;
  client_id: string;
  dimension: AusganglageDimensionKey;
  title: string;
  description: string;
  severity: FindingSeverity | null;
  status: FindingStatus;
  confidence: FindingConfidence;
  tags: string[];
  created_by: string;             // 'agent:scout' | 'berater' | 'agent:orion'
  updated_by: string;
  notes: FindingNote[];
  sort_order: number;
  created_at: string;
  updated_at: string;
  citations: Citation[];          // Loaded via join
  // Facets (v3)
  affected_departments: string[];
  affected_processes: string[];
  stakeholder_level: StakeholderLevel | null;
  source_count: number;           // Computed: unique source_ids in citations
}

// ── Dimension Summary ───────────────────────────────────

export interface DimensionSummary {
  id: string;
  client_id: string;
  dimension: AusganglageDimensionKey;
  summary_text: string;
  key_insight: string;
  finding_count: number;
  reifegrad: ReifegradLevel | null; // Only for reifegrad dimensions
  confidence: FindingConfidence;
  created_at: string;
  updated_at: string;
}

// ── Dimension Definition (static config) ────────────────

export interface AusganglageDimension {
  key: AusganglageDimensionKey;
  label: string;
  leitfrage: string;
  category: DimensionCategory;
  iconName: string;
  color: string;
  subAspects: string[];
}

export const AUSGANGSLAGE_DIMENSIONS: AusganglageDimension[] = [
  // ── Reifegrad Dimensions ──
  {
    key: 'strategie',
    label: 'Strategie',
    leitfrage: 'Wohin will das Unternehmen?',
    category: 'reifegrad',
    iconName: 'Compass',
    color: 'blue',
    subAspects: [
      'Vision', 'Strategische Ziele', 'Digitale Strategie',
      'Priorisierungen', 'C-Level-Commitment', 'Investitionsbereitschaft',
    ],
  },
  {
    key: 'prozesse',
    label: 'Prozesse',
    leitfrage: 'Wie wird heute gearbeitet?',
    category: 'reifegrad',
    iconName: 'Workflow',
    color: 'purple',
    subAspects: [
      'Kernprozesse', 'Automatisierungsgrad', 'Medienbrueche',
      'Wartezeiten', 'Personenabhaengigkeiten', 'Dokumentation',
    ],
  },
  {
    key: 'daten',
    label: 'Daten',
    leitfrage: 'Wie gut ist die Datenbasis?',
    category: 'reifegrad',
    iconName: 'Database',
    color: 'cyan',
    subAspects: [
      'Datenqualitaet', 'Datensilos', 'Governance',
      'Ungenutzte Daten', 'Zugaenglichkeit', 'Fehlende Daten',
    ],
  },
  {
    key: 'technologie',
    label: 'Technologie',
    leitfrage: 'Welche Systeme existieren?',
    category: 'reifegrad',
    iconName: 'Server',
    color: 'emerald',
    subAspects: [
      'IT-Landschaft', 'Cloud-Status', 'APIs',
      'Integration', 'Bestehende AI/ML-Tools',
    ],
  },
  {
    key: 'organisation',
    label: 'Organisation',
    leitfrage: 'Wie reif ist die Organisation?',
    category: 'reifegrad',
    iconName: 'Users',
    color: 'amber',
    subAspects: [
      'AI-Literacy', 'Data Skills', 'Data Team',
      'Veränderungsbereitschaft', 'Innovationskultur',
      'Fehlerkultur', 'Entscheidungswege',
    ],
  },
  // ── Kontext Dimensions ──
  {
    key: 'schmerzpunkte',
    label: 'Schmerzpunkte',
    leitfrage: 'Was tut konkret weh?',
    category: 'kontext',
    iconName: 'AlertTriangle',
    color: 'red',
    subAspects: [
      'Ressourcenverluste', 'Wiederkehrende Probleme',
      'Frustrationen', 'Kostenineffizienzen', 'Verpasste Chancen',
    ],
  },
  {
    key: 'erwartungen',
    label: 'Erwartungen',
    leitfrage: 'Was wuenscht sich der Kunde?',
    category: 'kontext',
    iconName: 'Lightbulb',
    color: 'yellow',
    subAspects: [
      'Eigene AI-Ideen', 'Quick Wins', 'Projekterwartungen',
      'Erhoffter Nutzen', 'Prioritaeten',
    ],
  },
  {
    key: 'rahmenbedingungen',
    label: 'Rahmenbedingungen',
    leitfrage: 'Welche Grenzen gibt es?',
    category: 'kontext',
    iconName: 'Shield',
    color: 'slate',
    subAspects: [
      'No-Gos', 'Budget', 'Compliance', 'Governance',
      'Stakeholder-Vorgaben', 'Zeitrahmen', 'Betriebsrat',
    ],
  },
];

// ── Helpers ─────────────────────────────────────────────

export const REIFEGRAD_DIMENSIONS = AUSGANGSLAGE_DIMENSIONS.filter(
  (d) => d.category === 'reifegrad'
);

export const KONTEXT_DIMENSIONS = AUSGANGSLAGE_DIMENSIONS.filter(
  (d) => d.category === 'kontext'
);

export function getAusganglageDimension(key: AusganglageDimensionKey): AusganglageDimension {
  return AUSGANGSLAGE_DIMENSIONS.find((d) => d.key === key)!;
}

export function getReifegradLabel(level: ReifegradLevel): string {
  return REIFEGRAD_SCALE.find((r) => r.level === level)?.label ?? '';
}

// ── SCOUT Extraction Types (what the LLM produces) ─────

export interface CitationInput {
  quote: string;
  speaker: string | null;
  position_label: string | null;
  position_index: number | null;
}

export interface ExtractedFinding {
  dimension: AusganglageDimensionKey;
  title: string;
  description: string;
  severity: FindingSeverity | null;
  tags: string[];
  citations: CitationInput[];
  match_hint: string | null;
  // Facets (v3)
  affected_departments: string[];
  affected_processes: string[];
  stakeholder_level: StakeholderLevel;
}

export interface IdentifiedSpeaker {
  name: string;
  role: string | null;
  department: string | null;
}

export interface AusgangslageExtractionResult {
  findings: ExtractedFinding[];
  source_summary: string;
  identified_speakers: IdentifiedSpeaker[];
}

// ── DB Row Types (what comes from Supabase) ─────────────

export interface FindingRow {
  id: string;
  client_id: string;
  dimension: string;
  title: string;
  description: string;
  severity: string | null;
  status: string;
  confidence: string;
  tags: string[];
  created_by: string;
  updated_by: string;
  notes: FindingNote[] | null;    // JSONB array from Supabase
  sort_order: number;
  created_at: string;
  updated_at: string;
  // Facets (v3)
  affected_departments: string[] | null;
  affected_processes: string[] | null;
  stakeholder_level: string | null;
}

export interface CitationRow {
  id: string;
  finding_id: string;
  source_id: string | null;
  source_name: string;
  quote: string;
  speaker: string | null;
  position_label: string | null;
  position_index: number | null;
  created_at: string;
}

export interface DimensionSummaryRow {
  id: string;
  client_id: string;
  dimension: string;
  summary_text: string;
  key_insight: string;
  finding_count: number;
  reifegrad: number | null;
  confidence: string;
  created_at: string;
  updated_at: string;
}

// ── SENTINEL Verification Types ─────────────────────────

export interface FindingVerification {
  finding_title: string;
  finding_dimension: AusganglageDimensionKey;
  status: 'verified' | 'flagged' | 'rejected';
  quote_accuracy: 'exact' | 'close' | 'paraphrased' | 'not_found';
  dimension_correct: boolean;
  issues: string[];
  suggestion: string | null;
}

export interface MissedInsight {
  quote: string;
  suggested_dimension: AusganglageDimensionKey;
  description: string;
}

export interface VerificationResult {
  finding_verifications: FindingVerification[];
  missed_insights: MissedInsight[];
  consistency_issues: string[];
  quality_score: number;
  summary: string;
}
