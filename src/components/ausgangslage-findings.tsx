'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  ChevronDown, ChevronUp, Quote, AlertTriangle, MessageSquare,
  Compass, Workflow, Database, Server, Users, Lightbulb, Shield,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type {
  Finding, AusganglageDimensionKey, DimensionSummary, AusganglageDimension,
} from '@/types/ausgangslage';
import {
  AUSGANGSLAGE_DIMENSIONS, REIFEGRAD_DIMENSIONS, KONTEXT_DIMENSIONS,
  getReifegradLabel,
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

  useEffect(() => { loadData(); }, [loadData]);

  // Group findings by dimension
  const findingsByDim = new Map<AusganglageDimensionKey, Finding[]>();
  for (const f of findings) {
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
        <div className="animate-pulse text-muted-foreground text-sm">Lade Ausgangslage...</div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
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
            />
          ))}
        </div>
      </div>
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
                  <div className="text-[10px] text-muted-foreground">{count} Findings</div>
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
}: {
  dimension: AusganglageDimension;
  findings: Finding[];
  summary?: DimensionSummary;
  isExpanded: boolean;
  onToggle: () => void;
  expandedFindings: Set<string>;
  onToggleFinding: (id: string) => void;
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
            />
          ))}
        </div>
      )}

      {/* Empty state with sub-aspects */}
      {isExpanded && count === 0 && (
        <div className="border-t border-border/30 px-4 py-4">
          <p className="text-xs text-muted-foreground/60 mb-3">
            Noch keine Erkenntnisse. Diese Dimension untersucht:
          </p>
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
      )}
    </div>
  );
}

// ── Finding Card ──

function FindingCard({
  finding,
  accentColor,
  isExpanded,
  onToggle,
}: {
  finding: Finding;
  accentColor: string;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const hasCitations = finding.citations.length > 0;

  return (
    <div
      className={`rounded-lg border border-border/40 border-l-4 ${accentColor} overflow-hidden cursor-pointer hover:bg-muted/10 transition-colors`}
      onClick={onToggle}
    >
      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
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

        {/* Consultant note */}
        {isExpanded && finding.consultant_note && (
          <div className="mt-2 bg-amber-500/5 border border-amber-500/20 rounded p-2">
            <div className="text-[10px] font-medium text-amber-600 dark:text-amber-400 mb-0.5">Berater-Notiz</div>
            <p className="text-xs text-foreground/70">{finding.consultant_note}</p>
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
