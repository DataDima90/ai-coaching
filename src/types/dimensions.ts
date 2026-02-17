// ─── Dimension Keys ──────────────────────────────────────

export type DimensionKey =
  | 'unternehmensprofil'
  | 'schmerzpunkte'
  | 'prozesse'
  | 'daten_systeme'
  | 'ai_reifegrad'
  | 'ideen_erwartungen';

export type ConfidenceLevel = 'high' | 'medium' | 'low';
export type DimensionStatus = 'complete' | 'partial' | 'empty';

// ─── Interfaces ──────────────────────────────────────────

export interface DimensionQuestion {
  key: string;
  label: string;
  description: string;
}

export interface DimensionDefinition {
  key: DimensionKey;
  label: string;
  iconName: string; // lucide icon name for dynamic lookup
  color: string; // tailwind color token (e.g. 'blue')
  questions: DimensionQuestion[];
}

export interface DimensionAnswer {
  id: string;
  client_id: string;
  dimension: DimensionKey;
  question_key: string;
  answer: string | null;
  confidence: ConfidenceLevel | null;
  source_id: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

// ─── Dimension Definitions (32 questions across 6 dimensions) ─────

export const DIMENSION_DEFINITIONS: DimensionDefinition[] = [
  {
    key: 'unternehmensprofil',
    label: 'Unternehmen & Strategie',
    iconName: 'Building2',
    color: 'blue',
    questions: [
      { key: 'strategic_goals', label: 'Strategische Ziele', description: 'Was sind die 3-5 wichtigsten strategischen Ziele?' },
      { key: 'competitive_landscape', label: 'Wettbewerbsumfeld', description: 'Welche Branche, welches Wettbewerbsumfeld?' },
      { key: 'key_risks', label: 'Geschaeftsrisiken', description: 'Was sind die groessten Geschaeftsrisiken?' },
      { key: 'growth_vision', label: 'Zukunftsvision', description: 'Wo soll das Unternehmen in 3-5 Jahren stehen?' },
      { key: 'top_priorities', label: 'TOP-Prioritaeten', description: 'Was sind die aktuellen TOP-Prioritaeten der Geschaeftsfuehrung?' },
    ],
  },
  {
    key: 'schmerzpunkte',
    label: 'Schmerzpunkte',
    iconName: 'AlertTriangle',
    color: 'red',
    questions: [
      { key: 'resource_losses', label: 'Ressourcenverluste', description: 'Wo gehen die meisten Ressourcen verloren (Zeit, Geld, Material)?' },
      { key: 'recurring_problems', label: 'Wiederkehrende Probleme', description: 'Was sind wiederkehrende Probleme, die nie richtig geloest werden?' },
      { key: 'cost_inefficiency', label: 'Kostenineffizienz', description: 'Wo entstehen die höchsten Kosten durch Ineffizienz?' },
      { key: 'employee_frustration', label: 'Mitarbeiter-Frustration', description: 'Was frustriert Mitarbeiter im Alltag am meisten?' },
      { key: 'late_information', label: 'Späte Information', description: 'Wo wird Information zu spät verfügbar?' },
    ],
  },
  {
    key: 'prozesse',
    label: 'Prozesse & Ablaeufe',
    iconName: 'Workflow',
    color: 'purple',
    questions: [
      { key: 'core_processes', label: 'Kernprozesse', description: 'Welche Kernprozesse gibt es und wie laufen sie ab?' },
      { key: 'manual_steps', label: 'Manuelle Schritte', description: 'Wo sind manuelle Schritte, die automatisierbar wären?' },
      { key: 'media_breaks', label: 'Medienbrueche', description: 'Wo gibt es Medienbrueche (System A → Papier → System B)?' },
      { key: 'wait_times', label: 'Wartezeiten', description: 'Welche Prozesse haben die laengsten Durchlauf-/Wartezeiten?' },
      { key: 'person_dependent', label: 'Personenabhaengigkeit', description: 'Wo sind Entscheidungen personenabhaengig statt datenbasiert?' },
      { key: 'documentation', label: 'Dokumentation', description: 'Welche Prozesse sind dokumentiert, welche nicht?' },
    ],
  },
  {
    key: 'daten_systeme',
    label: 'Daten & Systeme',
    iconName: 'Database',
    color: 'cyan',
    questions: [
      { key: 'it_systems', label: 'IT-Systeme', description: 'Welche IT-Systeme sind im Einsatz (ERP, CRM, BI, etc.)?' },
      { key: 'unused_data', label: 'Ungenutzte Daten', description: 'Welche Daten werden erfasst aber NICHT genutzt?' },
      { key: 'integration_quality', label: 'Integration & APIs', description: 'Wie gut sind Systeme integriert (APIs, Schnittstellen)?' },
      { key: 'data_silos', label: 'Datensilos', description: 'Wo gibt es Datensilos?' },
      { key: 'missing_data', label: 'Fehlende Daten', description: 'Welche Daten fehlen, die man gerne haette?' },
      { key: 'cloud_status', label: 'Cloud-Status', description: 'On-premise vs. Cloud — was ist der aktuelle Stand?' },
    ],
  },
  {
    key: 'ai_reifegrad',
    label: 'AI-Reifegrad',
    iconName: 'Brain',
    color: 'emerald',
    questions: [
      { key: 'existing_ai', label: 'Bestehende AI/ML', description: 'Gibt es bereits AI/ML-Anwendungen im Einsatz?' },
      { key: 'data_team', label: 'Daten-/AI-Team', description: 'Gibt es ein Daten-/AI-Team oder datenaffine Mitarbeiter?' },
      { key: 'data_quality', label: 'Datenqualitaet', description: 'Wie ist die allgemeine Datenqualitaet einzuschaetzen?' },
      { key: 'change_openness', label: 'Veränderungsbereitschaft', description: 'Wie offen sind Mitarbeiter für neue Technologien/Werkzeuge?' },
      { key: 'previous_attempts', label: 'Bisherige Versuche', description: 'Was wurde schon ausprobiert und was war das Ergebnis?' },
    ],
  },
  {
    key: 'ideen_erwartungen',
    label: 'Ideen & Erwartungen',
    iconName: 'Lightbulb',
    color: 'amber',
    questions: [
      { key: 'own_ai_ideas', label: 'Eigene AI-Ideen', description: 'Welche AI-Anwendungen hat der Kunde bereits im Kopf?' },
      { key: 'project_expectations', label: 'Projekterwartungen', description: 'Welche Erwartungen bestehen an dieses Projekt?' },
      { key: 'biggest_potential', label: 'Groesstes Potenzial', description: 'Wo sieht der Kunde selbst das groesste Potenzial?' },
      { key: 'quick_wins', label: 'Quick Wins', description: 'Was wäre ein Quick Win, der sofort Wert zeigt?' },
      { key: 'no_gos', label: 'No-Gos', description: 'Gibt es No-Gos oder Bereiche, die tabu sind?' },
    ],
  },
];

// ─── Helpers ─────────────────────────────────────────────

export function getDimensionDef(key: DimensionKey): DimensionDefinition {
  return DIMENSION_DEFINITIONS.find((d) => d.key === key)!;
}

export function computeDimensionStatus(
  dimensionKey: DimensionKey,
  answers: DimensionAnswer[]
): { status: DimensionStatus; answered: number; total: number } {
  const def = getDimensionDef(dimensionKey);
  const total = def.questions.length;
  const answered = answers.filter(
    (a) => a.dimension === dimensionKey && a.answer != null && a.answer.trim() !== ''
  ).length;

  const status: DimensionStatus =
    answered === 0 ? 'empty' : answered >= total ? 'complete' : 'partial';

  return { status, answered, total };
}
