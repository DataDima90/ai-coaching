'use client';

import { useState, useEffect } from 'react';
import { useAppShell } from '@/components/app-shell';
import { Badge } from '@/components/ui/badge';
import type { FullStrategicOverview, ReasoningChain } from '@/types/gesamtbild';
import {
  Target, AlertTriangle, Zap, TrendingUp,
  ChevronDown, ChevronUp, MessageSquare,
  ArrowRight, Info, Compass, BookOpen,
  ShieldCheck, ShieldAlert, Lightbulb, BarChart3,
  Globe, Repeat, ArrowDown,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ── Section Header Component ──

function SectionHeader({ icon: Icon, title, className }: {
  icon: typeof Target;
  title: string;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-2 mb-4', className)}>
      <Icon size={14} className="text-primary/70" />
      <h3 className="text-[11px] font-semibold text-primary/70 uppercase tracking-wide">{title}</h3>
    </div>
  );
}

// ── Reasoning Chain Component (collapsible) ──

function ReasoningChainDisplay({ chains }: { chains: ReasoningChain[] }) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!chains || chains.length === 0) return null;

  return (
    <div className="mt-3">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-1.5 text-[10px] text-muted-foreground/50 hover:text-muted-foreground/70 transition-colors"
      >
        {isExpanded ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
        <span>{chains.length} Begründungskette{chains.length > 1 ? 'n' : ''}</span>
      </button>

      {isExpanded && (
        <div className="mt-2 space-y-3">
          {chains.map((chain, ci) => (
            <div key={ci} className="pl-3 border-l-2 border-border/30">
              {/* Chain steps */}
              <div className="space-y-1">
                {chain.steps.map((step, si) => (
                  <div key={si} className="flex items-start gap-1.5 text-[11px]">
                    {si > 0 && <ArrowDown size={8} className="text-muted-foreground/30 shrink-0 mt-0.5" />}
                    <span className={cn(
                      si === 0 ? 'text-foreground/70 font-medium' : 'text-muted-foreground/60'
                    )}>
                      {step}
                    </span>
                  </div>
                ))}
              </div>

              {/* Loop indicator */}
              {chain.is_loop && (
                <div className="flex items-center gap-1.5 mt-1.5 text-[10px]">
                  <Repeat size={9} className={chain.loop_type === 'vicious' ? 'text-red-500/60' : 'text-green-500/60'} />
                  <span className={chain.loop_type === 'vicious' ? 'text-red-500/60' : 'text-green-500/60'}>
                    {chain.loop_type === 'vicious' ? 'Teufelskreis' : 'Aufwärtsspirale'}
                  </span>
                </div>
              )}

              {/* Impact scope */}
              <Badge variant="outline" className="text-[9px] px-1 py-0 font-normal mt-1.5">
                {chain.impact_scope === 'unternehmensweit' ? 'Unternehmensweit' :
                 chain.impact_scope === 'abteilungsuebergreifend' ? 'Abteilungsübergreifend' : 'Einzelbereich'}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main Component ──

export function GesamtbildSection({ clientId }: { clientId: string }) {
  const [overview, setOverview] = useState<FullStrategicOverview | null>(null);
  const [isOutdated, setIsOutdated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { panelState } = useAppShell();

  useEffect(() => {
    setIsLoading(true);
    fetch(`/api/clients/${clientId}/strategic-overview`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.hasOverview) {
          setOverview(data.overview);
          setIsOutdated(data.isOutdated ?? false);
        } else {
          setOverview(null);
        }
      })
      .catch(() => setOverview(null))
      .finally(() => setIsLoading(false));
  }, [clientId, panelState.dataVersion]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center px-8">
        <div className="w-16 h-16 rounded-2xl bg-muted/30 flex items-center justify-center mb-5">
          <Compass className="w-7 h-7 text-muted-foreground/30" />
        </div>
        <p className="text-sm text-muted-foreground/60 max-w-sm leading-relaxed mb-3">
          Noch kein Gesamtbild vorhanden. Wenn genügend Erkenntnisse vorliegen, kann ATLAS die strategische Einordnung erstellen.
        </p>
        <div className="flex items-start gap-3 p-3 rounded-xl bg-primary/5 border border-primary/10 max-w-sm">
          <MessageSquare size={16} className="text-primary shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground text-left">
            Sag ORION im Chat: <span className="text-foreground font-medium">&quot;Erstelle das Gesamtbild&quot;</span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Outdated warning */}
      {isOutdated && (
        <div className="flex items-start gap-3 p-3 rounded-xl bg-amber-500/5 border border-amber-500/20">
          <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-amber-700 dark:text-amber-300 font-medium">Gesamtbild veraltet</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Es gibt neuere Erkenntnisse seit der letzten Analyse. Bitte ORION im Chat um eine Aktualisierung.
            </p>
          </div>
        </div>
      )}

      {/* ═══ 1. ZUSAMMENFASSUNG ═══ */}
      <section>
        <SectionHeader icon={BookOpen} title="Zusammenfassung" />
        <div className="rounded-xl border border-border/30 bg-card/30 dark:bg-card/20 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Badge className="text-[10px] bg-muted/50 text-muted-foreground border-border/30">
              v{overview.version}
            </Badge>
            <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground/50">
              <span className={cn('w-1.5 h-1.5 rounded-full', {
                'bg-green-500': overview.confidence === 'high',
                'bg-amber-500': overview.confidence === 'medium',
                'bg-red-500': overview.confidence === 'low',
              })} />
              {overview.confidence === 'high' ? 'Hohe' : overview.confidence === 'medium' ? 'Mittlere' : 'Niedrige'} Konfidenz
            </span>
          </div>
          <div className="prose prose-sm dark:prose-invert max-w-none">
            {overview.narrative.split('\n\n').map((paragraph, i) => (
              <p key={i} className="text-sm text-foreground/80 leading-relaxed mb-3 last:mb-0">
                {paragraph}
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 2. IST-ZUSTAND ═══ */}
      <section className="space-y-6">
        <SectionHeader icon={Target} title="Ist-Zustand" />

        {/* 2a. Kernherausforderungen */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-foreground/70">Kernherausforderungen</h4>
          {overview.core_challenges.map((challenge, i) => (
            <div key={i} className="rounded-xl border border-primary/15 bg-gradient-to-br from-primary/5 via-transparent to-transparent p-4">
              <p className="text-sm font-medium text-foreground/90 leading-relaxed">
                {challenge.statement}
              </p>
              <p className="text-xs text-muted-foreground/70 mt-2 leading-relaxed">
                {challenge.elaboration}
              </p>
              <ReasoningChainDisplay chains={challenge.reasoning_chains} />
            </div>
          ))}
        </div>

        {/* 2b. Ausgangslage intern (Stärken + Schwächen) */}
        {overview.internal_assessment.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-foreground/70">Ausgangslage intern</h4>
            <div className="grid gap-2">
              {overview.internal_assessment.map((item, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-xl border border-border/30 bg-card/30 dark:bg-card/20">
                  {item.type === 'strength' ? (
                    <ShieldCheck size={14} className="text-green-600 dark:text-green-400 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert size={14} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-medium text-foreground/80">{item.title}</p>
                      <Badge className={cn('text-[9px] px-1 py-0', item.type === 'strength'
                        ? 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20'
                        : 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20'
                      )}>
                        {item.type === 'strength' ? 'Stärke' : 'Schwäche'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground/70 mt-1">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 2c. Reifegradprofil */}
        {overview.maturity_profile.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-foreground/70 flex items-center gap-2">
              <BarChart3 size={12} />
              Reifegradprofil
            </h4>
            <div className="rounded-xl border border-border/30 bg-card/30 dark:bg-card/20 p-4 space-y-3">
              {overview.maturity_profile.map((entry, i) => {
                const dimensionLabels: Record<string, string> = {
                  strategie: 'Strategie',
                  prozesse: 'Prozesse',
                  daten: 'Daten',
                  technologie: 'Technologie',
                  organisation: 'Organisation',
                };
                return (
                  <div key={i} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-foreground/70">{dimensionLabels[entry.dimension] ?? entry.dimension}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-muted-foreground/50">Level {entry.level}/5</span>
                        {entry.benchmark && (
                          <span className="text-[9px] text-primary/50">Branche: {entry.benchmark}</span>
                        )}
                      </div>
                    </div>
                    {/* Bar */}
                    <div className="h-2 bg-muted/30 rounded-full overflow-hidden">
                      <div
                        className={cn('h-full rounded-full transition-all', {
                          'bg-red-500/60': entry.level === 1,
                          'bg-amber-500/60': entry.level === 2,
                          'bg-yellow-500/60': entry.level === 3,
                          'bg-emerald-500/60': entry.level === 4,
                          'bg-green-500/60': entry.level === 5,
                        })}
                        style={{ width: `${(entry.level / 5) * 100}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-muted-foreground/50">{entry.rationale}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 2d. Markt & Umfeld */}
        {overview.market_context.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-foreground/70 flex items-center gap-2">
              <Globe size={12} />
              Markt &amp; Umfeld
            </h4>
            <div className="grid gap-2">
              {overview.market_context.map((item, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-xl border border-border/30 bg-card/30 dark:bg-card/20">
                  {item.type === 'opportunity' ? (
                    <Lightbulb size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle size={14} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-medium text-foreground/80">{item.title}</p>
                      <Badge className={cn('text-[9px] px-1 py-0', item.type === 'opportunity'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                        : 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20'
                      )}>
                        {item.type === 'opportunity' ? 'Chance' : 'Risiko'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground/70 mt-1">{item.description}</p>
                    <p className="text-[10px] text-muted-foreground/40 mt-1">Quelle: VEGA {item.vega_dimension}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ═══ 3. DYNAMIK ═══ */}
      {overview.strategic_tensions.length > 0 && (
        <section className="space-y-4">
          <SectionHeader icon={Zap} title="Dynamik — Strategische Spannungsfelder" />
          <div className="space-y-3">
            {overview.strategic_tensions.map((tension) => (
              <TensionCard key={tension.id} tension={tension} />
            ))}
          </div>
        </section>
      )}

      {/* ═══ 4. HANDLUNGSOPTIONEN ═══ */}
      {overview.leverage_points.length > 0 && (
        <section className="space-y-4">
          <SectionHeader icon={TrendingUp} title="Handlungsoptionen — Strategische Hebelpunkte" />
          <div className="space-y-3">
            {overview.leverage_points.map((lp) => (
              <LeveragePointCard key={lp.id} leveragePoint={lp} />
            ))}
          </div>
        </section>
      )}

      {/* ═══ 5. LÜCKEN ═══ */}
      {overview.knowledge_gaps.filter(g => !g.resolved).length > 0 && (
        <section className="space-y-4">
          <SectionHeader icon={Info} title="Lücken & Unsicherheiten" />
          <GapsList gaps={overview.knowledge_gaps.filter(g => !g.resolved)} />
        </section>
      )}

      {/* Methodology note (collapsed) */}
      {overview.methodology_note && (
        <MethodologyNote note={overview.methodology_note} />
      )}
    </div>
  );
}

// ── Tension Card ──

function TensionCard({ tension }: { tension: FullStrategicOverview['strategic_tensions'][0] }) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className={cn(
      'rounded-xl border transition-all',
      isExpanded
        ? 'border-border/60 bg-card/60 dark:bg-card/30 shadow-sm'
        : 'border-border/30 hover:border-border/50 bg-card/30 dark:bg-card/20'
    )}>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-start gap-3 p-4 text-left"
      >
        <Zap size={14} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-medium text-foreground leading-snug">{tension.title}</h4>
          <p className="text-xs text-muted-foreground/70 mt-1">{tension.description}</p>
        </div>
        {isExpanded
          ? <ChevronUp size={13} className="text-muted-foreground/40 shrink-0 mt-1" />
          : <ChevronDown size={13} className="text-muted-foreground/20 shrink-0 mt-1" />
        }
      </button>

      {isExpanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-border/20 pt-3 ml-7">
          <div>
            <h5 className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-wide mb-1">Warum blockierend?</h5>
            <p className="text-xs text-foreground/70 leading-relaxed">{tension.why_blocking}</p>
          </div>
          <ReasoningChainDisplay chains={tension.reasoning_chains} />
        </div>
      )}
    </div>
  );
}

// ── Leverage Point Card ──

function LeveragePointCard({ leveragePoint }: { leveragePoint: FullStrategicOverview['leverage_points'][0] }) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className={cn(
      'rounded-xl border transition-all',
      isExpanded
        ? 'border-border/60 bg-card/60 dark:bg-card/30 shadow-sm'
        : 'border-border/30 hover:border-border/50 bg-card/30 dark:bg-card/20'
    )}>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-start gap-3 p-4 text-left"
      >
        <span className={cn('w-2 h-2 rounded-full shrink-0 mt-1.5', {
          'bg-green-500': leveragePoint.feasibility === 'hoch',
          'bg-amber-500': leveragePoint.feasibility === 'mittel',
          'bg-red-500': leveragePoint.feasibility === 'niedrig',
        })} />
        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-medium text-foreground leading-snug">{leveragePoint.title}</h4>
          <p className="text-xs text-muted-foreground/70 mt-1">{leveragePoint.description}</p>
          <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground/50">
            <span>Machbarkeit: {leveragePoint.feasibility}</span>
            <span>Löst {leveragePoint.addresses_finding_ids.length} Findings</span>
          </div>
        </div>
        {isExpanded
          ? <ChevronUp size={13} className="text-muted-foreground/40 shrink-0 mt-1" />
          : <ChevronDown size={13} className="text-muted-foreground/20 shrink-0 mt-1" />
        }
      </button>

      {isExpanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-border/20 pt-3 ml-5">
          <div>
            <h5 className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-wide mb-1">Multiplikator-Effekt</h5>
            <p className="text-xs text-foreground/70 leading-relaxed">{leveragePoint.multiplier_effect}</p>
          </div>
          <ReasoningChainDisplay chains={leveragePoint.reasoning_chains} />
        </div>
      )}
    </div>
  );
}

// ── Gaps List ──

function GapsList({ gaps }: { gaps: FullStrategicOverview['knowledge_gaps'] }) {
  const gapTypeLabels: Record<string, { label: string; color: string }> = {
    erkenntnisse: { label: 'Erkenntnisse', color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20' },
    profil: { label: 'Profil', color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20' },
    perspektive: { label: 'Perspektive', color: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20' },
  };

  // Group by type
  const byType = new Map<string, typeof gaps>();
  for (const gap of gaps) {
    const list = byType.get(gap.gap_type) ?? [];
    list.push(gap);
    byType.set(gap.gap_type, list);
  }

  return (
    <div className="space-y-4">
      {[...byType.entries()].map(([type, typeGaps]) => {
        const config = gapTypeLabels[type];
        return (
          <div key={type}>
            <div className="flex items-center gap-2 mb-2">
              <Badge className={cn('text-[9px]', config?.color)}>
                {config?.label ?? type}
              </Badge>
              <span className="text-[10px] text-muted-foreground/40">{typeGaps.length} Lücke{typeGaps.length > 1 ? 'n' : ''}</span>
            </div>
            <div className="space-y-2">
              {typeGaps.map((gap) => (
                <div key={gap.id} className="flex items-start gap-3 p-3 rounded-xl border border-border/30 bg-muted/5">
                  <AlertTriangle size={12} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground/80">{gap.dimension}</p>
                    <p className="text-xs text-muted-foreground/70 mt-0.5">{gap.gap_description}</p>
                    <p className="text-[11px] text-primary/70 mt-1 flex items-center gap-1">
                      <ArrowRight size={9} />
                      {gap.recommendation}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Methodology Note (collapsed) ──

function MethodologyNote({ note }: { note: string }) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="border-t border-border/20 pt-4">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-1.5 text-[10px] text-muted-foreground/40 hover:text-muted-foreground/60 transition-colors"
      >
        {isExpanded ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
        Methodik
      </button>
      {isExpanded && (
        <p className="text-[11px] text-muted-foreground/40 mt-2 leading-relaxed italic">
          {note}
        </p>
      )}
    </div>
  );
}
