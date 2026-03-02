'use client';

import { useState, useEffect } from 'react';
import { useAppShell } from '@/components/app-shell';
import { AGENT_THEME_CLASSES } from '@/components/agent-badge';
import { Badge } from '@/components/ui/badge';
import type {
  FullStrategyResult, ActionFieldWithMeasures, TopRecommendation,
  Scenario, StrategicRisk, ContingencyScenario,
  MaturityAssessment, Phase0Prerequisite, CompetitiveGapAssessment,
  CompassStrategyV3Result, StrategicTheseV3, StrategicLogikV3,
  StrategicInitiativenV3, StrategicInitiativeV3, StrategicKonfidenzV3,
} from '@/types/strategy';
import { reconstructV3FromDb, isV3StrategyData } from '@/lib/db/strategy';
import {
  Target, Compass, Lightbulb, ChevronDown, ChevronUp,
  Layers, Link2, BarChart3, GitBranch, MessageSquare,
  Zap, ArrowRight, AlertTriangle, ShieldCheck,
  TrendingUp, Square, Info, Sparkles, RefreshCw,
  HelpCircle, Crosshair, Gauge, Lock, Globe,
  Brain, Bot, Eye, Cog, LineChart,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ── Section Header ──

function SectionHeader({ icon: Icon, title, subtitle }: {
  icon: typeof Target;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <Icon size={14} className="text-primary/70" />
      <h3 className="text-[11px] font-semibold text-primary/70 uppercase tracking-wide">{title}</h3>
      {subtitle && <span className="text-[10px] text-muted-foreground/40">{subtitle}</span>}
    </div>
  );
}

// ── Priority Badge ──

function PriorityBadge({ priority }: { priority: string }) {
  const styles = {
    P1: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    P2: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    P3: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  };
  return (
    <Badge variant="outline" className={cn('text-[10px] px-1.5 py-0 font-bold', styles[priority as keyof typeof styles] ?? styles.P3)}>
      {priority}
    </Badge>
  );
}

// ── Confidence Dot ──

function ConfidenceDot({ level }: { level: string }) {
  const color = level === 'high' ? 'bg-emerald-500' : level === 'medium' ? 'bg-amber-500' : 'bg-red-500';
  const label = level === 'high' ? 'Hoch' : level === 'medium' ? 'Mittel' : 'Niedrig';
  return (
    <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground/60">
      <span className={cn('w-1.5 h-1.5 rounded-full', color)} />
      {label}
    </span>
  );
}

// ── KI-Positioning Badge ──

function KiPositioningBadge({ positioning }: { positioning: string }) {
  const config: Record<string, { label: string; className: string }> = {
    augmentation: { label: 'Augmentation', className: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20' },
    automation: { label: 'Automation', className: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20' },
    innovation: { label: 'Innovation', className: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' },
    enablement: { label: 'Enablement', className: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' },
  };
  const c = config[positioning] ?? config.augmentation;
  return (
    <Badge variant="outline" className={cn('text-[9px] px-2 py-0.5 font-semibold', c.className)}>
      {c.label}
    </Badge>
  );
}

// ── KI-Type Badge ──

function KiTypeBadge({ kiType }: { kiType: string }) {
  const config: Record<string, { label: string; icon: typeof Brain; className: string }> = {
    genai: { label: 'GenAI', icon: Brain, className: 'text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/20' },
    agents: { label: 'Agenten', icon: Bot, className: 'text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20' },
    ml: { label: 'ML', icon: LineChart, className: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
    cv: { label: 'Computer Vision', icon: Eye, className: 'text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border-cyan-500/20' },
    rpa_automation: { label: 'RPA/Automation', icon: Cog, className: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20' },
    predictive: { label: 'Predictive', icon: LineChart, className: 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20' },
  };
  const c = config[kiType] ?? config.genai;
  const Icon = c.icon;
  return (
    <Badge variant="outline" className={cn('text-[9px] px-1.5 py-0 font-medium gap-1', c.className)}>
      <Icon size={8} />
      {c.label}
    </Badge>
  );
}

// ── Measure Category Badge ──

function MeasureCategoryBadge({ category, kiType }: { category?: string; kiType?: string | null }) {
  const categoryConfig: Record<string, { label: string; icon: typeof Sparkles; className: string }> = {
    fundament: { label: 'Fundament', icon: Layers, className: 'text-slate-600 dark:text-slate-400 bg-slate-500/10 border-slate-500/20' },
    governance: { label: 'Governance', icon: ShieldCheck, className: 'text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20' },
    kompetenz: { label: 'Kompetenz', icon: Brain, className: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20' },
    prozessverbesserung: { label: 'Prozess', icon: Cog, className: 'text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border-cyan-500/20' },
    ki_pilot: { label: 'KI-Pilot', icon: Sparkles, className: 'text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/20' },
    ki_skalierung: { label: 'KI-Skalierung', icon: TrendingUp, className: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
    ki_innovation: { label: 'KI-Innovation', icon: Zap, className: 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20' },
    // Legacy v1 fallbacks
    ai_use_case: { label: 'KI-Anwendungsfall', icon: Sparkles, className: 'text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/20' },
    enabler: { label: 'Enabler', icon: Zap, className: 'text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20' },
    organisational: { label: 'Organisatorisch', icon: Layers, className: 'text-slate-600 dark:text-slate-400 bg-slate-500/10 border-slate-500/20' },
  };

  // Prefer measure_category, fall back to legacy measure_type key
  const key = category ?? 'fundament';
  const c = categoryConfig[key] ?? categoryConfig.fundament;
  const Icon = c.icon;

  return (
    <div className="flex items-center gap-1">
      <Badge variant="outline" className={cn('text-[9px] px-1.5 py-0 font-medium gap-1', c.className)}>
        <Icon size={8} />
        {c.label}
      </Badge>
      {kiType && <KiTypeBadge kiType={kiType} />}
    </div>
  );
}

// ── Reversibility Badge ──

function ReversibilityBadge({ level }: { level: string }) {
  const config: Record<string, { label: string; className: string }> = {
    reversible: { label: 'Reversibel', className: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' },
    partially_reversible: { label: 'Teilw. reversibel', className: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' },
    irreversible: { label: 'Irreversibel', className: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20' },
  };
  const c = config[level] ?? config.reversible;
  return (
    <Badge variant="outline" className={cn('text-[9px] px-1.5 py-0', c.className)}>
      {c.label}
    </Badge>
  );
}

// ── Maturity Band Badge ──

function MaturityBandBadge({ band, level }: { band: string; level?: number }) {
  const config: Record<string, { label: string; className: string }> = {
    low: { label: 'Niedrig', className: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20' },
    medium: { label: 'Mittel', className: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' },
    high: { label: 'Hoch', className: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' },
  };
  const c = config[band] ?? config.medium;
  return (
    <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5 font-semibold', c.className)}>
      <Gauge size={10} className="mr-1" />
      Reifegrad {level?.toFixed(1) ?? '?'} — {c.label}
    </Badge>
  );
}

// ── Collapsible Section ──

function CollapsibleSection({ title, children, defaultOpen = false }: {
  title: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  return (
    <div>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 w-full text-left"
      >
        {isOpen ? <ChevronUp size={12} className="text-muted-foreground/40" /> : <ChevronDown size={12} className="text-muted-foreground/40" />}
        {title}
      </button>
      {isOpen && <div className="mt-3 pl-5">{children}</div>}
    </div>
  );
}

// ── Dimension Badge (for addressed_dimensions) ──

function DimensionBadge({ dimension }: { dimension: string }) {
  const dimensionLabels: Record<string, string> = {
    strategie: 'Strategie',
    prozesse: 'Prozesse',
    daten: 'Daten',
    technologie: 'Technologie',
    organisation: 'Organisation',
    schmerzpunkte: 'Schmerzpunkte',
    erwartungen: 'Erwartungen',
    rahmenbedingungen: 'Rahmenbedingungen',
  };
  return (
    <Badge variant="outline" className="text-[8px] px-1 py-0 font-normal text-muted-foreground/50 border-border/30">
      {dimensionLabels[dimension] ?? dimension}
    </Badge>
  );
}

// ── Action Field Card (v2) ──

function ActionFieldCard({ field, index }: { field: ActionFieldWithMeasures; index: number }) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className={cn(
      'rounded-xl border border-border/30 bg-card/20 dark:bg-card/10 overflow-hidden',
      'opacity-0 animate-fade-up',
      `stagger-${Math.min(index + 2, 5)}`,
    )}>
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-start gap-3 w-full text-left p-4 hover:bg-muted/20 transition-colors"
      >
        <PriorityBadge priority={field.priority} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-semibold text-foreground/90">{field.title}</h4>
            {(field as ActionFieldWithMeasures & { motto?: string }).motto && (
              <span className="text-[10px] text-muted-foreground/40 italic">
                {(field as ActionFieldWithMeasures & { motto?: string }).motto}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground/60 mt-0.5 leading-relaxed">{field.so_what}</p>
          {/* Addressed dimensions */}
          {(field as ActionFieldWithMeasures & { addressed_dimensions?: string[] }).addressed_dimensions &&
            (field as ActionFieldWithMeasures & { addressed_dimensions?: string[] }).addressed_dimensions!.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {(field as ActionFieldWithMeasures & { addressed_dimensions?: string[] }).addressed_dimensions!.map((d) => (
                <DimensionBadge key={d} dimension={d} />
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] text-muted-foreground/40">{field.measures.length} Massnahmen</span>
          {isExpanded ? <ChevronUp size={14} className="text-muted-foreground/40" /> : <ChevronDown size={14} className="text-muted-foreground/40" />}
        </div>
      </button>

      {/* Dependencies */}
      {field.dependencies.length > 0 && (
        <div className="px-4 pb-2 flex items-center gap-1.5">
          <ArrowRight size={9} className="text-muted-foreground/30" />
          <span className="text-[10px] text-muted-foreground/40">
            Abhaengig von: {field.dependencies.join(', ')}
          </span>
        </div>
      )}

      {/* Expanded detail */}
      {isExpanded && (
        <div className="border-t border-border/20 p-4 space-y-4">
          {/* Executive Summary */}
          <div>
            <p className="text-xs text-foreground/70 leading-relaxed">{field.detail.executive_summary}</p>
          </div>

          {/* Measures */}
          <div className="space-y-2">
            <span className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wide">Massnahmen</span>
            {field.measures.map((m) => (
              <div key={m.id} className="flex items-start gap-2 p-2.5 rounded-lg bg-muted/10 border border-border/15">
                <MeasureCategoryBadge
                  category={(m as typeof m & { measure_category?: string }).measure_category ?? m.measure_type}
                  kiType={(m as typeof m & { ki_type?: string | null }).ki_type}
                />
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-medium text-foreground/80">{m.title}</span>
                  <p className="text-[11px] text-muted-foreground/50 mt-0.5">{m.description}</p>
                  {m.data_basis && (
                    <p className="text-[10px] text-muted-foreground/35 mt-1 italic">Datenbasis: {m.data_basis}</p>
                  )}
                </div>
                <ConfidenceDot level={m.confidence} />
              </div>
            ))}
          </div>

          {/* Risk Asymmetry */}
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-lg bg-red-500/5 border border-red-500/10">
              <span className="text-[9px] font-semibold text-red-600 dark:text-red-400 uppercase">Downside</span>
              <p className="text-[11px] text-muted-foreground/60 mt-1">{field.detail.risk_asymmetry.downside}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
              <span className="text-[9px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">Upside</span>
              <p className="text-[11px] text-muted-foreground/60 mt-1">{field.detail.risk_asymmetry.upside}</p>
            </div>
          </div>

          {/* Stop Doing */}
          {field.detail.stop_doing.length > 0 && (
            <div>
              <span className="text-[10px] font-semibold text-red-600/60 dark:text-red-400/60 uppercase tracking-wide">Stop Doing</span>
              <ul className="mt-1 space-y-0.5">
                {field.detail.stop_doing.map((s, i) => (
                  <li key={i} className="text-[11px] text-muted-foreground/50 flex items-start gap-1.5">
                    <Square size={6} className="text-red-500/40 shrink-0 mt-1" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Open Questions */}
          {field.detail.open_questions.length > 0 && (
            <div>
              <span className="text-[10px] font-semibold text-muted-foreground/40 uppercase tracking-wide">Offene Fragen</span>
              <ul className="mt-1 space-y-0.5">
                {field.detail.open_questions.map((q, i) => (
                  <li key={i} className="text-[11px] text-muted-foreground/40 flex items-start gap-1.5">
                    <Info size={8} className="text-muted-foreground/30 shrink-0 mt-0.5" />
                    {q}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Consultant Note */}
          {field.consultant_note && (
            <div className="p-2.5 rounded-lg bg-primary/5 border border-primary/10">
              <span className="text-[9px] font-semibold text-primary/60 uppercase">Berater-Notiz</span>
              <p className="text-[11px] text-foreground/60 mt-0.5">{field.consultant_note}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Top 5 Recommendation Card (v2) ──

function RecommendationCard({ rec }: { rec: TopRecommendation }) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-xl border border-border/20 bg-card/10">
      {/* Rank */}
      <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
        <span className="text-xs font-bold text-primary/80">{rec.rank}</span>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-foreground/90">{rec.title}</span>
          {rec.quick_win && (
            <Badge variant="outline" className="text-[9px] px-1.5 py-0 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
              Quick Win
            </Badge>
          )}
          {/* v2: KI-Type badge */}
          {rec.ki_type && <KiTypeBadge kiType={rec.ki_type} />}
          {/* v2: Reversibility badge */}
          {rec.reversibility && <ReversibilityBadge level={rec.reversibility} />}
          {/* Legacy v1 fallback: disruptive/sustaining */}
          {!rec.ki_type && rec.type && (
            <Badge variant="outline" className={cn(
              'text-[9px] px-1.5 py-0',
              rec.type === 'disruptive'
                ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20'
                : 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20'
            )}>
              {rec.type === 'disruptive' ? 'Disruptiv' : 'Sustaining'}
            </Badge>
          )}
          <ConfidenceDot level={rec.confidence_band} />
        </div>

        <p className="text-xs text-muted-foreground/60 mt-1 leading-relaxed">{rec.description}</p>

        {/* Customer impact */}
        {rec.customer_impact && (
          <div className="mt-2 p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
            <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 leading-relaxed">{rec.customer_impact}</p>
          </div>
        )}

        {/* v2: Addresses customer expectation */}
        {rec.addresses_expectation && (
          <div className="mt-1.5 flex items-start gap-1.5">
            <Lightbulb size={10} className="text-amber-500/60 shrink-0 mt-0.5" />
            <p className="text-[10px] text-amber-600/70 dark:text-amber-400/70 italic">
              Greift auf: {rec.addresses_expectation}
            </p>
          </div>
        )}

        {/* v2: Kill criteria */}
        {rec.kill_criteria && (
          <div className="mt-1.5 flex items-start gap-1.5">
            <Crosshair size={10} className="text-red-500/50 shrink-0 mt-0.5" />
            <p className="text-[10px] text-red-600/60 dark:text-red-400/60">
              Abbruchkriterium: {rec.kill_criteria}
            </p>
          </div>
        )}

        {/* v2: Prerequisites */}
        {rec.prerequisites && rec.prerequisites.length > 0 && (
          <div className="mt-1.5 flex items-start gap-1.5">
            <Lock size={10} className="text-muted-foreground/40 shrink-0 mt-0.5" />
            <p className="text-[10px] text-muted-foreground/50">
              Voraussetzungen: {rec.prerequisites.join(', ')}
            </p>
          </div>
        )}

        {rec.trade_offs && (
          <p className="text-[10px] text-amber-600/60 dark:text-amber-400/60 mt-1">Trade-off: {rec.trade_offs}</p>
        )}

        {/* Legacy v1: flywheel_logic */}
        {rec.flywheel_logic && !rec.ki_type && (
          <p className="text-[11px] text-muted-foreground/40 mt-1.5 italic">{rec.flywheel_logic}</p>
        )}
      </div>
    </div>
  );
}

// ── Scenario Card (v2) ──

function ScenarioCard({ scenario }: { scenario: Scenario }) {
  // v2 maturity-based scenarios
  const maturityConfig: Record<string, { icon: typeof ShieldCheck; color: string; bg: string }> = {
    foundation: { icon: ShieldCheck, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/5 border-emerald-500/15' },
    advancement: { icon: BarChart3, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-500/5 border-amber-500/15' },
    leadership: { icon: Zap, color: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-500/5 border-violet-500/15' },
  };

  // Legacy budget-based scenarios (v1 fallback)
  const legacyConfig: Record<string, { icon: typeof ShieldCheck; color: string; bg: string }> = {
    efficiency: { icon: ShieldCheck, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/5 border-emerald-500/15' },
    balance: { icon: BarChart3, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-500/5 border-amber-500/15' },
    transformation: { icon: Zap, color: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-500/5 border-violet-500/15' },
  };

  const c = (scenario.maturity_scenario && maturityConfig[scenario.maturity_scenario])
    ?? legacyConfig[scenario.type]
    ?? legacyConfig.balance;
  const Icon = c.icon;

  const riskLabel: Record<string, string> = { low: 'Niedrig', medium: 'Mittel', high: 'Hoch' };

  return (
    <div className={cn('rounded-xl border p-4 space-y-2', c.bg)}>
      <div className="flex items-center gap-2">
        <Icon size={14} className={c.color} />
        <h4 className={cn('text-sm font-semibold', c.color)}>{scenario.name}</h4>
      </div>
      <p className="text-xs text-muted-foreground/60 leading-relaxed">{scenario.description}</p>

      {/* v2: Maturity progression */}
      {scenario.maturity_from && scenario.maturity_to && (
        <div className="flex items-center gap-2 text-[10px] text-muted-foreground/50">
          <Gauge size={10} />
          <span>Reifegrad {scenario.maturity_from} → {scenario.maturity_to}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-3 text-[10px] text-muted-foreground/50">
        <span>Risiko: {riskLabel[scenario.risk_level] ?? scenario.risk_level}</span>
        <span>ROI: {scenario.expected_roi}</span>
        <span>Timeline: {scenario.timeline}</span>
      </div>
      <p className="text-[10px] text-muted-foreground/40 italic">Empfohlen fuer: {scenario.recommended_for}</p>

      {/* v2: Gate criteria */}
      {scenario.gate_criteria && scenario.gate_criteria.length > 0 && (
        <div className="mt-1">
          <span className="text-[9px] font-semibold text-muted-foreground/40 uppercase">Gate-Kriterien:</span>
          <ul className="mt-0.5 space-y-0.5">
            {scenario.gate_criteria.map((g, i) => (
              <li key={i} className="text-[10px] text-muted-foreground/45 flex items-start gap-1">
                <Crosshair size={7} className="shrink-0 mt-0.5 text-muted-foreground/30" />
                {g}
              </li>
            ))}
          </ul>
        </div>
      )}

      {scenario.action_field_subset.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1">
          {scenario.action_field_subset.map((f) => (
            <Badge key={f} variant="outline" className="text-[9px] px-1.5 py-0 font-normal">{f}</Badge>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Risk Card ──

function RiskCard({ risk }: { risk: StrategicRisk }) {
  const impactColor = risk.impact === 'high' ? 'text-red-500' : risk.impact === 'medium' ? 'text-amber-500' : 'text-slate-400';
  return (
    <div className="flex items-start gap-2 p-2.5 rounded-lg bg-muted/10 border border-border/15">
      <AlertTriangle size={12} className={cn('shrink-0 mt-0.5', impactColor)} />
      <div className="flex-1 min-w-0">
        <span className="text-xs font-medium text-foreground/80">{risk.title}</span>
        <p className="text-[11px] text-muted-foreground/50 mt-0.5">{risk.description}</p>
        <p className="text-[10px] text-muted-foreground/35 mt-1">Mitigation: {risk.mitigation}</p>
      </div>
    </div>
  );
}

// ── Standortbestimmung Section (v2) ──

function StandortbestimmungSection({ assessment }: { assessment: MaturityAssessment }) {
  return (
    <section className="opacity-0 animate-fade-up stagger-1">
      <SectionHeader icon={Gauge} title="Standortbestimmung" subtitle="Wo stehen wir?" />
      <div className="space-y-4">
        {/* Main maturity indicator */}
        <div className="p-4 rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/5 via-transparent to-transparent">
          <div className="flex items-center gap-3 mb-3">
            <MaturityBandBadge band={assessment.maturity_band} level={assessment.average_level} />
            {assessment.phase_0_required && (
              <Badge variant="outline" className="text-[9px] px-1.5 py-0 bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20">
                Phase 0 erforderlich
              </Badge>
            )}
          </div>
          <p className="text-sm text-foreground/85 leading-relaxed">{assessment.kernaussage}</p>
        </div>

        {/* Bottlenecks + Strengths */}
        <div className="grid grid-cols-2 gap-2">
          <div className="p-3 rounded-xl bg-red-500/5 border border-red-500/10">
            <span className="text-[9px] font-semibold text-red-600 dark:text-red-400 uppercase">Engpaesse</span>
            <div className="mt-1.5 space-y-1">
              {assessment.bottleneck_dimensions.map((d) => (
                <span key={d} className="block text-[11px] text-muted-foreground/60">{d}</span>
              ))}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/10">
            <span className="text-[9px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">Staerken</span>
            <div className="mt-1.5 space-y-1">
              {assessment.strength_dimensions.map((d) => (
                <span key={d} className="block text-[11px] text-muted-foreground/60">{d}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Prerequisites Section (v2, Phase 0) ──

function PrerequisitesSection({ prerequisites }: { prerequisites: Phase0Prerequisite[] }) {
  if (prerequisites.length === 0) return null;
  return (
    <section className="opacity-0 animate-fade-up stagger-2">
      <SectionHeader icon={Lock} title="Voraussetzungen (Phase 0)" subtitle="Was muss zuerst passieren?" />
      <div className="space-y-3">
        {prerequisites.map((p, i) => (
          <div key={i} className="p-3 rounded-xl border border-amber-500/15 bg-amber-500/5 space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-foreground/80">{p.dimension}</span>
              <Badge variant="outline" className="text-[9px] px-1.5 py-0 font-mono">
                Level {p.current_level}
              </Badge>
            </div>
            <ul className="space-y-0.5">
              {p.required_actions.map((a, j) => (
                <li key={j} className="text-[11px] text-muted-foreground/60 flex items-start gap-1.5">
                  <ArrowRight size={8} className="text-amber-500/40 shrink-0 mt-0.5" />
                  {a}
                </li>
              ))}
            </ul>
            {p.ki_types_blocked.length > 0 && (
              <div className="flex items-center gap-1.5 pt-1">
                <Lock size={9} className="text-red-500/50" />
                <span className="text-[10px] text-red-600/60 dark:text-red-400/60">
                  Blockiert: {p.ki_types_blocked.map((t) => {
                    const labels: Record<string, string> = { genai: 'GenAI', agents: 'Agenten', ml: 'ML', cv: 'CV', rpa_automation: 'RPA', predictive: 'Predictive' };
                    return labels[t] ?? t;
                  }).join(', ')}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

// ── Competitive Gap Section (v2) ──

function CompetitiveGapSection({ gap }: { gap: CompetitiveGapAssessment }) {
  const config: Record<string, { label: string; icon: typeof Globe; className: string }> = {
    behind: { label: 'Hinter dem Branchenschnitt', icon: AlertTriangle, className: 'text-red-600 dark:text-red-400 bg-red-500/5 border-red-500/15' },
    par: { label: 'Auf Branchenniveau', icon: BarChart3, className: 'text-amber-600 dark:text-amber-400 bg-amber-500/5 border-amber-500/15' },
    ahead: { label: 'Vor dem Branchenschnitt', icon: TrendingUp, className: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/5 border-emerald-500/15' },
  };
  const c = config[gap.gap] ?? config.par;
  const Icon = c.icon;

  return (
    <div className={cn('p-3 rounded-xl border', c.className)}>
      <div className="flex items-center gap-2 mb-2">
        <Icon size={14} className={c.className.split(' ')[0]} />
        <span className={cn('text-xs font-semibold', c.className.split(' ')[0])}>{c.label}</span>
      </div>
      <div className="flex gap-4 text-[10px] text-muted-foreground/50 mb-1.5">
        <span>Branche: {gap.branchenschnitt}</span>
        <span>Eigener Schnitt: {gap.eigener_schnitt}</span>
      </div>
      <p className="text-[11px] text-muted-foreground/60 leading-relaxed">{gap.dringlichkeit}</p>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// v3: 4-Bewegungen KI-Strategie View
// ══════════════════════════════════════════════════════════════

// ── Initiative Card (v3) ──

function InitiativeCardV3({ initiative, index }: { initiative: StrategicInitiativeV3; index: number }) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className={cn(
      'rounded-xl border border-border/30 bg-card/20 dark:bg-card/10 overflow-hidden',
      'opacity-0 animate-fade-up',
      `stagger-${Math.min(index + 2, 5)}`,
    )}>
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-start gap-3 w-full text-left p-4 hover:bg-muted/20 transition-colors"
      >
        {/* Rank */}
        <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          <span className="text-xs font-bold text-primary/80">{initiative.rank}</span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-sm font-semibold text-foreground/90">{initiative.title}</h4>
            {initiative.quick_win && (
              <Badge variant="outline" className="text-[9px] px-1.5 py-0 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                Quick Win
              </Badge>
            )}
            <KiTypeBadge kiType={initiative.ki_type} />
            <ReversibilityBadge level={initiative.reversibility} />
            <ConfidenceDot level={initiative.confidence_band} />
          </div>
          <p className="text-xs text-muted-foreground/60 mt-0.5 leading-relaxed">{initiative.description}</p>
        </div>

        <div className="shrink-0">
          {isExpanded ? <ChevronUp size={14} className="text-muted-foreground/40" /> : <ChevronDown size={14} className="text-muted-foreground/40" />}
        </div>
      </button>

      {/* Expanded detail */}
      {isExpanded && (
        <div className="border-t border-border/20 p-4 space-y-4">
          {/* Rationale */}
          <p className="text-xs text-foreground/70 leading-relaxed">{initiative.rationale}</p>

          {/* Customer Impact */}
          {initiative.customer_impact && (
            <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
              <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 leading-relaxed">{initiative.customer_impact}</p>
            </div>
          )}

          {/* Asymmetry (Taleb) */}
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-lg bg-red-500/5 border border-red-500/10">
              <span className="text-[9px] font-semibold text-red-600 dark:text-red-400 uppercase">Begrenzter Downside</span>
              <p className="text-[11px] text-muted-foreground/60 mt-1">{initiative.asymmetry.limited_downside}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
              <span className="text-[9px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">Grosser Upside</span>
              <p className="text-[11px] text-muted-foreground/60 mt-1">{initiative.asymmetry.large_upside}</p>
            </div>
          </div>

          {/* Kill Criteria */}
          {initiative.kill_criteria && (
            <div className="flex items-start gap-1.5">
              <Crosshair size={10} className="text-red-500/50 shrink-0 mt-0.5" />
              <p className="text-[10px] text-red-600/60 dark:text-red-400/60">
                Abbruchkriterium: {initiative.kill_criteria}
              </p>
            </div>
          )}

          {/* Prerequisites */}
          {initiative.prerequisites.length > 0 && (
            <div className="flex items-start gap-1.5">
              <Lock size={10} className="text-muted-foreground/40 shrink-0 mt-0.5" />
              <p className="text-[10px] text-muted-foreground/50">
                Voraussetzungen: {initiative.prerequisites.join(', ')}
              </p>
            </div>
          )}

          {/* Addresses expectation */}
          {initiative.addresses_expectation && (
            <div className="flex items-start gap-1.5">
              <Lightbulb size={10} className="text-amber-500/60 shrink-0 mt-0.5" />
              <p className="text-[10px] text-amber-600/70 dark:text-amber-400/70 italic">
                Greift auf: {initiative.addresses_expectation}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Strategy V3 View ──

function StrategyV3View({ strategy, v3 }: { strategy: FullStrategyResult; v3: CompassStrategyV3Result }) {
  const compassTheme = AGENT_THEME_CLASSES.strategist;

  return (
    <div className="space-y-8 pb-8">
      {/* Version + Confidence header */}
      <div className="flex items-center gap-3 opacity-0 animate-fade-up">
        <Badge variant="outline" className="text-[10px] font-mono">v{strategy.version}</Badge>
        <ConfidenceDot level={v3.konfidenz.overall_confidence} />
        <div className={cn(
          'w-5 h-5 rounded-md flex items-center justify-center ring-1',
          compassTheme.avatarBg,
          compassTheme.avatarRing,
        )}>
          <Compass className={cn('w-3 h-3', compassTheme.text)} />
        </div>
        <span className="text-[10px] text-muted-foreground/40">COMPASS</span>
        <Badge variant="outline" className="text-[9px] px-1.5 py-0 bg-primary/5 text-primary/60 border-primary/15">
          4-Bewegungen
        </Badge>
      </div>

      {/* ── Bewegung 1: THESE ── */}
      <section className="opacity-0 animate-fade-up stagger-1">
        <SectionHeader icon={Target} title="These" subtitle="Wofuer stehen wir?" />

        {/* Central Thesis — Hero Card */}
        <div className="p-5 rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/5 via-transparent to-transparent">
          <p className="text-sm text-foreground/90 leading-relaxed font-semibold">
            {v3.these.central_thesis}
          </p>

          <div className="mt-3 space-y-2">
            <div className="text-[11px] text-muted-foreground/50">
              <span className="font-semibold text-foreground/60">Geschaeftsziel:</span> {v3.these.geschaeftsziel}
            </div>
            <div className="text-[11px] text-muted-foreground/50">
              <span className="font-semibold text-foreground/60">KI-Rolle:</span> {v3.these.ki_rolle}
            </div>
            <div className="flex items-center gap-3">
              <KiPositioningBadge positioning={v3.these.ki_positioning} />
              <span className="text-[10px] text-muted-foreground/40">{v3.these.ki_positioning_rationale}</span>
            </div>
          </div>

          <ConfidenceDot level={v3.these.confidence} />
        </div>

        {/* Contrast — "Statt X empfehlen wir Y" */}
        {v3.these.contrast && (
          <div className="mt-3 p-3 rounded-xl bg-blue-500/5 border border-blue-500/10">
            <div className="flex items-start gap-2">
              <ArrowRight size={12} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-blue-700/80 dark:text-blue-300/80 leading-relaxed">{v3.these.contrast}</p>
            </div>
          </div>
        )}

        {/* Via Negativa — What we do NOT recommend */}
        {v3.these.via_negativa.length > 0 && (
          <div className="mt-3 space-y-2">
            <span className="text-[10px] font-semibold text-red-600/60 dark:text-red-400/60 uppercase tracking-wide">Via Negativa — Was wir NICHT empfehlen</span>
            {v3.these.via_negativa.map((vn, i) => (
              <div key={i} className="p-2.5 rounded-lg bg-red-500/5 border border-red-500/10">
                <span className="text-xs font-medium text-red-700/70 dark:text-red-300/70">{vn.what_not}</span>
                <p className="text-[11px] text-muted-foreground/50 mt-0.5">{vn.why_not}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Bewegung 2: LOGIK ── */}
      <section className="opacity-0 animate-fade-up stagger-2">
        <SectionHeader icon={Layers} title="Logik" subtitle="Warum dieser Weg?" />

        <div className="space-y-4">
          {/* Competitive Context */}
          <div>
            <span className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wide">Wettbewerbskontext</span>
            <p className="text-xs text-foreground/70 leading-relaxed mt-1">{v3.logik.competitive_context}</p>
          </div>

          {/* Value Chain Lever */}
          <div>
            <span className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wide">Wertschoepfungshebel</span>
            <p className="text-xs text-foreground/70 leading-relaxed mt-1">{v3.logik.value_chain_lever}</p>
          </div>

          {/* Strategic Fit */}
          <div>
            <span className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wide">Strategischer Fit</span>
            <p className="text-xs text-foreground/70 leading-relaxed mt-1">{v3.logik.strategic_fit}</p>
          </div>

          {/* Reuse: Standortbestimmung + Competitive Gap */}
          <StandortbestimmungSection assessment={v3.logik.maturity_assessment} />
          <CompetitiveGapSection gap={v3.logik.competitive_gap} />
        </div>
      </section>

      {/* ── Bewegung 3: INITIATIVEN ── */}
      <section className="opacity-0 animate-fade-up stagger-3">
        <SectionHeader icon={Lightbulb} title="Initiativen" subtitle="Was konkret tun?" />

        {/* Portfolio Narrative */}
        <div className="p-3 rounded-xl bg-primary/5 border border-primary/10 mb-4">
          <p className="text-xs text-foreground/70 leading-relaxed italic">{v3.initiativen.portfolio_narrative}</p>
        </div>

        {/* 5 Initiative Cards */}
        <div className="space-y-3">
          {v3.initiativen.initiatives
            .sort((a, b) => a.rank - b.rank)
            .map((initiative, i) => (
              <InitiativeCardV3 key={initiative.rank} initiative={initiative} index={i} />
            ))}
        </div>
      </section>

      {/* ── Bewegung 4: KONFIDENZ ── */}
      <section className="opacity-0 animate-fade-up stagger-4">
        <SectionHeader icon={ShieldCheck} title="Konfidenz" subtitle="Wie sicher sind wir?" />

        <div className="space-y-4">
          {/* Overall Confidence */}
          <div className="flex items-center gap-2">
            <ConfidenceDot level={v3.konfidenz.overall_confidence} />
            <span className="text-xs text-foreground/70">Gesamtkonfidenz</span>
          </div>

          {/* Invalidation Conditions */}
          {v3.konfidenz.invalidation_conditions.length > 0 && (
            <CollapsibleSection
              title={<span className="text-xs font-medium text-foreground/60">Invalidierungsbedingungen ({v3.konfidenz.invalidation_conditions.length})</span>}
              defaultOpen
            >
              <div className="space-y-2">
                {v3.konfidenz.invalidation_conditions.map((ic, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-red-500/5 border border-red-500/10">
                    <span className="text-xs font-medium text-red-700/70 dark:text-red-300/70">{ic.condition}</span>
                    <p className="text-[11px] text-muted-foreground/50 mt-0.5">
                      <span className="font-medium">Erkennung:</span> {ic.how_to_detect}
                    </p>
                  </div>
                ))}
              </div>
            </CollapsibleSection>
          )}

          {/* Knowledge Gaps (Actionable) */}
          {v3.konfidenz.knowledge_gaps_actionable.length > 0 && (
            <CollapsibleSection
              title={<span className="text-xs font-medium text-foreground/60">Wissenslücken ({v3.konfidenz.knowledge_gaps_actionable.length})</span>}
              defaultOpen
            >
              <div className="space-y-2">
                {v3.konfidenz.knowledge_gaps_actionable.map((kg, i) => (
                  <div key={i} className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/10">
                    <HelpCircle size={12} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-medium text-foreground/70">{kg.gap}</span>
                      <p className="text-[11px] text-muted-foreground/50 mt-0.5">
                        <span className="font-medium">Aktion:</span> {kg.action}
                      </p>
                    </div>
                    <Badge variant="outline" className={cn(
                      'text-[9px] px-1.5 py-0 shrink-0',
                      kg.priority === 'high' ? 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20' :
                      kg.priority === 'medium' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' :
                      'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20'
                    )}>
                      {kg.priority === 'high' ? 'Hoch' : kg.priority === 'medium' ? 'Mittel' : 'Niedrig'}
                    </Badge>
                  </div>
                ))}
              </div>
            </CollapsibleSection>
          )}

          {/* Initiative Confidence Breakdown */}
          {v3.konfidenz.initiative_confidence.length > 0 && (
            <CollapsibleSection
              title={<span className="text-xs font-medium text-foreground/60">Konfidenz pro Initiative</span>}
            >
              <div className="space-y-1.5">
                {v3.konfidenz.initiative_confidence
                  .sort((a, b) => a.initiative_rank - b.initiative_rank)
                  .map((ic) => (
                    <div key={ic.initiative_rank} className="flex items-center gap-2 text-[11px]">
                      <span className="w-5 text-center font-mono text-muted-foreground/40">#{ic.initiative_rank}</span>
                      <ConfidenceDot level={ic.confidence} />
                      <span className="text-muted-foreground/50 flex-1 min-w-0 truncate">{ic.rationale}</span>
                    </div>
                  ))}
              </div>
            </CollapsibleSection>
          )}

          {/* Human Review Markers */}
          {v3.konfidenz.human_review_markers.length > 0 && (
            <CollapsibleSection
              title={<span className="text-xs font-medium text-foreground/60">Berater-Review erforderlich ({v3.konfidenz.human_review_markers.length})</span>}
              defaultOpen
            >
              <div className="space-y-2">
                {v3.konfidenz.human_review_markers.map((hr, i) => (
                  <div key={i} className="flex items-start gap-2 p-2.5 rounded-lg bg-violet-500/5 border border-violet-500/10">
                    <AlertTriangle size={12} className="text-violet-600 dark:text-violet-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="text-xs font-medium text-violet-700/70 dark:text-violet-300/70">{hr.area}</span>
                      <p className="text-[11px] text-muted-foreground/50 mt-0.5">{hr.reason}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CollapsibleSection>
          )}
        </div>
      </section>

      {/* Methodology note */}
      {v3.konfidenz.methodology_note && (
        <CollapsibleSection
          title={<span className="text-[10px] text-muted-foreground/30 uppercase tracking-wide">Methodik-Hinweis</span>}
        >
          <p className="text-[11px] text-muted-foreground/40 leading-relaxed">{v3.konfidenz.methodology_note}</p>
        </CollapsibleSection>
      )}

      {/* Repositioning Check (if exists) */}
      {v3.repositioning_check && (
        <CollapsibleSection
          title={<span className="text-[10px] text-muted-foreground/30 uppercase tracking-wide">Repositionierungs-Check</span>}
        >
          <div className="space-y-2">
            <Badge variant="outline" className={cn(
              'text-[10px] px-2 py-0.5',
              v3.repositioning_check.verdict === 'optimization_sufficient'
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                : v3.repositioning_check.verdict === 'repositioning_recommended'
                  ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20'
                  : 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20'
            )}>
              {v3.repositioning_check.verdict === 'optimization_sufficient' ? 'Optimierung ausreichend' :
               v3.repositioning_check.verdict === 'repositioning_recommended' ? 'Repositionierung empfohlen' :
               'Datenlage unzureichend'}
            </Badge>
            <p className="text-[11px] text-muted-foreground/50">{v3.repositioning_check.verdict_rationale}</p>
          </div>
        </CollapsibleSection>
      )}
    </div>
  );
}

// ── Main Component ──

export function HandlungsfelderSection({ clientId }: { clientId: string }) {
  const [strategy, setStrategy] = useState<FullStrategyResult | null>(null);
  const [isOutdated, setIsOutdated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { panelState } = useAppShell();
  const compassTheme = AGENT_THEME_CLASSES.strategist;

  useEffect(() => {
    setIsLoading(true);
    fetch(`/api/clients/${clientId}/strategy`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.hasData) {
          setStrategy(data.data);
          setIsOutdated(data.isOutdated ?? false);
        } else {
          setStrategy(null);
        }
      })
      .catch(() => setStrategy(null))
      .finally(() => setIsLoading(false));
  }, [clientId, panelState.dataVersion]);

  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  // Empty state — elegant preview of what COMPASS v2 will deliver
  if (!strategy) {
    const previewSections = [
      { icon: Target, label: 'These', desc: 'Zentrale These, Via Negativa, Kontrast' },
      { icon: Layers, label: 'Logik', desc: 'Wettbewerbskontext, Reifegrad, strategischer Fit' },
      { icon: Lightbulb, label: 'Initiativen', desc: '5 konkrete KI-Projekte mit Asymmetrie-Analyse' },
      { icon: ShieldCheck, label: 'Konfidenz', desc: 'Invalidierung, Wissensluecken, Berater-Review' },
    ];

    return (
      <div className="space-y-8">
        {/* COMPASS Agent Header */}
        <div className="flex items-center gap-4">
          <div className={cn(
            'w-11 h-11 rounded-xl flex items-center justify-center ring-1',
            compassTheme.avatarBg,
            compassTheme.avatarRing,
          )}>
            <Compass className={cn('w-5 h-5', compassTheme.text)} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className={cn('text-xs font-bold tracking-wider uppercase', compassTheme.text)}>COMPASS</span>
              <span className="text-[10px] text-muted-foreground/60">KI-Stratege</span>
              <Badge variant="outline" className="text-[9px] px-1.5 py-0 bg-amber-500/8 text-amber-600 dark:text-amber-400 border-amber-500/20">
                Einsatzbereit
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground/50 mt-0.5">
              Entwickelt den KI-Fahrplan auf Basis des Gesamtbilds (ATLAS)
            </p>
          </div>
        </div>

        {/* Section Preview Grid */}
        <div className="space-y-2">
          <span className="text-[10px] font-semibold text-muted-foreground/40 uppercase tracking-wide">
            4-Bewegungen KI-Strategie
          </span>
          <div className="grid gap-2">
            {previewSections.map(({ icon: Icon, label, desc }, i) => (
              <div
                key={label}
                className={cn(
                  'flex items-center gap-3 p-3 rounded-xl border border-border/20 bg-card/10 dark:bg-card/5',
                  'opacity-0 animate-fade-up',
                  `stagger-${Math.min(i + 1, 5)}`,
                )}
              >
                <div className="w-7 h-7 rounded-lg bg-muted/20 flex items-center justify-center shrink-0">
                  <Icon size={13} className="text-muted-foreground/30" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-medium text-foreground/50">{label}</span>
                  <p className="text-[11px] text-muted-foreground/30">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/5 border border-amber-500/15">
          <MessageSquare size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs text-foreground/70">
              Sag ORION im Chat: <span className="font-semibold text-foreground/90">&quot;Erstelle die KI-Strategie&quot;</span>
            </p>
            <p className="text-[11px] text-muted-foreground/40 mt-1">
              Voraussetzung: Ein Gesamtbild (ATLAS) muss bereits vorliegen. Du kannst COMPASS auch direkt ansprechen.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── v3 routing (check JSONB data format, not version number) ──
  const isV3 = isV3StrategyData(strategy);
  if (isV3) {
    const v3Data = reconstructV3FromDb(strategy, strategy.action_fields);
    return (
      <div className="space-y-8 pb-8">
        {/* Outdated warning */}
        {isOutdated && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs">
            <AlertTriangle size={14} />
            <span>Das Gesamtbild wurde seit der letzten Strategie aktualisiert. Empfehlung: KI-Strategie neu generieren.</span>
          </div>
        )}
        <StrategyV3View strategy={strategy} v3={v3Data} />
      </div>
    );
  }

  // ── v2 legacy render (unchanged below) ──
  return (
    <div className="space-y-8 pb-8">
      {/* Outdated warning */}
      {isOutdated && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs">
          <AlertTriangle size={14} />
          <span>Das Gesamtbild wurde seit der letzten Strategie aktualisiert. Empfehlung: KI-Strategie neu generieren.</span>
        </div>
      )}

      {/* Version + Confidence header */}
      <div className="flex items-center gap-3 opacity-0 animate-fade-up">
        <Badge variant="outline" className="text-[10px] font-mono">v{strategy.version}</Badge>
        <ConfidenceDot level={strategy.confidence} />
        <div className={cn(
          'w-5 h-5 rounded-md flex items-center justify-center ring-1',
          compassTheme.avatarBg,
          compassTheme.avatarRing,
        )}>
          <Compass className={cn('w-3 h-3', compassTheme.text)} />
        </div>
        <span className="text-[10px] text-muted-foreground/40">COMPASS</span>
      </div>

      {/* ── v2 Section 0: Standortbestimmung ── */}
      {strategy.maturity_assessment && (
        <StandortbestimmungSection assessment={strategy.maturity_assessment} />
      )}

      {/* ── v2 Section 0b: Competitive Gap ── */}
      {strategy.competitive_gap && (
        <section className="opacity-0 animate-fade-up stagger-1">
          <CompetitiveGapSection gap={strategy.competitive_gap} />
        </section>
      )}

      {/* ── v2 Section 1: Voraussetzungen (Phase 0) ── */}
      {strategy.prerequisites && strategy.prerequisites.length > 0 && (
        <PrerequisitesSection prerequisites={strategy.prerequisites} />
      )}

      {/* ── Section 2: Strategische These ── */}
      <section className="opacity-0 animate-fade-up stagger-2">
        <SectionHeader icon={Target} title="KI-Strategie-These" subtitle="Worum geht es?" />
        <div className="p-5 rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/5 via-transparent to-transparent">
          <p className="text-sm text-foreground/85 leading-relaxed font-medium">
            {strategy.thesis.kernaussage}
          </p>
          <div className="mt-3 space-y-2">
            <div className="text-[11px] text-muted-foreground/50">
              <span className="font-semibold text-foreground/60">Kernhebel:</span> {strategy.thesis.kernhebel}
            </div>

            {/* v2: Business goal → KI role */}
            {strategy.thesis.geschaeftsziel && (
              <div className="text-[11px] text-muted-foreground/50">
                <span className="font-semibold text-foreground/60">Geschaeftsziel:</span> {strategy.thesis.geschaeftsziel}
              </div>
            )}
            {strategy.thesis.ki_rolle && (
              <div className="text-[11px] text-muted-foreground/50">
                <span className="font-semibold text-foreground/60">KI-Rolle:</span> {strategy.thesis.ki_rolle}
              </div>
            )}

            <div className="flex items-center gap-3">
              {/* v2: KI-Positioning */}
              {strategy.thesis.ki_positioning && (
                <KiPositioningBadge positioning={strategy.thesis.ki_positioning} />
              )}
              {strategy.thesis.ki_positioning_rationale && (
                <span className="text-[10px] text-muted-foreground/40">{strategy.thesis.ki_positioning_rationale}</span>
              )}

              {/* Legacy v1 fallback: Porter positioning */}
              {!strategy.thesis.ki_positioning && strategy.thesis.positioning && (
                <>
                  <Badge variant="outline" className={cn(
                    'text-[9px] px-2 py-0.5 font-semibold',
                    strategy.thesis.positioning === 'differentiation'
                      ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20'
                      : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                  )}>
                    {strategy.thesis.positioning === 'differentiation' ? 'Differenzierung' : 'Kostenfuehrerschaft'}
                  </Badge>
                  {strategy.thesis.positioning_rationale && (
                    <span className="text-[10px] text-muted-foreground/40">{strategy.thesis.positioning_rationale}</span>
                  )}
                </>
              )}
            </div>

            {/* Legacy v1: Jobs-to-be-Done */}
            {strategy.thesis.jobs_to_be_done && !strategy.thesis.geschaeftsziel && (
              <div className="text-[11px] text-muted-foreground/50">
                <span className="font-semibold text-foreground/60">Job-to-be-Done:</span> {strategy.thesis.jobs_to_be_done}
              </div>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground/40 mt-2">{strategy.thesis.priorisierung}</p>
        </div>
      </section>

      {/* ── Section 3: Zielbild ── */}
      <section className="opacity-0 animate-fade-up stagger-3">
        <SectionHeader icon={Compass} title="KI-Zielbild" subtitle="Wohin?" />
        <div className="space-y-3">
          <p className="text-xs text-foreground/70 leading-relaxed">{strategy.vision.strategic_direction}</p>

          {/* v2: Maturity progression target */}
          {strategy.vision.reifegrad_von && strategy.vision.reifegrad_ziel && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-primary/5 border border-primary/10">
              <Gauge size={14} className="text-primary/60" />
              <span className="text-[11px] text-foreground/70">
                Reifegrad {strategy.vision.reifegrad_von} → {strategy.vision.reifegrad_ziel}
              </span>
              {strategy.vision.reifegrad_timeline && (
                <span className="text-[10px] text-muted-foreground/40">({strategy.vision.reifegrad_timeline})</span>
              )}
            </div>
          )}

          <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/10">
            <TrendingUp size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Messbares Ziel</span>
              <p className="text-xs text-muted-foreground/60 mt-0.5">{strategy.vision.measurable_goal.description}</p>
              <span className="text-[10px] text-muted-foreground/40">Timeline: {strategy.vision.measurable_goal.timeline}</span>
            </div>
          </div>
          {strategy.vision.stop_doing.length > 0 && (
            <div>
              <span className="text-[10px] font-semibold text-red-600/60 dark:text-red-400/60 uppercase tracking-wide">Stop Doing</span>
              <ul className="mt-1 space-y-0.5">
                {strategy.vision.stop_doing.map((s, i) => (
                  <li key={i} className="text-[11px] text-muted-foreground/50 flex items-start gap-1.5">
                    <Square size={6} className="text-red-500/40 shrink-0 mt-1" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* ── Section 4: Handlungsfelder ── */}
      <section className="opacity-0 animate-fade-up stagger-3">
        <SectionHeader icon={Layers} title="KI-Handlungsstraenge" subtitle="Worauf fokussieren?" />
        <div className="space-y-3">
          {strategy.action_fields.map((field, i) => (
            <ActionFieldCard key={field.id} field={field} index={i} />
          ))}
        </div>
      </section>

      {/* ── Legacy: Flywheel (auto-hides for v2, flywheel is null) ── */}
      {strategy.flywheel && (
        <section className="opacity-0 animate-fade-up stagger-4">
          <SectionHeader icon={RefreshCw} title="Flywheel" subtitle="Selbstverstaerkender Kreislauf" />
          <div className="p-4 rounded-2xl border border-primary/10 bg-card/10">
            <h4 className="text-xs font-semibold text-foreground/80 mb-3">{strategy.flywheel.title}</h4>
            <div className="space-y-0">
              {strategy.flywheel.steps.map((step, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className="flex flex-col items-center shrink-0">
                    <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center">
                      <span className="text-[10px] font-bold text-primary/70">{i + 1}</span>
                    </div>
                    {i < strategy.flywheel!.steps.length - 1 && (
                      <div className="w-px h-8 bg-primary/10" />
                    )}
                    {i === strategy.flywheel!.steps.length - 1 && (
                      <div className="w-px h-4 bg-primary/10" />
                    )}
                  </div>
                  <div className="pb-3">
                    <span className="text-xs font-medium text-foreground/80">{step.label}</span>
                    <p className="text-[11px] text-muted-foreground/50 mt-0.5">{step.description}</p>
                    <p className="text-[10px] text-primary/40 mt-0.5 italic flex items-center gap-1">
                      <ArrowRight size={8} />
                      {step.feeds_into}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-start gap-3 mt-1 pt-2 border-t border-primary/10">
              <div className="w-6 h-6 rounded-full bg-emerald-500/10 flex items-center justify-center shrink-0">
                <RefreshCw size={10} className="text-emerald-600 dark:text-emerald-400" />
              </div>
              <p className="text-[11px] text-emerald-600/70 dark:text-emerald-400/70 italic">{strategy.flywheel.closing_logic}</p>
            </div>
          </div>
        </section>
      )}

      {/* ── Section 5: Top 5 Empfehlungen ── */}
      <section className="opacity-0 animate-fade-up stagger-4">
        <SectionHeader icon={Lightbulb} title="Top 5 KI-Initiativen" subtitle="Was konkret tun?" />
        <div className="space-y-2">
          {strategy.top5
            .sort((a, b) => a.rank - b.rank)
            .map((rec) => (
              <RecommendationCard key={rec.rank} rec={rec} />
            ))}
        </div>
      </section>

      {/* ── Section 6: Connection Matrix + Risiken ── */}
      <section className="opacity-0 animate-fade-up stagger-5">
        <SectionHeader icon={Link2} title="Verknuepfungsmatrix + Risiken" subtitle="Nachweise?" />
        <div className="space-y-4">
          {/* Pain Point Links */}
          {strategy.connection_matrix.pain_point_measure_links.length > 0 && (
            <CollapsibleSection
              title={<span className="text-xs font-medium text-foreground/60">Findings ↔ Massnahmen ({strategy.connection_matrix.pain_point_measure_links.length})</span>}
            >
              <div className="space-y-2">
                {strategy.connection_matrix.pain_point_measure_links.map((link, i) => (
                  <div key={i} className="flex items-start gap-2 text-[11px]">
                    <ArrowRight size={10} className="text-primary/40 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-medium text-foreground/70">{link.finding_title}</span>
                      <span className="text-muted-foreground/40"> → </span>
                      <span className="text-muted-foreground/60">{link.measure_titles.join(', ')}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CollapsibleSection>
          )}

          {/* Strategic Risks */}
          {strategy.connection_matrix.strategic_risks.length > 0 && (
            <div>
              <span className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wide">Strategische Risiken</span>
              <div className="mt-2 space-y-2">
                {strategy.connection_matrix.strategic_risks.map((risk, i) => (
                  <RiskCard key={i} risk={risk} />
                ))}
              </div>
            </div>
          )}

          {/* Antifragility */}
          {strategy.connection_matrix.antifragility_measures.length > 0 && (
            <div>
              <span className="text-[10px] font-semibold text-emerald-600/60 dark:text-emerald-400/60 uppercase tracking-wide">Antifragilitaet</span>
              <ul className="mt-1 space-y-0.5">
                {strategy.connection_matrix.antifragility_measures.map((m, i) => (
                  <li key={i} className="text-[11px] text-muted-foreground/50 flex items-start gap-1.5">
                    <ShieldCheck size={8} className="text-emerald-500/40 shrink-0 mt-0.5" />
                    {m}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* ── Section 7: Reifegradpfade ── */}
      <section className="opacity-0 animate-fade-up stagger-5">
        <SectionHeader icon={GitBranch} title="Reifegradpfade" subtitle="Welcher Weg?" />
        <div className="grid grid-cols-1 gap-3">
          {strategy.scenarios.map((scenario, i) => (
            <ScenarioCard key={scenario.maturity_scenario ?? scenario.type ?? i} scenario={scenario} />
          ))}
        </div>
      </section>

      {/* ── Section 7b: Unsicherheitsszenarien ── */}
      {strategy.contingency_scenarios && strategy.contingency_scenarios.length > 0 && (
        <section className="opacity-0 animate-fade-up stagger-5">
          <SectionHeader icon={HelpCircle} title="Unsicherheitsszenarien" subtitle="Was wenn unsere Annahmen falsch sind?" />
          <div className="space-y-2">
            {strategy.contingency_scenarios.map((cs, i) => (
              <div key={i} className="rounded-xl border border-amber-500/15 bg-amber-500/5 p-4 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle size={12} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">{cs.trigger}</span>
                </div>
                <p className="text-[11px] text-muted-foreground/60 leading-relaxed pl-5">{cs.description}</p>
                <div className="flex gap-3 text-[10px] text-muted-foreground/40 pl-5">
                  <span>Wahrscheinlichkeit: {cs.likelihood === 'high' ? 'Hoch' : cs.likelihood === 'medium' ? 'Mittel' : 'Niedrig'}</span>
                  <span>Impact: {cs.impact === 'high' ? 'Hoch' : cs.impact === 'medium' ? 'Mittel' : 'Niedrig'}</span>
                </div>
                <div className="mt-1 pl-5 p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                  <span className="text-[9px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">Pivot-Plan</span>
                  <p className="text-[11px] text-muted-foreground/60 mt-0.5">{cs.pivot_plan}</p>
                </div>
                {cs.affected_action_fields.length > 0 && (
                  <div className="flex flex-wrap gap-1 pl-5">
                    {cs.affected_action_fields.map((f) => (
                      <Badge key={f} variant="outline" className="text-[9px] px-1.5 py-0 font-normal">{f}</Badge>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Methodology note */}
      {strategy.methodology_note && (
        <CollapsibleSection
          title={<span className="text-[10px] text-muted-foreground/30 uppercase tracking-wide">Methodik-Hinweis</span>}
        >
          <p className="text-[11px] text-muted-foreground/40 leading-relaxed">{strategy.methodology_note}</p>
        </CollapsibleSection>
      )}
    </div>
  );
}
