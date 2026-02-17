'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { ExtractionResult, PainPoint, Process, Opportunity } from '@/types/insights';
import { UseCase, EvaluatedUseCase, RankedUseCase } from '@/types/pipeline';
import { StrategicSynthesis } from '@/types/synthesis';
import { ClientSource } from '@/types/sources';
import { DimensionAnswer } from '@/types/dimensions';
import { PanelTab } from '@/types/panel-control';
import { ClientResearch } from '@/types/research';
import { useAppShell } from '@/components/app-shell';
import { OrganisationsprofilSection } from '@/components/organisationsprofil';
import { ProfilSection } from '@/components/profil-section';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  LayoutDashboard, Search, Lightbulb, Check, Circle,
  Puzzle, Map, Package, Database, FileText, Building2,
  ChevronDown, ChevronUp, Sparkles, Target, TrendingUp,
  Users, Mic, ClipboardList, Globe, File, Trash2, MessageSquare, Plus,
  ArrowRight, AlertTriangle, Info, Shield, Brain, ExternalLink,
  ClipboardCheck, FolderOpen,
} from 'lucide-react';
import { InlineSourceInput } from '@/components/inline-source-input';
import { AusgangslageFindingsView } from '@/components/ausgangslage-findings';

// ─── Tab types ────────────────────────────────────────────

// v3 Information Architecture — Consulting funnel tabs
type Section =
  | 'übersicht'
  | 'profil'
  | 'ausgangslage'
  | 'handlungsfelder'
  | 'roadmap'
  | 'daten'
  | 'artefakte';

interface NavItem {
  id: Section;
  label: string;
  icon: typeof LayoutDashboard;
}

// Sidebar tabs — grouped by visual separators (no labels)
// Group 1: Orientation (project status + company)
// Group 2: Consulting funnel (analysis → recommendations → planning)
// Group 3: Support (sources + deliverables)
const NAV_SECTIONS: NavItem[][] = [
  [
    { id: 'übersicht', label: 'Übersicht', icon: LayoutDashboard },
    { id: 'profil', label: 'Profil', icon: Building2 },
  ],
  [
    { id: 'ausgangslage', label: 'Ausgangslage', icon: ClipboardCheck },
    { id: 'handlungsfelder', label: 'Handlungsfelder', icon: Lightbulb },
    { id: 'roadmap', label: 'Roadmap', icon: Map },
  ],
  [
    { id: 'daten', label: 'Daten', icon: Database },
    { id: 'artefakte', label: 'Artefakte', icon: Package },
  ],
];

// ─── Color helpers (dual light/dark) ─────────────────────

function severityColor(level: 'high' | 'medium' | 'low') {
  switch (level) {
    case 'high': return 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20';
    case 'medium': return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
    case 'low': return 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20';
  }
}

function priorityColor(priority: 1 | 2 | 3) {
  switch (priority) {
    case 1: return 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20';
    case 2: return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
    case 3: return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';
  }
}

function priorityBorderColor(priority: 1 | 2 | 3) {
  switch (priority) {
    case 1: return 'border-l-red-500/60';
    case 2: return 'border-l-amber-500/60';
    case 3: return 'border-l-blue-500/60';
  }
}

// ─── Main Component ───────────────────────────────────────

export interface ResultsPanelProps {
  clientId: string;
  clientName: string;
  clientIndustry: string | null;
  extraction: ExtractionResult | null;
  useCases: UseCase[] | null;
  evaluatedUseCases: EvaluatedUseCase[] | null;
  rankedUseCases: RankedUseCase[] | null;
  synthesis: StrategicSynthesis | null;
  sources: ClientSource[];
  onSourcesChange?: () => void;
  dimensionAnswers?: DimensionAnswer[];
  onDimensionsChange?: () => void;
  research: ClientResearch | null;
  pipelineProgress: {
    extraction: boolean;
    generation: boolean;
    evaluation: boolean;
    ranking: boolean;
    synthesis: boolean;
  };
}

export function ResultsPanel({ clientId, clientName, clientIndustry, extraction, useCases, evaluatedUseCases, rankedUseCases, synthesis, sources, onSourcesChange, dimensionAnswers, onDimensionsChange, research, pipelineProgress }: ResultsPanelProps) {
  const [activeSection, setActiveSection] = useState<Section>('übersicht');
  const { panelState, dispatchPanelEvent } = useAppShell();

  // Sync active section from panel state (when agent navigates via control_panel tool)
  useEffect(() => {
    if (panelState.activeTab !== activeSection) {
      setActiveSection(panelState.activeTab as Section);
    }
  }, [panelState.activeTab]);

  // Scroll to highlighted item when it changes
  useEffect(() => {
    if (panelState.highlightedItem) {
      const { id, type } = panelState.highlightedItem;
      // Build element ID based on type
      let elementId = '';
      if (type === 'painpoint') elementId = `pp-${id}`;
      else if (type === 'process') elementId = `proc-${id}`;
      else if (type === 'opportunity') elementId = `opp-${id}`;
      else if (type === 'usecase') elementId = `uc-${id}`;
      else if (type === 'source') elementId = `source-${id}`;
      else if (type === 'theme') elementId = `theme-${id}`;

      const element = document.getElementById(elementId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element.classList.add('ring-2', 'ring-primary', 'ring-offset-2');
        // Remove highlight after animation
        setTimeout(() => {
          element.classList.remove('ring-2', 'ring-primary', 'ring-offset-2');
          dispatchPanelEvent({ type: 'clear_highlight' });
        }, 2000);
      }
    }
  }, [panelState.highlightedItem, dispatchPanelEvent]);

  const painPoints = extraction?.painPoints ?? [];
  const processes = extraction?.processes ?? [];
  const opportunities = extraction?.opportunities ?? [];
  const allRankedUseCases = rankedUseCases ?? [];
  const topFive = allRankedUseCases.filter((r) => r.isTopFive);

  // Total use case count (from whatever stage is available)
  const useCaseCount = allRankedUseCases.length || evaluatedUseCases?.length || useCases?.length || 0;

  function isTabDisabled(id: Section): boolean {
    switch (id) {
      case 'profil': return !research || research.status !== 'completed';
      case 'ausgangslage': return false; // Always accessible — findings, extraction, or dimensions may exist
      case 'handlungsfelder': return useCaseCount === 0;
      case 'roadmap': return true;
      case 'artefakte': return true;
      case 'daten': return false;
      default: return false;
    }
  }

  function getCount(id: Section): number | null {
    switch (id) {
      case 'ausgangslage': return (synthesis?.themes.length ?? 0) || painPoints.length || null;
      case 'handlungsfelder': return useCaseCount || null;
      case 'daten': return sources.length || null;
      default: return null;
    }
  }

  function handleTabClick(id: Section) {
    setActiveSection(id);
    // Also update panel context so chat can stay in sync
    dispatchPanelEvent({ type: 'navigate_tab', tab: id as PanelTab });
  }

  // Compute pipeline completion count for sidebar meta
  const completedStages = [
    pipelineProgress.extraction,
    pipelineProgress.synthesis,
    pipelineProgress.generation,
    pipelineProgress.evaluation,
    pipelineProgress.ranking,
  ].filter(Boolean).length;

  return (
    <div className="flex h-full min-h-0">
      {/* Sidebar Navigation */}
      <nav className="w-56 shrink-0 border-r border-border/40 overflow-y-auto no-scrollbar flex flex-col bg-gradient-to-b from-background/60 to-background/20">
        {/* Client Identity Header */}
        <div className="px-4 pt-5 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary/20 via-primary/10 to-transparent flex items-center justify-center ring-1 ring-primary/10 shrink-0">
              <Building2 size={16} className="text-primary" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold tracking-tight truncate">{clientName}</h2>
              {clientIndustry && (
                <span className="text-[10px] text-muted-foreground/60 font-medium">{clientIndustry}</span>
              )}
            </div>
          </div>

          {/* Meta stats row */}
          <div className="flex items-center gap-3 mt-3 text-[10px] text-muted-foreground/50">
            {sources.length > 0 && (
              <span className="flex items-center gap-1">
                <Database size={10} className="shrink-0" />
                {sources.length} {sources.length === 1 ? 'Quelle' : 'Quellen'}
              </span>
            )}
            {completedStages > 0 && (
              <span className="flex items-center gap-1">
                <Sparkles size={10} className="shrink-0" />
                {completedStages}/5
              </span>
            )}
          </div>
        </div>

        {/* Separator */}
        <div className="mx-3 border-t border-border/30" />

        {/* Nav Sections (separated by dividers, no labels) */}
        <div className="flex-1 px-3 py-3">
          {NAV_SECTIONS.map((section, sectionIdx) => (
            <div key={sectionIdx}>
              {/* Divider between sections */}
              {sectionIdx > 0 && (
                <div className="mx-3 my-3 border-t border-border/30" />
              )}

              {/* Nav items */}
              <div className="space-y-0.5">
                {section.map(({ id, label, icon: Icon }) => {
                  const count = getCount(id);
                  const isActive = activeSection === id;
                  const disabled = isTabDisabled(id);

                  return (
                    <button
                      key={id}
                      onClick={() => !disabled && handleTabClick(id)}
                      className={`
                        group relative w-full flex items-center gap-3 px-3 py-2 text-sm rounded-xl transition-all duration-200
                        ${isActive
                          ? 'bg-primary/10 dark:bg-primary/8 text-primary font-medium sidebar-active-glow'
                          : disabled
                            ? 'text-muted-foreground/30 cursor-default'
                            : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60 dark:hover:bg-secondary/40'
                        }
                      `}
                    >
                      {/* Active indicator line */}
                      {isActive && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-full bg-primary" />
                      )}

                      {/* Icon */}
                      <span className={`
                        flex items-center justify-center w-7 h-7 rounded-lg shrink-0 transition-all duration-200
                        ${isActive
                          ? 'bg-primary/15 dark:bg-primary/12'
                          : disabled
                            ? ''
                            : 'group-hover:bg-muted/60 dark:group-hover:bg-muted/30'
                        }
                      `}>
                        <Icon size={15} className="shrink-0" />
                      </span>

                      {/* Label */}
                      <span className="flex-1 text-left truncate">{label}</span>

                      {/* Count badge */}
                      {count !== null && (
                        <span className={`
                          text-[10px] font-semibold tabular-nums min-w-[20px] text-center px-1.5 py-0.5 rounded-md transition-colors
                          ${isActive
                            ? 'bg-primary/15 text-primary'
                            : 'bg-muted/60 dark:bg-muted/40 text-muted-foreground/50'
                          }
                        `}>
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </nav>

      {/* Content Area */}
      <div className="flex-1 min-w-0 overflow-y-auto elegant-scrollbar px-8 py-7">
          {activeSection === 'übersicht' && (
            <TabLayout title="Übersicht" subtitle="Wie läuft dieses Projekt?" icon={LayoutDashboard}>
              <ÜbersichtSection
                clientId={clientId}
                extraction={extraction}
                synthesis={synthesis}
                allUseCases={allRankedUseCases}
                topFive={topFive}
                sources={sources}
                research={research}
                pipelineProgress={pipelineProgress}
                onNavigate={handleTabClick}
              />
            </TabLayout>
          )}
          {activeSection === 'profil' && (
            <TabLayout title="Profil" subtitle="Wer ist dieses Unternehmen?" icon={Building2}>
              <ProfilSection research={research} clientName={clientName} clientId={clientId} />
            </TabLayout>
          )}
          {activeSection === 'ausgangslage' && (
            <TabLayout title="Ausgangslage" subtitle="Wo stehen sie heute?" icon={ClipboardCheck} count={painPoints.length + processes.length + opportunities.length}>
              <AusgangslageSection
                extraction={extraction}
                synthesis={synthesis}
                painPoints={painPoints}
                processes={processes}
                opportunities={opportunities}
                clientId={clientId}
                dimensionAnswers={dimensionAnswers ?? []}
                onDimensionsChange={onDimensionsChange}
              />
            </TabLayout>
          )}
          {activeSection === 'handlungsfelder' && (
            <TabLayout title="Handlungsfelder" subtitle="Wo handeln und was tun?" icon={Lightbulb} count={useCaseCount}>
              <HandlungsfelderSection
                useCases={useCases}
                evaluatedUseCases={evaluatedUseCases}
                allRankedUseCases={allRankedUseCases}
                topFive={topFive}
                pipelineProgress={pipelineProgress}
              />
            </TabLayout>
          )}
          {activeSection === 'roadmap' && (
            <TabLayout title="Roadmap" subtitle="Wann und in welcher Reihenfolge umsetzen?" icon={Map}>
              <PlaceholderSection
                message="Wird in Workshop 3 erarbeitet. Hier erscheint der Umsetzungsplan mit Phasen, Meilensteinen und Abhaengigkeiten."
              />
            </TabLayout>
          )}
          {activeSection === 'daten' && (
            <TabLayout title="Daten" subtitle="Welche Daten liegen vor?" icon={Database} count={sources.length}>
              <DatenSection sources={sources} clientId={clientId} clientName={clientName} onSourcesChange={onSourcesChange} />
            </TabLayout>
          )}
          {activeSection === 'artefakte' && (
            <TabLayout title="Artefakte" subtitle="Was liefern wir dem Kunden?" icon={Package}>
              <PlaceholderSection
                message="Noch keine Artefakte vorhanden. Artefakte werden erstellt wenn Analyse-Ergebnisse exportiert oder Praesentationen generiert werden."
              />
            </TabLayout>
          )}
        </div>
      </div>
  );
}

// ─── Tab 1: Übersicht (Executive Dashboard) ─────────────

type HealthStatus = 'on_track' | 'needs_attention' | 'stalled';

function ÜbersichtSection({
  clientId,
  extraction,
  synthesis,
  allUseCases,
  topFive,
  sources,
  research,
  pipelineProgress,
  onNavigate,
}: {
  clientId: string;
  extraction: ExtractionResult | null;
  synthesis: StrategicSynthesis | null;
  allUseCases: RankedUseCase[];
  topFive: RankedUseCase[];
  sources: ClientSource[];
  research: ClientResearch | null;
  pipelineProgress: ResultsPanelProps['pipelineProgress'];
  onNavigate: (id: Section) => void;
}) {
  const hasAnyResults = extraction || allUseCases.length > 0 || (research && research.status === 'completed');
  const topThree = topFive.slice(0, 3);

  // ── Derived: Milestone ──
  const hasCompletedResearch = research?.status === 'completed';
  const milestone = allUseCases.length > 0
    ? 'WS1 Use Cases'
    : extraction
      ? 'Analyse'
      : sources.length > 0
        ? 'Onboarding'
        : hasCompletedResearch
          ? 'Research'
          : 'Neu';

  const milestoneColor = allUseCases.length > 0
    ? 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20'
    : extraction
      ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
      : hasCompletedResearch
        ? 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20'
        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';

  // ── Derived: Health ──
  const health: HealthStatus = useMemo(() => {
    const hasSources = sources.length > 0;
    const hasExtraction = pipelineProgress.extraction;
    const completedCount = Object.values(pipelineProgress).filter(Boolean).length;

    if (hasSources && !hasExtraction) return 'stalled';
    if (hasExtraction && !pipelineProgress.ranking) return 'needs_attention';
    if (hasSources && sources.length < 2 && hasExtraction) return 'needs_attention';
    if (completedCount === 5 || (!hasSources && !hasExtraction)) return 'on_track';
    return 'on_track';
  }, [sources, pipelineProgress]);

  const healthConfig = {
    on_track: { dot: 'bg-green-500', label: 'Auf Kurs' },
    needs_attention: { dot: 'bg-amber-500', label: 'Aufmerksamkeit nötig' },
    stalled: { dot: 'bg-red-500', label: 'Blockiert' },
  }[health];

  // ── Derived: Next Action ──
  const nextAction = useMemo(() => {
    if (sources.length === 0) return null;
    if (!pipelineProgress.extraction) return { label: 'Analyse starten', tab: 'daten' as Section };
    if (!pipelineProgress.generation) return { label: 'Use Cases generieren', tab: 'ausgangslage' as Section };
    if (!pipelineProgress.ranking) return { label: 'Ranking erstellen', tab: 'handlungsfelder' as Section };
    if (sources.length < 2) return { label: 'Weitere Quellen hinzufügen', tab: 'daten' as Section };
    return null;
  }, [sources, pipelineProgress]);

  // ── Derived: Kernaussagen ──
  const kernaussagen = useMemo(() => {
    if (synthesis?.keyFindings && synthesis.keyFindings.length > 0) {
      return synthesis.keyFindings.slice(0, 5);
    }
    if (synthesis?.themes && synthesis.themes.length > 0) {
      return synthesis.themes.slice(0, 5).map(t => t.soWhat);
    }
    return [];
  }, [synthesis]);

  // ── Derived: Source Quality ──
  const sourceQuality = useMemo(() => {
    const analyzedCount = sources.filter(s => {
      const er = s.metadata?.extraction_results as Record<string, unknown> | undefined;
      return er != null;
    }).length;

    const typeMap: Record<string, number> = {};
    for (const s of sources) {
      typeMap[s.type] = (typeMap[s.type] || 0) + 1;
    }
    const byType = Object.entries(typeMap).map(([type, count]) => ({ type, count }));

    const newestDate = sources.length > 0
      ? Math.max(...sources.map(s => new Date(s.created_at).getTime()))
      : 0;
    const daysSinceNewest = newestDate ? (Date.now() - newestDate) / (1000 * 60 * 60 * 24) : Infinity;
    const freshness: 'fresh' | 'aging' | 'stale' = daysSinceNewest < 7 ? 'fresh' : daysSinceNewest < 30 ? 'aging' : 'stale';

    const pipelineStagesDone = Object.values(pipelineProgress).filter(Boolean).length;
    const sourceRatio = sources.length > 0 ? analyzedCount / sources.length : 0;
    const confidence: 'high' | 'medium' | 'low' = pipelineStagesDone >= 4 && sourceRatio >= 0.8 ? 'high'
      : pipelineStagesDone >= 2 ? 'medium'
      : 'low';

    return { totalSources: sources.length, analyzedSources: analyzedCount, byType, freshness, confidence };
  }, [sources, pipelineProgress]);

  // ── Derived: Gaps ──
  const gaps = useMemo(() => {
    const items: { id: string; icon: typeof AlertTriangle; severity: 'warning' | 'info'; text: string; action?: { label: string; tab: Section } }[] = [];

    if (sources.length > 0 && !pipelineProgress.extraction) {
      items.push({
        id: 'no-extraction',
        icon: AlertTriangle,
        severity: 'warning',
        text: `${sources.length} Quelle${sources.length > 1 ? 'n' : ''} vorhanden, aber noch nicht analysiert.`,
        action: { label: 'Zur Analyse', tab: 'daten' },
      });
    }

    const analyzedCount = sources.filter(s => (s.metadata?.extraction_results as Record<string, unknown> | undefined) != null).length;
    if (analyzedCount > 0 && analyzedCount < sources.length) {
      items.push({
        id: 'partial-analysis',
        icon: Info,
        severity: 'info',
        text: `${sources.length - analyzedCount} von ${sources.length} Quellen noch nicht analysiert.`,
        action: { label: 'Daten ansehen', tab: 'daten' },
      });
    }

    if (extraction && extraction.painPoints.length > 0 && allUseCases.length === 0) {
      items.push({
        id: 'no-usecases',
        icon: AlertTriangle,
        severity: 'warning',
        text: `${extraction.painPoints.length} Pain Points extrahiert, aber noch keine Use Cases generiert.`,
        action: { label: 'Use Cases generieren', tab: 'ausgangslage' },
      });
    }

    if (allUseCases.length > 0 && !pipelineProgress.ranking) {
      items.push({
        id: 'no-ranking',
        icon: Info,
        severity: 'info',
        text: `${allUseCases.length} Use Cases vorhanden, aber noch kein Ranking erstellt.`,
        action: { label: 'Ranking starten', tab: 'handlungsfelder' },
      });
    }

    if (sources.length >= 2) {
      const types = new Set(sources.map(s => s.type));
      if (types.size === 1) {
        items.push({
          id: 'low-diversity',
          icon: Info,
          severity: 'info',
          text: 'Alle Quellen sind vom gleichen Typ. Verschiedene Perspektiven erhoehen die Qualität.',
          action: { label: 'Daten ergänzen', tab: 'daten' },
        });
      }
    }

    if (sources.length === 1 && pipelineProgress.extraction) {
      items.push({
        id: 'single-source',
        icon: Info,
        severity: 'info',
        text: 'Nur eine Quelle analysiert. Weitere Quellen verbessern die Analyse.',
        action: { label: 'Weitere Quelle', tab: 'daten' },
      });
    }

    return items;
  }, [sources, extraction, allUseCases, pipelineProgress]);

  // ── Lage-Bericht text ──
  const briefText = synthesis?.executiveBrief ?? extraction?.summary ?? (research?.status === 'completed' ? research.overall_summary : null);

  // ── Empty state ──
  if (!hasAnyResults && sources.length === 0) {
    return (
      <EmptyState
        icon={Sparkles}
        text="Noch keine Ergebnisse vorhanden. Teile ein Interview-Transkript im Chat, um die Analyse zu starten."
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* ═══ Zone 1: "Was ist hier los?" ═══ */}
      <section className="space-y-4 opacity-0 animate-fade-up stagger-1">
        {/* Lage-Bericht */}
        {briefText ? (
          <p className="text-base text-foreground/90 leading-relaxed font-medium">
            {briefText}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground/40 italic">
            Noch kein Lagebericht verfügbar. Starte eine Analyse, um eine Zusammenfassung zu erhalten.
          </p>
        )}

        {/* Status-Leiste */}
        <div className="flex items-center gap-3 flex-wrap">
          <Badge className={`${milestoneColor} font-semibold text-xs`}>{milestone}</Badge>

          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${healthConfig.dot}`} />
            <span className="text-xs text-muted-foreground/60">{healthConfig.label}</span>
          </div>

          {nextAction && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate(nextAction.tab)}
              className="ml-auto text-xs text-primary hover:text-primary h-7 gap-1"
            >
              {nextAction.label}
              <ArrowRight size={12} />
            </Button>
          )}
        </div>
      </section>

      {/* ═══ Zone 1.5: Nächste Termine ═══ */}
      <section className="opacity-0 animate-fade-up stagger-2">
        <div className="rounded-xl border border-border/40 p-4">
          <h4 className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-wide mb-3">Nächste Termine</h4>
          <p className="text-xs text-muted-foreground/40 italic">
            Noch keine Termine geplant. Workshops und Interviews koennen später hier angezeigt werden.
          </p>
        </div>
      </section>

      {/* ═══ Zone 2: "Was sind die Ergebnisse?" ═══ */}
      <section className="space-y-5 opacity-0 animate-fade-up stagger-3">
        {/* Kernaussagen */}
        {kernaussagen.length > 0 ? (
          <div>
            <SubsectionTitle label="Kernaussagen" />
            <div className="space-y-2">
              {kernaussagen.map((finding, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary/60 mt-1.5 shrink-0" />
                  <span className="text-sm text-foreground/70 leading-relaxed">{finding}</span>
                </div>
              ))}
            </div>
          </div>
        ) : extraction ? (
          <div>
            <SubsectionTitle label="Kernaussagen" />
            <p className="text-xs text-muted-foreground/40">Kernaussagen werden nach der Synthese erstellt.</p>
          </div>
        ) : null}

        {/* Two-column: Top Use Cases + Datengrundlage */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Top Use Cases compact */}
          <div className="rounded-xl border border-border/40 p-4">
            <h4 className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-wide mb-3">Top Use Cases</h4>
            {topThree.length > 0 ? (
              <div className="space-y-2">
                {topThree.map((r) => (
                  <button
                    key={r.useCase.id}
                    onClick={() => onNavigate('handlungsfelder')}
                    className="w-full flex items-center gap-3 text-left hover:bg-muted/20 rounded-lg px-2 py-1.5 -mx-2 transition-colors group"
                  >
                    <span className="w-6 h-6 rounded-md bg-primary/10 flex items-center justify-center text-primary text-xs font-bold shrink-0">
                      {r.rank}
                    </span>
                    <span className="text-sm text-foreground/80 flex-1 truncate group-hover:text-primary transition-colors">
                      {r.useCase.title}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums font-medium shrink-0">
                      {r.compositeScore.toFixed(1)}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground/40">Top Use Cases erscheinen nach dem Ranking.</p>
            )}
          </div>

          {/* Datengrundlage */}
          <div className="rounded-xl border border-border/40 p-4">
            <h4 className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-wide mb-3">Datengrundlage</h4>

            {sourceQuality.totalSources > 0 ? (
              <>
                {/* Source type chips */}
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {sourceQuality.byType.map(({ type, count }) => {
                    const config = SOURCE_TYPE_CONFIG[type] ?? SOURCE_TYPE_CONFIG.other;
                    const TypeIcon = config.icon;
                    return (
                      <span key={type} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border ${config.color}`}>
                        <TypeIcon size={10} />
                        {count}
                      </span>
                    );
                  })}
                </div>

                {/* Stats row */}
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span>{sourceQuality.analyzedSources}/{sourceQuality.totalSources} analysiert</span>
                  <span className="flex items-center gap-1">
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      sourceQuality.freshness === 'fresh' ? 'bg-green-500' :
                      sourceQuality.freshness === 'aging' ? 'bg-amber-500' : 'bg-red-500'
                    }`} />
                    {sourceQuality.freshness === 'fresh' ? 'Aktuell' :
                     sourceQuality.freshness === 'aging' ? 'Wird aelter' : 'Veraltet'}
                  </span>
                </div>

                {/* Confidence bar */}
                <div className="mt-2.5 flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground/50">Konfidenz</span>
                  <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-500 ${
                      sourceQuality.confidence === 'high' ? 'bg-green-500 w-full' :
                      sourceQuality.confidence === 'medium' ? 'bg-amber-500 w-2/3' : 'bg-red-500 w-1/3'
                    }`} />
                  </div>
                  <span className="text-[10px] text-muted-foreground/50">
                    {sourceQuality.confidence === 'high' ? 'Hoch' :
                     sourceQuality.confidence === 'medium' ? 'Mittel' : 'Niedrig'}
                  </span>
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground/40">Noch keine Quellen vorhanden.</p>
            )}
          </div>
        </div>
      </section>

      {/* ═══ Zone 3: "Was muss ich tun?" ═══ */}
      <section className="space-y-5 opacity-0 animate-fade-up stagger-4">
        {/* Handlungsbedarf */}
        {gaps.length > 0 && (
          <div>
            <SubsectionTitle label="Handlungsbedarf" />
            <div className="space-y-2">
              {gaps.map((gap) => {
                const GapIcon = gap.icon;
                return (
                  <div key={gap.id} className={`flex items-start gap-3 rounded-xl border p-3 ${
                    gap.severity === 'warning'
                      ? 'border-amber-500/20 bg-amber-500/5'
                      : 'border-border/40 bg-muted/5'
                  }`}>
                    <GapIcon size={14} className={`mt-0.5 shrink-0 ${
                      gap.severity === 'warning' ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground/60'
                    }`} />
                    <p className="flex-1 min-w-0 text-sm text-foreground/70">{gap.text}</p>
                    {gap.action && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onNavigate(gap.action!.tab)}
                        className="text-xs h-6 shrink-0"
                      >
                        {gap.action.label}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Berater-Notiz */}
        <BeraterNotiz clientId={clientId} />
      </section>
    </div>
  );
}

/** Inline editable note persisted per client via /api/clients/[id]/note */
function BeraterNotiz({ clientId }: { clientId: string }) {
  const [note, setNote] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetch(`/api/clients/${clientId}/note`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.note != null) setNote(data.note);
        setIsLoaded(true);
      })
      .catch(() => setIsLoaded(true));
  }, [clientId]);

  const handleChange = useCallback((value: string) => {
    setNote(value);
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      setIsSaving(true);
      fetch(`/api/clients/${clientId}/note`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: value }),
      }).finally(() => setIsSaving(false));
    }, 1500);
  }, [clientId]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, []);

  if (!isLoaded) return null;

  return (
    <div>
      <SubsectionTitle label="Berater-Notiz" />
      <div className="relative">
        <Textarea
          value={note}
          onChange={(e) => handleChange(e.target.value)}
          placeholder="Notizen für dieses Kundenprojekt..."
          className="min-h-[80px] resize-y text-sm bg-transparent border-border/30 focus:border-primary/40"
          rows={3}
        />
        {isSaving && (
          <span className="absolute bottom-2 right-2 text-[10px] text-muted-foreground/40">
            Speichert...
          </span>
        )}
      </div>
    </div>
  );
}

// ProfilSection is now imported from @/components/profil-section

// ─── Tab 3: Ausgangslage (Dual Mode) ─────────────────────

function AusgangslageSection({
  extraction,
  synthesis,
  painPoints,
  processes,
  opportunities,
  clientId,
  dimensionAnswers,
  onDimensionsChange,
}: {
  extraction: ExtractionResult | null;
  synthesis: StrategicSynthesis | null;
  painPoints: PainPoint[];
  processes: Process[];
  opportunities: Opportunity[];
  clientId: string;
  dimensionAnswers: DimensionAnswer[];
  onDimensionsChange?: () => void;
}) {
  const hasExtraction = !!extraction;

  return (
    <div className="space-y-8">
      {/* v3 Findings Model — 8 Dimensions with Citations */}
      <AusgangslageFindingsView clientId={clientId} />

      {/* Legacy extraction results (shown if v3 findings empty but old extraction exists) */}
      {hasExtraction && (
        synthesis && synthesis.themes.length > 0
          ? <AusgangslageSynthesisMode synthesis={synthesis} painPoints={painPoints} processes={processes} opportunities={opportunities} />
          : <AusgangslageExtractionMode extraction={extraction} painPoints={painPoints} processes={processes} opportunities={opportunities} />
      )}
    </div>
  );
}

function AusgangslageExtractionMode({
  extraction,
  painPoints,
  processes,
  opportunities,
}: {
  extraction: ExtractionResult;
  painPoints: PainPoint[];
  processes: Process[];
  opportunities: Opportunity[];
}) {
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());

  function toggleCard(key: string) {
    setExpandedCards((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function truncate(text: string, maxLength: number = 100): string {
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength).trim() + '...';
  }

  return (
    <div className="space-y-10">
      {extraction.summary && (
        <div className="glass-card rounded-xl p-5 border border-blue-500/20 bg-blue-500/5">
          <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider mb-2">Zusammenfassung</h3>
          <p className="text-sm text-foreground/80 leading-relaxed">{extraction.summary}</p>
        </div>
      )}

      {/* Pain Points */}
      {painPoints.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-1 h-5 rounded-full bg-red-500/60" />
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Pain Points ({painPoints.length})
            </h3>
          </div>
          <div className="space-y-3">
            {painPoints.map((pp, i) => {
              const cardKey = `pp-${i}`;
              const isExpanded = expandedCards.has(cardKey);
              const hasDetails = !!pp.quote || pp.description.length > 100;

              return (
                <div
                  key={i}
                  id={cardKey}
                  onClick={() => hasDetails && toggleCard(cardKey)}
                  className={`glass-card rounded-xl border border-border/50 border-l-4 border-l-red-500/50 overflow-hidden transition-all ${hasDetails ? 'cursor-pointer hover:bg-muted/20' : ''}`}
                >
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{pp.title}</span>
                          {hasDetails && !isExpanded && (
                            <ChevronDown size={14} className="text-muted-foreground/40 shrink-0" />
                          )}
                          {hasDetails && isExpanded && (
                            <ChevronUp size={14} className="text-muted-foreground/40 shrink-0" />
                          )}
                        </div>
                        <p className={`text-sm text-muted-foreground mt-1 leading-relaxed ${!isExpanded ? 'line-clamp-2' : ''}`}>
                          {isExpanded ? pp.description : truncate(pp.description)}
                        </p>
                      </div>
                      <Badge className={`${severityColor(pp.severity)} shrink-0`}>{pp.severity}</Badge>
                    </div>
                    {isExpanded && pp.quote && (
                      <blockquote className="mt-3 border-l-2 border-muted-foreground/15 pl-3 italic text-xs text-muted-foreground/50">
                        &ldquo;{pp.quote}&rdquo;
                      </blockquote>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Processes */}
      {processes.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-1 h-5 rounded-full bg-blue-500/60" />
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Prozesse ({processes.length})
            </h3>
          </div>
          <div className="space-y-3">
            {processes.map((proc, i) => {
              const cardKey = `proc-${i}`;
              const isExpanded = expandedCards.has(cardKey);
              const hasDetails = proc.steps.length > 0 || proc.inefficiencies.length > 0;

              return (
                <div
                  key={i}
                  id={cardKey}
                  onClick={() => hasDetails && toggleCard(cardKey)}
                  className={`glass-card rounded-xl border border-border/50 border-l-4 border-l-blue-500/50 overflow-hidden transition-all ${hasDetails ? 'cursor-pointer hover:bg-muted/20' : ''}`}
                >
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{proc.name}</span>
                          {hasDetails && (
                            <span className="text-xs text-muted-foreground/50">
                              {proc.steps.length > 0 && `${proc.steps.length} Schritte`}
                              {proc.steps.length > 0 && proc.inefficiencies.length > 0 && ' · '}
                              {proc.inefficiencies.length > 0 && `${proc.inefficiencies.length} Ineffizienzen`}
                            </span>
                          )}
                          {hasDetails && !isExpanded && (
                            <ChevronDown size={14} className="text-muted-foreground/40 shrink-0 ml-auto" />
                          )}
                          {hasDetails && isExpanded && (
                            <ChevronUp size={14} className="text-muted-foreground/40 shrink-0 ml-auto" />
                          )}
                        </div>
                        <p className={`text-sm text-muted-foreground mt-1 leading-relaxed ${!isExpanded ? 'line-clamp-2' : ''}`}>
                          {isExpanded ? proc.description : truncate(proc.description)}
                        </p>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 space-y-3 pt-3 border-t border-border/30">
                        {proc.steps.length > 0 && (
                          <div>
                            <h4 className="font-semibold text-xs mb-2">Schritte:</h4>
                            <ol className="list-decimal list-inside text-sm space-y-1 text-muted-foreground">
                              {proc.steps.map((step, si) => <li key={si}>{step}</li>)}
                            </ol>
                          </div>
                        )}
                        {proc.inefficiencies.length > 0 && (
                          <div>
                            <h4 className="font-semibold text-xs mb-2 text-amber-600 dark:text-amber-400">Ineffizienzen:</h4>
                            <ul className="list-disc list-inside text-sm space-y-1 text-amber-700 dark:text-amber-300/80">
                              {proc.inefficiencies.map((ineff, ii) => <li key={ii}>{ineff}</li>)}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Opportunities */}
      {opportunities.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-1 h-5 rounded-full bg-green-500/60" />
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Opportunities ({opportunities.length})
            </h3>
          </div>
          <div className="space-y-3">
            {opportunities.map((opp, i) => {
              const cardKey = `opp-${i}`;
              const isExpanded = expandedCards.has(cardKey);
              const hasDetails = opp.relatedPainPoints.length > 0 || opp.description.length > 100;

              return (
                <div
                  key={i}
                  id={cardKey}
                  onClick={() => hasDetails && toggleCard(cardKey)}
                  className={`glass-card rounded-xl border border-border/50 border-l-4 border-l-green-500/50 overflow-hidden transition-all ${hasDetails ? 'cursor-pointer hover:bg-muted/20' : ''}`}
                >
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{opp.title}</span>
                          {hasDetails && !isExpanded && (
                            <ChevronDown size={14} className="text-muted-foreground/40 shrink-0" />
                          )}
                          {hasDetails && isExpanded && (
                            <ChevronUp size={14} className="text-muted-foreground/40 shrink-0" />
                          )}
                        </div>
                        <p className={`text-sm text-muted-foreground mt-1 leading-relaxed ${!isExpanded ? 'line-clamp-2' : ''}`}>
                          {isExpanded ? opp.description : truncate(opp.description)}
                        </p>
                      </div>
                      <Badge className={`${severityColor(opp.impact)} shrink-0`}>{opp.impact}</Badge>
                    </div>

                    {isExpanded && opp.relatedPainPoints.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-border/30">
                        <span className="text-xs text-muted-foreground/60 mr-2">Verknuepft mit:</span>
                        <div className="inline-flex flex-wrap gap-1.5 mt-1">
                          {opp.relatedPainPoints.map((pp, pi) => (
                            <Badge key={pi} variant="secondary" className="text-xs bg-red-500/10 text-red-600 dark:text-red-400">{pp}</Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function AusgangslageSynthesisMode({
  synthesis,
  painPoints,
  processes,
  opportunities,
}: {
  synthesis: StrategicSynthesis;
  painPoints: PainPoint[];
  processes: Process[];
  opportunities: Opportunity[];
}) {
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const sortedThemes = [...synthesis.themes].sort((a, b) => a.priority - b.priority);
  const [collapsedSections, setCollapsedSections] = useState<Set<number>>(
    () => new Set(sortedThemes.slice(1).map((_, i) => i + 1))
  );

  function findPainPoint(title: string): PainPoint | undefined {
    const t = title.toLowerCase().trim();
    return painPoints.find((pp) => pp.title.toLowerCase().trim() === t);
  }
  function findProcess(name: string): Process | undefined {
    const n = name.toLowerCase().trim();
    return processes.find((p) => p.name.toLowerCase().trim() === n);
  }
  function findOpportunity(title: string): Opportunity | undefined {
    const t = title.toLowerCase().trim();
    return opportunities.find((o) => o.title.toLowerCase().trim() === t);
  }

  function toggleItem(key: string) {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleSection(index: number) {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  return (
    <div className="space-y-8">
      {/* Executive Brief + Key Findings */}
      <div className="glass-card rounded-xl p-5 border border-blue-500/20 bg-blue-500/5">
        <p className="text-sm text-foreground/80 leading-relaxed">{synthesis.executiveBrief}</p>
        {synthesis.keyFindings.length > 0 && (
          <div className="mt-4 space-y-1.5">
            {synthesis.keyFindings.map((finding, i) => (
              <div key={i} className="flex gap-2 text-sm">
                <span className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5">&bull;</span>
                <span className="text-foreground/70">{finding}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Handlungsfelder */}
      {sortedThemes.map((theme, i) => {
        const isCollapsed = collapsedSections.has(i);

        return (
          <section key={i} id={`theme-${i}`} className="glass-card rounded-xl border border-border/50 overflow-hidden">
            <button
              onClick={() => toggleSection(i)}
              className="w-full flex items-center gap-3 p-4 hover:bg-muted/20 transition-colors"
            >
              <Badge className={`${priorityColor(theme.priority)} shrink-0`}>P{theme.priority}</Badge>
              <h3 className="text-base font-semibold flex-1 text-left">{theme.theme}</h3>
              <span className="text-xs text-muted-foreground/50 tabular-nums shrink-0">
                {theme.painPoints.length} PP &middot; {theme.affectedProcesses.length} Proc
              </span>
              <ChevronDown size={16} className={`text-muted-foreground/40 shrink-0 transition-transform ${isCollapsed ? '' : 'rotate-180'}`} />
            </button>

            {!isCollapsed && (
              <div className="px-5 pb-5 space-y-5 border-t border-border/30">
                {/* Executive Summary */}
                <p className="text-sm text-muted-foreground leading-relaxed pt-4">{theme.executiveSummary}</p>

                {/* So-What */}
                <div className="border-l-2 border-amber-500/40 pl-4 py-1 bg-amber-500/5 rounded-r-lg">
                  <p className="text-sm text-amber-700 dark:text-amber-200/80 italic">{theme.soWhat}</p>
                </div>

                {/* Pain Points */}
                {theme.painPoints.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-5 rounded-full bg-red-500/60" />
                      <h4 className="text-xs font-semibold text-red-600 dark:text-red-400 uppercase tracking-wider">Pain Points ({theme.painPoints.length})</h4>
                    </div>
                    <div className="space-y-2 pl-4">
                      {theme.painPoints.map((pp, pi) => {
                        const itemKey = `pp-${i}-${pi}`;
                        const isItemExpanded = expandedItems.has(itemKey);
                        const fullPP = findPainPoint(pp.title);
                        const hasDetails = !!fullPP;
                        return (
                          <div
                            key={pi}
                            className="border-l-2 border-red-500/20 bg-red-500/5 rounded-r-lg overflow-hidden"
                          >
                            <button
                              onClick={() => toggleItem(itemKey)}
                              className="w-full text-left p-3 hover:bg-red-500/10 transition-colors"
                            >
                              <div className="flex items-start gap-2">
                                <Badge className={`${severityColor(pp.severity)} text-xs shrink-0`}>{pp.severity}</Badge>
                                <div className="flex-1 min-w-0">
                                  <span className="text-sm font-medium">{pp.title}</span>
                                  <p className="text-xs text-muted-foreground mt-1">{pp.businessImpact}</p>
                                </div>
                                <ChevronDown size={14} className={`text-muted-foreground/40 shrink-0 mt-1 transition-transform ${isItemExpanded ? 'rotate-180' : ''}`} />
                              </div>
                            </button>
                            {isItemExpanded && hasDetails && fullPP && (
                              <div className="px-3 pb-3 pt-0 space-y-2 border-t border-red-500/10">
                                <p className="text-sm text-muted-foreground leading-relaxed">{fullPP.description}</p>
                                {fullPP.quote && (
                                  <blockquote className="border-l-2 border-muted-foreground/20 pl-3 italic text-xs text-muted-foreground/60">
                                    &ldquo;{fullPP.quote}&rdquo;
                                  </blockquote>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Processes */}
                {theme.affectedProcesses.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-5 rounded-full bg-blue-500/60" />
                      <h4 className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Betroffene Prozesse ({theme.affectedProcesses.length})</h4>
                    </div>
                    <div className="space-y-2 pl-4">
                      {theme.affectedProcesses.map((proc, pi) => {
                        const itemKey = `proc-${i}-${pi}`;
                        const isItemExpanded = expandedItems.has(itemKey);
                        const fullProc = findProcess(proc.name);
                        const hasDetails = !!fullProc;
                        return (
                          <div
                            key={pi}
                            className="border-l-2 border-blue-500/20 bg-blue-500/5 rounded-r-lg overflow-hidden"
                          >
                            <button
                              onClick={() => toggleItem(itemKey)}
                              className="w-full text-left p-3 hover:bg-blue-500/10 transition-colors"
                            >
                              <div className="flex items-start gap-2">
                                <div className="flex-1 min-w-0">
                                  <span className="text-sm font-medium">{proc.name}</span>
                                  <p className="text-xs text-muted-foreground mt-1">{proc.howAffected}</p>
                                </div>
                                <ChevronDown size={14} className={`text-muted-foreground/40 shrink-0 mt-1 transition-transform ${isItemExpanded ? 'rotate-180' : ''}`} />
                              </div>
                            </button>
                            {isItemExpanded && hasDetails && fullProc && (
                              <div className="px-3 pb-3 pt-0 space-y-2 border-t border-blue-500/10">
                                <p className="text-sm text-muted-foreground leading-relaxed">{fullProc.description}</p>
                                {fullProc.steps && fullProc.steps.length > 0 && (
                                  <div>
                                    <h5 className="text-xs font-semibold mb-1.5">Prozessschritte:</h5>
                                    <ol className="list-decimal list-inside text-xs text-muted-foreground space-y-0.5">
                                      {fullProc.steps.map((step, si) => <li key={si}>{step}</li>)}
                                    </ol>
                                  </div>
                                )}
                                {fullProc.inefficiencies && fullProc.inefficiencies.length > 0 && (
                                  <div>
                                    <h5 className="text-xs font-semibold text-amber-600 dark:text-amber-400 mb-1.5">Ineffizienzen:</h5>
                                    <ul className="list-disc list-inside text-xs text-amber-700 dark:text-amber-300/80 space-y-0.5">
                                      {fullProc.inefficiencies.map((ineff, ii) => <li key={ii}>{ineff}</li>)}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Opportunities */}
                {theme.opportunities.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-5 rounded-full bg-green-500/60" />
                      <h4 className="text-xs font-semibold text-green-600 dark:text-green-400 uppercase tracking-wider">Opportunities ({theme.opportunities.length})</h4>
                    </div>
                    <div className="space-y-2 pl-4">
                      {theme.opportunities.map((opp, oi) => {
                        const itemKey = `opp-${i}-${oi}`;
                        const isItemExpanded = expandedItems.has(itemKey);
                        const fullOpp = findOpportunity(opp.title);
                        const hasDetails = !!fullOpp;
                        return (
                          <div
                            key={oi}
                            className="border-l-2 border-green-500/20 bg-green-500/5 rounded-r-lg overflow-hidden"
                          >
                            <button
                              onClick={() => toggleItem(itemKey)}
                              className="w-full text-left p-3 hover:bg-green-500/10 transition-colors"
                            >
                              <div className="flex items-start gap-2">
                                <div className="flex-1 min-w-0">
                                  <span className="text-sm font-medium">{opp.title}</span>
                                  <p className="text-xs text-muted-foreground mt-1">{opp.potentialValue}</p>
                                </div>
                                <ChevronDown size={14} className={`text-muted-foreground/40 shrink-0 mt-1 transition-transform ${isItemExpanded ? 'rotate-180' : ''}`} />
                              </div>
                            </button>
                            {isItemExpanded && hasDetails && fullOpp && (
                              <div className="px-3 pb-3 pt-0 space-y-2 border-t border-green-500/10">
                                <p className="text-sm text-muted-foreground leading-relaxed">{fullOpp.description}</p>
                                {fullOpp.relatedPainPoints && fullOpp.relatedPainPoints.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    <span className="text-xs text-muted-foreground/60">Verknuepft mit:</span>
                                    {fullOpp.relatedPainPoints.map((rpp, ri) => (
                                      <Badge key={ri} variant="secondary" className="text-xs bg-red-500/10 text-red-600 dark:text-red-400">{rpp}</Badge>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Recommendation */}
                <div className="border-l-2 border-green-500/40 pl-4 py-2 bg-green-500/5 rounded-r-lg">
                  <span className="text-xs font-semibold text-green-600 dark:text-green-400 uppercase tracking-wider">Empfehlung</span>
                  <p className="text-sm text-green-700 dark:text-green-200/80 mt-1">{theme.recommendation}</p>
                </div>
              </div>
            )}
          </section>
        );
      })}

      {/* Connection Matrix */}
      {synthesis.connectionMatrix.length > 0 && (
        <CollapsibleBlock title={`Verbindungskarte (${synthesis.connectionMatrix.length})`}>
          <div className="space-y-2">
            {synthesis.connectionMatrix.map((link, i) => (
              <div key={i} className="flex items-start gap-3 glass-card border border-border/50 rounded-lg px-4 py-3 text-sm">
                <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                  link.severity === 'critical' ? 'bg-red-500' :
                  link.severity === 'significant' ? 'bg-amber-500' : 'bg-green-500'
                }`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <Badge variant="secondary" className="text-xs bg-red-500/10 text-red-600 dark:text-red-400">{link.painPointTitle}</Badge>
                    <span className="text-muted-foreground">&#8594;</span>
                    <Badge variant="secondary" className="text-xs bg-blue-500/10 text-blue-600 dark:text-blue-400">{link.processName}</Badge>
                  </div>
                  <p className="text-muted-foreground text-xs">{link.relationship}</p>
                </div>
              </div>
            ))}
          </div>
        </CollapsibleBlock>
      )}
    </div>
  );
}

// ─── Tab 4: Handlungsfelder ──────────────────────────────

function HandlungsfelderSection({
  useCases,
  evaluatedUseCases,
  allRankedUseCases,
  topFive,
  pipelineProgress,
}: {
  useCases: UseCase[] | null;
  evaluatedUseCases: EvaluatedUseCase[] | null;
  allRankedUseCases: RankedUseCase[];
  topFive: RankedUseCase[];
  pipelineProgress: ResultsPanelProps['pipelineProgress'];
}) {
  // Determine which stage to display (highest available wins)
  const hasRankings = allRankedUseCases.length > 0;
  const hasEvaluations = (evaluatedUseCases?.length ?? 0) > 0;
  const hasUseCases = (useCases?.length ?? 0) > 0;

  if (!hasRankings && !hasEvaluations && !hasUseCases) {
    return (
      <EmptyState
        icon={Lightbulb}
        text={
          pipelineProgress.extraction
            ? 'Extraktion abgeschlossen. Use Cases erscheinen nach der Generierung.'
            : 'Noch keine Use Cases generiert. Teile ein Interview-Transkript im Chat.'
        }
      />
    );
  }

  // Stage 3: Full rankings available
  if (hasRankings) {
    const remaining = allRankedUseCases.filter((r) => !r.isTopFive);
    return (
      <div className="space-y-8">
        {topFive.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
              Top {topFive.length} Empfehlungen
            </h3>
            <div className="space-y-4">
              {topFive.map((r) => (
                <TopUseCaseCard key={r.useCase.id} ranked={r} />
              ))}
            </div>
          </div>
        )}
        {remaining.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
              Weitere Use Cases ({remaining.length})
            </h3>
            <div className="space-y-2">
              {remaining.map((r) => (
                <CompactUseCaseCard key={r.useCase.id} ranked={r} />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Stage 2: Evaluations but no rankings yet
  if (hasEvaluations) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <div className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
          <span>{evaluatedUseCases!.length} Use Cases bewertet — Ranking ausstehend</span>
        </div>
        <div className="space-y-4">
          {evaluatedUseCases!.map((euc) => (
            <EvaluatedUseCaseCard key={euc.useCase.id} evaluated={euc} />
          ))}
        </div>
      </div>
    );
  }

  // Stage 1: Only generated use cases, no evaluations yet
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <div className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
        <span>{useCases!.length} Use Cases generiert — Bewertung ausstehend</span>
      </div>
      <div className="space-y-4">
        {useCases!.map((uc) => (
          <BasicUseCaseCard key={uc.id} useCase={uc} />
        ))}
      </div>
    </div>
  );
}

// Stage 1: Basic use case card (generation only, no scores)
function BasicUseCaseCard({ useCase }: { useCase: UseCase }) {
  return (
    <Card id={`uc-${useCase.id}`} className="glass-card border-border/50 overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">{useCase.title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-red-500/5 border border-red-500/20 rounded-lg p-4">
          <h4 className="font-semibold text-xs text-red-600 dark:text-red-400 uppercase tracking-wider mb-1.5">Problem</h4>
          <p className="text-sm text-red-700 dark:text-red-300/90 leading-relaxed">{useCase.problemStatement}</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-1.5">Loesung</h4>
            <p className="text-sm text-foreground/80 leading-relaxed">{useCase.aiApproach}</p>
          </div>
          <div>
            <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-1.5">Nutzen</h4>
            <p className="text-sm text-green-600 dark:text-green-400 leading-relaxed">{useCase.expectedBenefit}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 pt-3 border-t border-border/30">
          {useCase.sourcePainPoints.map((ref, i) => (
            <Badge key={`pp-${i}`} variant="secondary" className="text-xs bg-red-500/10 text-red-600 dark:text-red-400">{ref}</Badge>
          ))}
          {useCase.sourceProcesses.map((ref, i) => (
            <Badge key={`pr-${i}`} variant="secondary" className="text-xs bg-blue-500/10 text-blue-600 dark:text-blue-400">{ref}</Badge>
          ))}
          {useCase.sourceOpportunities.map((ref, i) => (
            <Badge key={`op-${i}`} variant="secondary" className="text-xs bg-green-500/10 text-green-600 dark:text-green-400">{ref}</Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// Stage 2: Evaluated use case card (with scores, no rank)
function EvaluatedUseCaseCard({ evaluated }: { evaluated: EvaluatedUseCase }) {
  const { useCase, evaluation } = evaluated;
  return (
    <Card id={`uc-${useCase.id}`} className="glass-card border-border/50 overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="text-base font-semibold">{useCase.title}</CardTitle>
          <Badge variant="secondary" className="text-xs shrink-0">{complexityLabel(evaluation.technicalComplexity.score)}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-red-500/5 border border-red-500/20 rounded-lg p-4">
          <h4 className="font-semibold text-xs text-red-600 dark:text-red-400 uppercase tracking-wider mb-1.5">Problem</h4>
          <p className="text-sm text-red-700 dark:text-red-300/90 leading-relaxed">{useCase.problemStatement}</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-1.5">Loesung</h4>
            <p className="text-sm text-foreground/80 leading-relaxed">{useCase.aiApproach}</p>
          </div>
          <div>
            <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-1.5">Nutzen</h4>
            <p className="text-sm text-green-600 dark:text-green-400 leading-relaxed">{useCase.expectedBenefit}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <ScoreBar label="Feasibility" score={evaluation.feasibility.score} color="bg-blue-500" />
          <ScoreBar label="Impact" score={evaluation.businessImpact.score} color="bg-green-500" />
        </div>
        <div className="flex flex-wrap gap-1.5 pt-3 border-t border-border/30">
          {useCase.sourcePainPoints.map((ref, i) => (
            <Badge key={`pp-${i}`} variant="secondary" className="text-xs bg-red-500/10 text-red-600 dark:text-red-400">{ref}</Badge>
          ))}
          {useCase.sourceProcesses.map((ref, i) => (
            <Badge key={`pr-${i}`} variant="secondary" className="text-xs bg-blue-500/10 text-blue-600 dark:text-blue-400">{ref}</Badge>
          ))}
          {useCase.sourceOpportunities.map((ref, i) => (
            <Badge key={`op-${i}`} variant="secondary" className="text-xs bg-green-500/10 text-green-600 dark:text-green-400">{ref}</Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function TopUseCaseCard({ ranked }: { ranked: RankedUseCase }) {
  const { useCase, evaluation, rank, compositeScore } = ranked;
  return (
    <Card id={`uc-${useCase.id}`} className="glass-card border-primary/30 overflow-hidden">
      <div className="h-1 bg-gradient-to-r from-primary to-primary/50" />
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 text-primary text-sm font-bold">
              #{rank}
            </span>
            <CardTitle className="text-lg font-semibold">{useCase.title}</CardTitle>
          </div>
          <Badge variant="outline" className="shrink-0 text-primary border-primary/30 font-semibold tabular-nums">
            {compositeScore.toFixed(1)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Problem */}
        <div className="bg-red-500/5 border border-red-500/20 rounded-lg p-4">
          <h4 className="font-semibold text-xs text-red-600 dark:text-red-400 uppercase tracking-wider mb-1.5">Problem</h4>
          <p className="text-sm text-red-700 dark:text-red-300/90 leading-relaxed">{useCase.problemStatement}</p>
        </div>

        {/* Solution + Benefit */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-1.5">Loesung</h4>
            <p className="text-sm text-foreground/80 leading-relaxed">{useCase.aiApproach}</p>
          </div>
          <div>
            <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-1.5">Nutzen</h4>
            <p className="text-sm text-green-600 dark:text-green-400 leading-relaxed">{useCase.expectedBenefit}</p>
          </div>
        </div>

        {/* Evaluation Bars */}
        <div className="grid grid-cols-2 gap-4">
          <ScoreBar label="Feasibility" score={evaluation.feasibility.score} color="bg-blue-500" />
          <ScoreBar label="Impact" score={evaluation.businessImpact.score} color="bg-green-500" />
        </div>

        {/* Complexity */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Complexity:</span>
          <Badge variant="secondary" className="text-xs">{complexityLabel(evaluation.technicalComplexity.score)}</Badge>
        </div>

        {/* Source Badges */}
        <div className="flex flex-wrap gap-1.5 pt-3 border-t border-border/30">
          {useCase.sourcePainPoints.map((ref, i) => (
            <Badge key={`pp-${i}`} variant="secondary" className="text-xs bg-red-500/10 text-red-600 dark:text-red-400">
              {ref}
            </Badge>
          ))}
          {useCase.sourceProcesses.map((ref, i) => (
            <Badge key={`pr-${i}`} variant="secondary" className="text-xs bg-blue-500/10 text-blue-600 dark:text-blue-400">
              {ref}
            </Badge>
          ))}
          {useCase.sourceOpportunities.map((ref, i) => (
            <Badge key={`op-${i}`} variant="secondary" className="text-xs bg-green-500/10 text-green-600 dark:text-green-400">
              {ref}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function CompactUseCaseCard({ ranked }: { ranked: RankedUseCase }) {
  const { useCase, rank, compositeScore } = ranked;
  return (
    <div id={`uc-${useCase.id}`} className="flex items-center gap-4 glass-card border border-border/50 rounded-xl px-4 py-3 hover:bg-muted/20 transition-colors">
      <span className="flex items-center justify-center w-7 h-7 rounded-full bg-muted text-muted-foreground text-xs font-bold shrink-0">
        #{rank}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{useCase.title}</div>
        <div className="text-xs text-muted-foreground truncate mt-0.5">{useCase.aiApproach}</div>
      </div>
      <span className="text-xs text-muted-foreground tabular-nums font-medium shrink-0">{compositeScore.toFixed(1)}</span>
    </div>
  );
}

function ScoreBar({ label, score, color }: { label: string; score: number; color: string }) {
  const pct = (score / 10) * 100;
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="text-xs font-semibold tabular-nums">{score}</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function complexityLabel(score: number): string {
  if (score <= 3) return 'Low';
  if (score <= 6) return 'Medium';
  return 'High';
}

// ─── Tab 6: Daten ─────────────────────────────────────────

const SOURCE_TYPE_CONFIG: Record<string, {
  label: string;
  labelPlural: string;
  chatLabel: string;
  placeholder: string;
  color: string;
  icon: typeof Mic;
  iconColor: string;
}> = {
  transcript: {
    label: 'Interview',
    labelPlural: 'Interviews',
    chatLabel: 'Interview-Transkript',
    placeholder: 'Transkript hier einfügen oder Datei ablegen...',
    color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
    icon: Mic,
    iconColor: 'text-purple-500 dark:text-purple-400',
  },
  questionnaire: {
    label: 'Fragebogen',
    labelPlural: 'Fragebögen',
    chatLabel: 'Fragebogen',
    placeholder: 'Fragebogen-Antworten hier einfügen oder Datei ablegen...',
    color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
    icon: ClipboardList,
    iconColor: 'text-blue-500 dark:text-blue-400',
  },
  research: {
    label: 'Research',
    labelPlural: 'Research',
    chatLabel: 'Recherche-Dokument',
    placeholder: 'Recherche hier einfügen oder Datei ablegen...',
    color: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20',
    icon: Globe,
    iconColor: 'text-green-500 dark:text-green-400',
  },
  document: {
    label: 'Dokument',
    labelPlural: 'Dokumente',
    chatLabel: 'Dokument',
    placeholder: 'Dokument-Inhalt hier einfügen oder Datei ablegen...',
    color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    icon: FileText,
    iconColor: 'text-amber-500 dark:text-amber-400',
  },
  other: {
    label: 'Sonstiges',
    labelPlural: 'Sonstiges',
    chatLabel: 'Datei',
    placeholder: 'Inhalt hier einfügen oder Datei ablegen...',
    color: 'bg-muted text-muted-foreground',
    icon: File,
    iconColor: 'text-muted-foreground',
  },
};

// Stable display order for source type groups
const SOURCE_TYPE_ORDER: string[] = ['transcript', 'questionnaire', 'research', 'document', 'other'];

function DatenSection({ sources, clientId, clientName, onSourcesChange }: { sources: ClientSource[]; clientId: string; clientName: string; onSourcesChange?: () => void }) {
  // Group sources by type
  const grouped: Record<string, ClientSource[]> = {};
  for (const source of sources) {
    if (!grouped[source.type]) grouped[source.type] = [];
    grouped[source.type].push(source);
  }

  // Aggregate extraction stats across all sources
  const totalExtractionResults = sources.reduce(
    (acc, s) => {
      const er = s.metadata?.extraction_results as { pain_points?: number; processes?: number; opportunities?: number } | undefined;
      if (er) {
        acc.pain_points += er.pain_points ?? 0;
        acc.processes += er.processes ?? 0;
        acc.opportunities += er.opportunities ?? 0;
        acc.analyzedCount += 1;
      }
      return acc;
    },
    { pain_points: 0, processes: 0, opportunities: 0, analyzedCount: 0 }
  );

  return (
    <div className="space-y-6">
      {/* Summary stats */}
      <div>
        {sources.length === 0 ? (
          <div className="flex items-start gap-3 mt-3 p-3 rounded-xl bg-primary/5 border border-primary/10">
            <MessageSquare size={16} className="text-primary shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground">
              Sag ORION im Chat: <span className="text-foreground font-medium">&quot;Hier ist mein Transkript von [Kunde]&quot;</span> — er speichert die Quelle und fragt, ob er analysieren soll.
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3 mt-3">
            {SOURCE_TYPE_ORDER.filter((type) => grouped[type]).map((type) => {
              const config = SOURCE_TYPE_CONFIG[type] ?? SOURCE_TYPE_CONFIG.other;
              const count = grouped[type].length;
              const Icon = config.icon;
              return (
                <div key={type} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${config.color}`}>
                  <Icon size={12} />
                  {count} {count === 1 ? config.label : config.labelPlural}
                </div>
              );
            })}
          </div>
        )}
        {totalExtractionResults.analyzedCount > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-primary/70 mt-2">
            <Sparkles size={12} className="shrink-0" />
            <span>
              Gesamt: {totalExtractionResults.pain_points} Pain Points, {totalExtractionResults.processes} Prozesse, {totalExtractionResults.opportunities} Chancen
              {totalExtractionResults.analyzedCount < sources.length && (
                <span className="text-muted-foreground"> ({totalExtractionResults.analyzedCount} von {sources.length} analysiert)</span>
              )}
            </span>
          </div>
        )}
      </div>

      {/* ALL source type groups — always show all 5 */}
      {SOURCE_TYPE_ORDER.map((type) => (
        <SourceTypeGroup
          key={type}
          type={type}
          sources={grouped[type] ?? []}
          clientId={clientId}
          clientName={clientName}
          onSourcesChange={onSourcesChange}
        />
      ))}
    </div>
  );
}

function SourceTypeGroup({ type, sources, clientId, clientName, onSourcesChange }: { type: string; sources: ClientSource[]; clientId: string; clientName: string; onSourcesChange?: () => void }) {
  const [showInlineInput, setShowInlineInput] = useState(false);
  const config = SOURCE_TYPE_CONFIG[type] ?? SOURCE_TYPE_CONFIG.other;
  const Icon = config.icon;
  const isEmpty = sources.length === 0;

  return (
    <div>
      {/* Section header */}
      <div className="flex items-center gap-2 mb-3">
        <Icon size={14} className={config.iconColor} />
        <h3 className="text-sm font-medium text-foreground/80">
          {isEmpty ? config.label : (sources.length === 1 ? config.label : config.labelPlural)}
        </h3>
        <span className="text-xs text-muted-foreground">({sources.length})</span>
        {/* Add button when sources already exist */}
        {!isEmpty && !showInlineInput && (
          <button
            onClick={() => setShowInlineInput(true)}
            className="ml-auto text-muted-foreground/50 hover:text-primary p-1 rounded-md hover:bg-primary/5 transition-colors"
            title={`${config.chatLabel} hinzufügen`}
          >
            <Plus size={14} />
          </button>
        )}
      </div>

      {/* Source cards */}
      {!isEmpty && (
        <div className="space-y-3 ml-0.5">
          {sources.map((source) => (
            <SourceCard key={source.id} source={source} clientId={clientId} onDeleted={onSourcesChange} />
          ))}
        </div>
      )}

      {/* Inline input (expanded) */}
      {showInlineInput && (
        <div className={!isEmpty ? 'mt-3' : undefined}>
          <InlineSourceInput
            sourceTypeLabel={config.chatLabel}
            sourceType={type}
            clientName={clientName}
            placeholder={config.placeholder}
            onClose={() => setShowInlineInput(false)}
          />
        </div>
      )}

      {/* Empty state — clickable card to open inline input */}
      {isEmpty && !showInlineInput && (
        <button
          onClick={() => setShowInlineInput(true)}
          className="w-full rounded-xl border border-dashed border-border/40 p-4 flex items-center gap-3 hover:border-primary/40 hover:bg-primary/5 transition-all cursor-pointer group text-left"
        >
          <div className="w-8 h-8 rounded-lg bg-muted/50 group-hover:bg-primary/10 flex items-center justify-center shrink-0 transition-colors">
            <Plus size={14} className={`${config.iconColor} opacity-50 group-hover:opacity-100 transition-opacity`} />
          </div>
          <p className="text-xs text-muted-foreground group-hover:text-foreground/70 transition-colors">
            {config.chatLabel} hinzufügen
          </p>
        </button>
      )}
    </div>
  );
}

function SourceCard({ source, clientId, onDeleted }: { source: ClientSource; clientId: string; onDeleted?: () => void }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const lines = source.content.split('\n');
  const previewLines = 6;
  const preview = lines.slice(0, previewLines).join('\n');

  const meta = source.metadata;
  const config = SOURCE_TYPE_CONFIG[source.type] ?? SOURCE_TYPE_CONFIG.other;
  const TypeIcon = config.icon;
  const status = meta?.status as string | undefined;
  const isAnalyzing = status === 'analyzing';

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/sources/${source.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Löschen fehlgeschlagen');
      onDeleted?.();
    } catch {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  return (
    <Card id={`source-${source.id}`} className={`glass-card border-border/50 overflow-hidden transition-opacity ${isDeleting ? 'opacity-40' : ''}`}>
      <CardHeader
        className="cursor-pointer hover:bg-muted/20 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0`}>
              <TypeIcon size={16} className={config.iconColor} />
            </div>
            <CardTitle className="text-base font-medium truncate">{source.name}</CardTitle>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {isAnalyzing && (
              <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 animate-pulse mr-1">
                Analyse...
              </Badge>
            )}
            {!showDeleteConfirm && (
              <button
                onClick={(e) => { e.stopPropagation(); setShowDeleteConfirm(true); }}
                className="text-muted-foreground/30 hover:text-destructive p-1.5 rounded-lg hover:bg-destructive/10 transition-colors"
                title="Quelle löschen"
              >
                <Trash2 size={14} />
              </button>
            )}
            {isExpanded ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />}
          </div>
        </div>

        {/* Inline delete confirmation */}
        {showDeleteConfirm && (
          <div
            className="flex items-center gap-2 mt-2 ml-12 p-2 bg-destructive/5 border border-destructive/20 rounded-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-xs text-destructive flex-1">Quelle endgültig löschen?</span>
            <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => setShowDeleteConfirm(false)} disabled={isDeleting}>
              Abbrechen
            </Button>
            <Button variant="destructive" size="sm" className="h-6 text-xs" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? 'Löscht...' : 'Löschen'}
            </Button>
          </div>
        )}

        {/* Type-specific metadata */}
        <SourceMetadata source={source} />
      </CardHeader>
      <CardContent className={isExpanded ? '' : 'pt-0'}>
        <pre className={`text-xs text-muted-foreground whitespace-pre-wrap font-mono ${isExpanded ? 'max-h-96 overflow-y-auto elegant-scrollbar' : ''}`}>
          {isExpanded ? source.content : (
            <>
              {preview}
              {lines.length > previewLines && (
                <span className="text-primary/70">{'\n'}... {lines.length - previewLines} weitere Zeilen</span>
              )}
            </>
          )}
        </pre>
      </CardContent>
    </Card>
  );
}

/** Renders type-specific metadata for a source card */
function SourceMetadata({ source }: { source: ClientSource }) {
  const meta = source.metadata;
  const extractionResults = meta?.extraction_results as {
    pain_points?: number;
    processes?: number;
    opportunities?: number;
    summary?: string;
  } | undefined;

  if (source.type === 'transcript') {
    // Interview-specific: speakers, duration, language, extraction results
    const speakers = meta?.speakers as string[] | undefined;
    const duration = meta?.estimated_duration_minutes as number | undefined;
    const explicitDuration = meta?.explicit_duration as string | undefined;
    const interviewDate = meta?.interview_date as string | undefined;
    const lang = meta?.language as string | undefined;

    return (
      <div className="ml-12 mt-1 space-y-1">
        <div className="text-xs text-muted-foreground">
          {interviewDate ?? new Date(source.created_at).toLocaleDateString('de-DE')}
          {duration ? (
            <span> &middot; ~{duration} Min.</span>
          ) : explicitDuration ? (
            <span> &middot; {explicitDuration}</span>
          ) : null}
          {lang && lang !== 'unknown' && (
            <span> &middot; {lang === 'de' ? 'Deutsch' : 'Englisch'}</span>
          )}
        </div>
        {speakers && speakers.length > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Users size={12} className="text-purple-500 dark:text-purple-400 shrink-0" />
            <span>{speakers.join(', ')}</span>
          </div>
        )}
        {extractionResults && (
          <div className="flex items-center gap-1.5 text-xs text-primary/70">
            <Sparkles size={12} className="shrink-0" />
            <span>{extractionResults.pain_points ?? 0} Pain Points, {extractionResults.processes ?? 0} Prozesse, {extractionResults.opportunities ?? 0} Chancen</span>
          </div>
        )}
      </div>
    );
  }

  if (source.type === 'questionnaire') {
    // Questionnaire-specific: respondent, completion date
    const respondent = meta?.respondent as string | undefined;
    const completedAt = meta?.completed_at as string | undefined;
    const sections = meta?.sections_count as number | undefined;

    return (
      <div className="ml-12 mt-1 space-y-1">
        <div className="text-xs text-muted-foreground">
          {completedAt ?? new Date(source.created_at).toLocaleDateString('de-DE')}
          {sections && <span> &middot; {sections} Abschnitte</span>}
        </div>
        {respondent && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Users size={12} className="text-blue-500 dark:text-blue-400 shrink-0" />
            <span>{respondent}</span>
          </div>
        )}
        {extractionResults && (
          <div className="flex items-center gap-1.5 text-xs text-primary/70">
            <Sparkles size={12} className="shrink-0" />
            <span>{extractionResults.pain_points ?? 0} Pain Points, {extractionResults.processes ?? 0} Prozesse, {extractionResults.opportunities ?? 0} Chancen</span>
          </div>
        )}
      </div>
    );
  }

  if (source.type === 'research') {
    // Research-specific: topic, source URL
    const topic = meta?.topic as string | undefined;
    const sourceUrl = meta?.source_url as string | undefined;

    return (
      <div className="ml-12 mt-1 space-y-1">
        <div className="text-xs text-muted-foreground">
          {new Date(source.created_at).toLocaleDateString('de-DE')}
          {topic && <span> &middot; {topic}</span>}
        </div>
        {sourceUrl && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Globe size={12} className="text-green-500 dark:text-green-400 shrink-0" />
            <span className="truncate">{sourceUrl}</span>
          </div>
        )}
      </div>
    );
  }

  // Default: just date
  return (
    <div className="ml-12 mt-1">
      <div className="text-xs text-muted-foreground">
        {new Date(source.created_at).toLocaleDateString('de-DE')}
      </div>
      {extractionResults && (
        <div className="flex items-center gap-1.5 text-xs text-primary/70 mt-1">
          <Sparkles size={12} className="shrink-0" />
          <span>{extractionResults.pain_points ?? 0} Pain Points, {extractionResults.processes ?? 0} Prozesse, {extractionResults.opportunities ?? 0} Chancen</span>
        </div>
      )}
    </div>
  );
}

// ─── Placeholder (for future tabs) ───────────────────────

function PlaceholderSection({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-64 text-center px-8">
      <div className="w-10 h-10 rounded-xl bg-muted/20 border border-border/20 flex items-center justify-center mb-4">
        <Circle size={16} className="text-muted-foreground/25" />
      </div>
      <p className="text-sm text-muted-foreground/40 max-w-sm leading-relaxed">{message}</p>
    </div>
  );
}

// ─── Shared helpers ───────────────────────────────────────

/** Consistent tab page wrapper — renders title + optional count badge + children */
function TabLayout({ title, subtitle, icon: Icon, count, children }: {
  title: string;
  subtitle?: string;
  icon: typeof LayoutDashboard;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-6 animate-fade-up">
      {/* Tab header */}
      <div className="flex items-center gap-3">
        <span className="w-8 h-8 rounded-lg bg-primary/8 dark:bg-primary/6 flex items-center justify-center shrink-0">
          <Icon size={15} className="text-primary/70" />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            {count != null && count > 0 && (
              <Badge variant="secondary" className="font-semibold tabular-nums text-[10px]">{count}</Badge>
            )}
          </div>
          {subtitle && (
            <p className="text-[13px] text-muted-foreground/60 mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>

      {/* Tab content */}
      {children}
    </div>
  );
}

function SubsectionTitle({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground/60">{label}</h3>
      <div className="flex-1 h-px bg-border/30" />
    </div>
  );
}

function EmptyState({ icon: Icon, text }: { icon: typeof Sparkles; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-80 text-center px-8">
      <div className="w-16 h-16 rounded-2xl bg-muted/30 flex items-center justify-center mb-5">
        <Icon className="w-7 h-7 text-muted-foreground/30" />
      </div>
      <p className="text-sm text-muted-foreground/60 max-w-sm leading-relaxed">{text}</p>
    </div>
  );
}

function CollapsibleBlock({ title, children }: { title: string; children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors mb-3"
      >
        {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        {title}
      </button>
      {isOpen && children}
    </div>
  );
}
