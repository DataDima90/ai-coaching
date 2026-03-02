'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ChevronDown, ChevronUp, Quote, AlertTriangle, MessageSquare,
  Compass, Workflow, Database, Server, Users, Lightbulb, Shield,
  Building2, Cog, FileText, Check,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useAppShell } from '@/components/app-shell';
import type {
  Finding, FindingNote, AusganglageDimensionKey, DimensionSummary, AusganglageDimension,
} from '@/types/ausgangslage';
import {
  REIFEGRAD_DIMENSIONS, KONTEXT_DIMENSIONS,
  getReifegradLabel, getAusganglageDimension,
} from '@/types/ausgangslage';

// ── Icon Map ──

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  Compass, Workflow, Database, Server, Users, AlertTriangle, Lightbulb, Shield,
};

function DimensionIcon({ iconName, className }: { iconName: string; className?: string }) {
  const Icon = ICON_MAP[iconName] ?? Compass;
  return <Icon size={16} className={className} />;
}

// ── Color Utils ──

function dimensionColor(color: string): string {
  const map: Record<string, string> = {
    blue: 'text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/30',
    purple: 'text-purple-600 dark:text-purple-400 bg-purple-500/10 border-purple-500/30',
    cyan: 'text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
    emerald: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    amber: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30',
    red: 'text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/30',
    yellow: 'text-yellow-600 dark:text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
    slate: 'text-slate-600 dark:text-slate-400 bg-slate-500/10 border-slate-500/30',
  };
  return map[color] ?? map.blue;
}

function dimensionAccentColor(color: string): string {
  const map: Record<string, string> = {
    blue: 'border-l-blue-500/60', purple: 'border-l-purple-500/60',
    cyan: 'border-l-cyan-500/60', emerald: 'border-l-emerald-500/60',
    amber: 'border-l-amber-500/60', red: 'border-l-red-500/60',
    yellow: 'border-l-yellow-500/60', slate: 'border-l-slate-500/60',
  };
  return map[color] ?? map.blue;
}

function severityBadge(severity: string | null) {
  if (!severity) return null;
  const colors: Record<string, string> = {
    critical: 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30',
    high: 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30',
    medium: 'bg-yellow-500/15 text-yellow-600 dark:text-yellow-400 border-yellow-500/30',
    low: 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30',
  };
  return <Badge className={`text-[10px] ${colors[severity] ?? colors.medium}`}>{severity}</Badge>;
}

function confidenceBadge(confidence: string) {
  const colors: Record<string, string> = {
    high: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    medium: 'bg-yellow-500/15 text-yellow-600 dark:text-yellow-400',
    low: 'bg-slate-500/15 text-slate-600 dark:text-slate-400',
  };
  return <Badge className={`text-[10px] ${colors[confidence] ?? colors.medium}`}>{confidence}</Badge>;
}

function statusIndicator(status: string) {
  if (status === 'contested') {
    return (
      <Badge className="text-[10px] bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30">
        <MessageSquare size={10} className="mr-1" /> Widerspruch
      </Badge>
    );
  }
  return null;
}

// ── Facet Utils ──

const DEPT_COLORS = [
  'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
  'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
  'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30',
  'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
  'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
  'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30',
];

function getDeptColor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = ((hash << 5) - hash + ch.charCodeAt(0)) | 0;
  return DEPT_COLORS[Math.abs(hash) % DEPT_COLORS.length];
}

const STAKEHOLDER_LABELS: Record<string, string> = {
  'operativ': 'Operativ',
  'management': 'Management',
  'c-level': 'C-Level',
  'querschnitt': 'Querschnitt',
};

// ── Empfehlungen für leere Dimensionen ──

const DIMENSION_RECOMMENDATIONS: Record<AusganglageDimensionKey, string> = {
  strategie: 'Interview mit Geschaeftsfuehrung oder Strategieverantwortlichen zu Unternehmensvision, strategischen Zielen und langfristiger Ausrichtung (Digital-/KI-Strategie).',
  prozesse: 'Interview mit Fachbereichsleitern oder Prozessverantwortlichen zu Kernprozessen, Automatisierungsstand und bekannten Engpaessen.',
  daten: 'Interview mit IT-Leitung oder Data Owner zu Datenquellen, Datenqualitaet, Governance und bestehenden Datensilos.',
  technologie: 'Interview mit CTO/IT-Leitung zu bestehender IT-Landschaft, Cloud-Strategie, Integrationen und vorhandenen AI/ML-Tools.',
  organisation: 'Interview mit HR oder Fuehrungskraeften zu AI-Literacy, Data Skills, Veraenderungsbereitschaft und Innovationskultur.',
  schmerzpunkte: 'Interview mit operativen Mitarbeitern zu wiederkehrenden Problemen, Frustrationen und Kostenineffizienzen im Tagesgeschaeft.',
  erwartungen: 'Gespraech mit Auftraggeber und Stakeholdern zu gewuenschten Ergebnissen, Quick Wins, eigenen AI-Ideen und Projektprioritaeten.',
  rahmenbedingungen: 'Klaerung mit Auftraggeber zu Budget, Compliance-Vorgaben, No-Gos, Betriebsrats-Anforderungen und Zeitrahmen.',
};

// ── Main Component ──

interface AusgangslageProps {
  clientId: string;
}

export function AusgangslageFindingsView({ clientId }: AusgangslageProps) {
  const [findings, setFindings] = useState<Finding[]>([]);
  const [summaries, setSummaries] = useState<DimensionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedDims, setExpandedDims] = useState<Set<string>>(new Set());
  const [expandedFindings, setExpandedFindings] = useState<Set<string>>(new Set());
  const [activeDeptFilter, setActiveDeptFilter] = useState<string | null>(null);
  const { panelState, selectedContextItems, selectContextItem, deselectContextItem } = useAppShell();

  // Selection helpers
  const isSelectedFinding = useCallback(
    (id: string) => selectedContextItems.some((item) => item.id === id),
    [selectedContextItems]
  );

  const handleSelectFinding = useCallback((finding: Finding) => {
    if (isSelectedFinding(finding.id)) {
      deselectContextItem(finding.id);
    } else {
      const dim = getAusganglageDimension(finding.dimension);
      selectContextItem({
        type: 'finding',
        id: finding.id,
        title: finding.title,
        dimension: dim.label,
        severity: finding.severity,
        description: finding.description,
      });
    }
  }, [isSelectedFinding, selectContextItem, deselectContextItem]);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch(`/api/clients/${clientId}/ausgangslage`);
      if (res.ok) {
        const data = await res.json();
        setFindings(data.findings ?? []);
        setSummaries(data.summaries ?? []);
      }
    } catch (err) {
      console.error('Failed to load Ausgangslage data:', err);
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  // Load on mount + re-fetch when agents signal new data via refresh_data event
  useEffect(() => { loadData(); }, [loadData, panelState.dataVersion]);

  // Collect all departments for filter bar
  const allDepartments = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of findings) {
      for (const dept of f.affected_departments) {
        counts.set(dept, (counts.get(dept) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [findings]);

  // Apply department filter
  const filteredFindings = useMemo(() => {
    if (!activeDeptFilter) return findings;
    return findings.filter((f) => f.affected_departments.includes(activeDeptFilter));
  }, [findings, activeDeptFilter]);

  // Group filtered findings by dimension
  const findingsByDim = new Map<AusganglageDimensionKey, Finding[]>();
  for (const f of filteredFindings) {
    const list = findingsByDim.get(f.dimension) ?? [];
    list.push(f);
    findingsByDim.set(f.dimension, list);
  }

  const toggleDim = (key: string) => {
    setExpandedDims((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleFinding = (id: string) => {
    setExpandedFindings((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-pulse text-muted-foreground text-sm">Lade Erkenntnisse...</div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Department Filter Bar */}
      {allDepartments.length > 0 && (
        <FacetFilterBar
          departments={allDepartments}
          activeDepartment={activeDeptFilter}
          totalFindings={findings.length}
          filteredCount={filteredFindings.length}
          onFilter={setActiveDeptFilter}
        />
      )}

      {/* Reifegrad Overview */}
      <ReifegradOverview summaries={summaries} findingsByDim={findingsByDim} />

      {/* Reifegrad Dimensions */}
      <div>
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">
          Reifegrad-Dimensionen
        </h3>
        <div className="space-y-3">
          {REIFEGRAD_DIMENSIONS.map((dim) => (
            <DimensionAccordion
              key={dim.key}
              dimension={dim}
              findings={findingsByDim.get(dim.key) ?? []}
              summary={summaries.find((s) => s.dimension === dim.key)}
              isExpanded={expandedDims.has(dim.key)}
              onToggle={() => toggleDim(dim.key)}
              expandedFindings={expandedFindings}
              onToggleFinding={toggleFinding}
              isSelectedFinding={isSelectedFinding}
              onSelectFinding={handleSelectFinding}
            />
          ))}
        </div>
      </div>

      {/* Kontext Dimensions */}
      <div>
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">
          Kontext-Dimensionen
        </h3>
        <div className="space-y-3">
          {KONTEXT_DIMENSIONS.map((dim) => (
            <DimensionAccordion
              key={dim.key}
              dimension={dim}
              findings={findingsByDim.get(dim.key) ?? []}
              summary={summaries.find((s) => s.dimension === dim.key)}
              isExpanded={expandedDims.has(dim.key)}
              onToggle={() => toggleDim(dim.key)}
              expandedFindings={expandedFindings}
              onToggleFinding={toggleFinding}
              isSelectedFinding={isSelectedFinding}
              onSelectFinding={handleSelectFinding}
            />
          ))}
        </div>
      </div>

    </div>
  );
}

// ── Facet Filter Bar ──

function FacetFilterBar({
  departments,
  activeDepartment,
  totalFindings,
  filteredCount,
  onFilter,
}: {
  departments: { name: string; count: number }[];
  activeDepartment: string | null;
  totalFindings: number;
  filteredCount: number;
  onFilter: (dept: string | null) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {/* "Alle" chip */}
        <button
          onClick={() => onFilter(null)}
          className={`shrink-0 text-[11px] px-3 py-1 rounded-full border transition-colors ${
            activeDepartment === null
              ? 'bg-foreground/10 border-foreground/20 text-foreground font-medium'
              : 'border-border/50 text-muted-foreground hover:bg-muted/30'
          }`}
        >
          Alle <span className="text-muted-foreground/60 ml-1">{totalFindings}</span>
        </button>

        {/* Department chips */}
        {departments.map(({ name, count }) => (
          <button
            key={name}
            onClick={() => onFilter(activeDepartment === name ? null : name)}
            className={`shrink-0 text-[11px] px-3 py-1 rounded-full border transition-colors flex items-center gap-1.5 ${
              activeDepartment === name
                ? `${getDeptColor(name)} font-medium`
                : 'border-border/50 text-muted-foreground hover:bg-muted/30'
            }`}
          >
            <Building2 size={10} />
            {name}
            <span className="text-muted-foreground/60">{count}</span>
          </button>
        ))}
      </div>

      {/* Active filter indicator */}
      {activeDepartment && (
        <div className="text-[10px] text-muted-foreground/60">
          {filteredCount} von {totalFindings} Erkenntnissen betreffen {activeDepartment}
        </div>
      )}
    </div>
  );
}

// ── Reifegrad Overview Bar ──

function ReifegradOverview({
  summaries,
  findingsByDim,
}: {
  summaries: DimensionSummary[];
  findingsByDim: Map<AusganglageDimensionKey, Finding[]>;
}) {
  const reifegradDims = REIFEGRAD_DIMENSIONS;

  return (
    <div className="glass-card rounded-xl p-5 border border-border/50">
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">
        Reifegrad-Übersicht
      </h3>
      <div className="grid grid-cols-5 gap-3">
        {reifegradDims.map((dim) => {
          const summary = summaries.find((s) => s.dimension === dim.key);
          const count = findingsByDim.get(dim.key)?.length ?? 0;
          const level = summary?.reifegrad;

          return (
            <div key={dim.key} className="text-center">
              <DimensionIcon iconName={dim.iconName} className={`mx-auto mb-1 ${dimensionColor(dim.color).split(' ')[0]}`} />
              <div className="text-[10px] font-medium text-foreground/70 mb-1">{dim.label}</div>
              {level ? (
                <>
                  <div className="text-lg font-bold text-foreground">{level}<span className="text-xs text-muted-foreground">/5</span></div>
                  <div className="text-[10px] text-muted-foreground">{getReifegradLabel(level)}</div>
                </>
              ) : (
                <>
                  <div className="text-lg font-bold text-muted-foreground/30">—</div>
                  <div className="text-[10px] text-muted-foreground">{count} {count === 1 ? 'Erkenntnis' : 'Erkenntnisse'}</div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Dimension Accordion ──

function DimensionAccordion({
  dimension,
  findings,
  summary,
  isExpanded,
  onToggle,
  expandedFindings,
  onToggleFinding,
  isSelectedFinding,
  onSelectFinding,
}: {
  dimension: AusganglageDimension;
  findings: Finding[];
  summary?: DimensionSummary;
  isExpanded: boolean;
  onToggle: () => void;
  expandedFindings: Set<string>;
  onToggleFinding: (id: string) => void;
  isSelectedFinding: (id: string) => boolean;
  onSelectFinding: (finding: Finding) => void;
}) {
  const count = findings.length;
  const contested = findings.filter((f) => f.status === 'contested').length;
  const colorClasses = dimensionColor(dimension.color);

  return (
    <div className="glass-card rounded-xl border border-border/50 overflow-hidden">
      {/* Header */}
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-4 hover:bg-muted/20 transition-colors text-left"
      >
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center border ${colorClasses}`}>
            <DimensionIcon iconName={dimension.iconName} />
          </div>
          <div>
            <div className="text-sm font-medium">{dimension.label}</div>
            <div className="text-xs text-muted-foreground">{dimension.leitfrage}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {contested > 0 && (
            <Badge className="text-[10px] bg-amber-500/15 text-amber-600 dark:text-amber-400">
              {contested} Widerspruch{contested > 1 ? 'e' : ''}
            </Badge>
          )}
          {summary?.reifegrad && (
            <Badge className="text-[10px] bg-blue-500/15 text-blue-600 dark:text-blue-400">
              Stufe {summary.reifegrad}
            </Badge>
          )}
          {count > 0 ? (
            <Badge variant="secondary" className="text-[10px]">{count}</Badge>
          ) : (
            <Badge variant="outline" className="text-[10px] text-muted-foreground/50">0</Badge>
          )}
          {isExpanded
            ? <ChevronUp size={14} className="text-muted-foreground/40" />
            : <ChevronDown size={14} className="text-muted-foreground/40" />
          }
        </div>
      </button>

      {/* Summary */}
      {isExpanded && summary && (
        <div className="px-4 pb-2">
          <p className="text-xs text-muted-foreground italic">{summary.key_insight}</p>
        </div>
      )}

      {/* Findings */}
      {isExpanded && count > 0 && (
        <div className="border-t border-border/30 px-4 py-3 space-y-2">
          {findings.map((finding) => (
            <FindingCard
              key={finding.id}
              finding={finding}
              accentColor={dimensionAccentColor(dimension.color)}
              isExpanded={expandedFindings.has(finding.id)}
              onToggle={() => onToggleFinding(finding.id)}
              isSelected={isSelectedFinding(finding.id)}
              onSelect={() => onSelectFinding(finding)}
            />
          ))}
        </div>
      )}

      {/* Empty state with recommendation */}
      {isExpanded && count === 0 && (
        <div className="border-t border-border/30 px-4 py-4 space-y-3">
          {/* Recommendation */}
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-500/5 border border-amber-500/15">
            <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-medium text-amber-600 dark:text-amber-400 mb-0.5">Noch fehlend</div>
              <p className="text-xs text-foreground/70 leading-relaxed">
                <span className="font-medium">{dimension.label}</span> — Empfehlung: {DIMENSION_RECOMMENDATIONS[dimension.key]}
              </p>
            </div>
          </div>

          {/* Sub-aspects */}
          <div>
            <p className="text-[10px] text-muted-foreground/50 mb-1.5">Diese Dimension untersucht:</p>
            <div className="flex flex-wrap gap-1.5">
              {dimension.subAspects.map((aspect) => (
                <span
                  key={aspect}
                  className="text-[10px] px-2 py-0.5 rounded-full border border-border/50 text-muted-foreground/50"
                >
                  {aspect}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Note Display ──

const AGENT_NAMES = new Set(['ORION', 'SCOUT', 'SPARK', 'PRISM', 'SENTINEL', 'COMPASS', 'ATLAS']);

function isAgentAuthor(author: string): boolean {
  return AGENT_NAMES.has(author.toUpperCase());
}

function NoteDisplay({ note }: { note: FindingNote }) {
  const isAgent = isAgentAuthor(note.author);

  if (isAgent) {
    return (
      <div className="bg-blue-500/5 border border-blue-500/20 rounded p-2">
        <div className="text-[10px] font-medium text-blue-600 dark:text-blue-400 mb-0.5">
          {note.author}-Notiz
        </div>
        <p className="text-xs text-foreground/70">{note.text}</p>
      </div>
    );
  }

  return (
    <div className="bg-amber-500/5 border border-amber-500/20 rounded p-2">
      <div className="text-[10px] font-medium text-amber-600 dark:text-amber-400 mb-0.5">
        Notiz von {note.author}
      </div>
      <p className="text-xs text-foreground/70">{note.text}</p>
    </div>
  );
}

// ── Finding Card ──

function FindingCard({
  finding,
  accentColor,
  isExpanded,
  onToggle,
  isSelected,
  onSelect,
}: {
  finding: Finding;
  accentColor: string;
  isExpanded: boolean;
  onToggle: () => void;
  isSelected?: boolean;
  onSelect?: () => void;
}) {
  const hasCitations = finding.citations.length > 0;

  return (
    <div
      className={`rounded-lg border border-l-4 ${accentColor} overflow-hidden cursor-pointer hover:bg-muted/10 transition-colors ${
        isSelected ? 'border-primary/40 bg-primary/5 ring-1 ring-primary/20' : 'border-border/40'
      }`}
      onClick={onToggle}
    >
      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          {/* Checkbox */}
          {onSelect && (
            <button
              onClick={(e) => { e.stopPropagation(); onSelect(); }}
              className={`w-4 h-4 mt-0.5 rounded border shrink-0 flex items-center justify-center transition-colors ${
                isSelected
                  ? 'bg-primary border-primary text-primary-foreground'
                  : 'border-muted-foreground/30 hover:border-primary/50'
              }`}
            >
              {isSelected && <Check size={10} />}
            </button>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-medium">{finding.title}</span>
              {statusIndicator(finding.status)}
              {severityBadge(finding.severity)}
              {confidenceBadge(finding.confidence)}
              {hasCitations && (
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Quote size={10} /> {finding.citations.length}
                </span>
              )}
            </div>
            {/* Facet badges */}
            {(finding.affected_departments.length > 0 || finding.affected_processes.length > 0 || finding.stakeholder_level || (finding.source_count ?? 0) > 1) && (
              <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                {finding.affected_departments.map((dept) => (
                  <Badge key={dept} className={`text-[10px] px-1.5 py-0 gap-1 ${getDeptColor(dept)}`}>
                    <Building2 size={9} /> {dept}
                  </Badge>
                ))}
                {finding.affected_processes.map((proc) => (
                  <Badge key={proc} variant="outline" className="text-[10px] px-1.5 py-0 gap-1 text-muted-foreground border-border/60">
                    <Cog size={9} /> {proc}
                  </Badge>
                ))}
                {finding.stakeholder_level && (
                  <span className="text-[10px] text-muted-foreground/60">
                    {STAKEHOLDER_LABELS[finding.stakeholder_level] ?? finding.stakeholder_level}
                  </span>
                )}
                {(finding.source_count ?? 0) > 1 && (
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 gap-1 text-muted-foreground border-border/60">
                    <FileText size={9} /> {finding.source_count} Quellen
                  </Badge>
                )}
              </div>
            )}
            <p className={`text-xs text-muted-foreground mt-1 leading-relaxed ${!isExpanded ? 'line-clamp-2' : ''}`}>
              {finding.description}
            </p>
          </div>
          {isExpanded ? <ChevronUp size={14} className="text-muted-foreground/40 shrink-0 mt-1" /> : <ChevronDown size={14} className="text-muted-foreground/40 shrink-0 mt-1" />}
        </div>

        {/* Expanded: Citations */}
        {isExpanded && hasCitations && (
          <div className="mt-3 space-y-2">
            {finding.citations.map((cit) => (
              <div key={cit.id} className="border-l-2 border-muted-foreground/15 pl-3">
                <blockquote className="text-xs italic text-muted-foreground/70">
                  &ldquo;{cit.quote}&rdquo;
                </blockquote>
                <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground/50">
                  {cit.speaker && <span className="font-medium">{cit.speaker}</span>}
                  {cit.source_name && <span>· {cit.source_name}</span>}
                  {cit.position_label && <span>· {cit.position_label}</span>}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Notes (agent + berater) */}
        {isExpanded && finding.notes.length > 0 && (
          <div className="mt-2 space-y-1.5">
            {finding.notes.map((note, i) => (
              <NoteDisplay key={i} note={note} />
            ))}
          </div>
        )}

        {/* Tags */}
        {isExpanded && finding.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {finding.tags.map((tag) => (
              <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
