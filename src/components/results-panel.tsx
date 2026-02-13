'use client';

import { useState, useEffect } from 'react';
import { ExtractionResult, PainPoint, Process, Opportunity } from '@/types/insights';
import { RankedUseCase } from '@/types/pipeline';
import { StrategicSynthesis } from '@/types/synthesis';
import { ClientSource } from '@/types/sources';
import { PanelTab } from '@/types/panel-control';
import { useAppShell } from '@/components/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Check, Circle, LayoutDashboard, Search, Lightbulb,
  Puzzle, Map, Package, Database, FileText, Building2,
  ChevronDown, ChevronUp, Sparkles, Target, TrendingUp,
  Users, Mic, ClipboardList, Globe, File, Trash2, MessageSquare, Plus,
} from 'lucide-react';
import { InlineSourceInput } from '@/components/inline-source-input';

// ─── Tab types ────────────────────────────────────────────

type Section =
  | 'uebersicht'
  | 'erkenntnisse'
  | 'anwendungsfaelle'
  | 'loesungen'
  | 'roadmap'
  | 'artefakte'
  | 'quellen';

interface NavItem {
  id: Section;
  label: string;
  icon: typeof LayoutDashboard;
  group: 'header' | 'content' | 'utility';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'uebersicht', label: 'Uebersicht', icon: LayoutDashboard, group: 'header' },
  { id: 'erkenntnisse', label: 'Erkenntnisse', icon: Search, group: 'content' },
  { id: 'anwendungsfaelle', label: 'Use Cases', icon: Lightbulb, group: 'content' },
  { id: 'loesungen', label: 'Loesungen', icon: Puzzle, group: 'content' },
  { id: 'roadmap', label: 'Roadmap', icon: Map, group: 'content' },
  { id: 'artefakte', label: 'Artefakte', icon: Package, group: 'utility' },
  { id: 'quellen', label: 'Quellen', icon: Database, group: 'utility' },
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
  rankedUseCases: RankedUseCase[] | null;
  synthesis: StrategicSynthesis | null;
  sources: ClientSource[];
  onSourcesChange?: () => void;
  pipelineProgress: {
    extraction: boolean;
    generation: boolean;
    evaluation: boolean;
    ranking: boolean;
    synthesis: boolean;
  };
}

export function ResultsPanel({ clientId, clientName, clientIndustry, extraction, rankedUseCases, synthesis, sources, onSourcesChange, pipelineProgress }: ResultsPanelProps) {
  const [activeSection, setActiveSection] = useState<Section>('uebersicht');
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
  const allUseCases = rankedUseCases ?? [];
  const topFive = allUseCases.filter((r) => r.isTopFive);

  function isTabDisabled(id: Section): boolean {
    switch (id) {
      case 'erkenntnisse': return !extraction;
      case 'anwendungsfaelle': return allUseCases.length === 0;
      case 'loesungen': return true;
      case 'roadmap': return true;
      case 'artefakte': return true;
      case 'quellen': return false;
      default: return false;
    }
  }

  function getCount(id: Section): number | null {
    switch (id) {
      case 'erkenntnisse': return (synthesis?.themes.length ?? 0) || painPoints.length || null;
      case 'anwendungsfaelle': return allUseCases.length || null;
      case 'quellen': return sources.length || null;
      default: return null;
    }
  }

  function handleTabClick(id: Section) {
    setActiveSection(id);
    // Also update panel context so chat can stay in sync
    dispatchPanelEvent({ type: 'navigate_tab', tab: id as PanelTab });
  }

  let prevGroup: NavItem['group'] | null = null;

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Pipeline Progress Indicator */}
      <div className="px-5 py-3 border-b border-border/50 shrink-0 bg-background/50">
        <div className="flex items-center gap-3 text-xs">
          {[
            { key: 'extraction', label: 'Extract', done: pipelineProgress.extraction },
            { key: 'synthesis', label: 'Synthese', done: pipelineProgress.synthesis },
            { key: 'generation', label: 'Generate', done: pipelineProgress.generation },
            { key: 'evaluation', label: 'Evaluate', done: pipelineProgress.evaluation },
            { key: 'ranking', label: 'Rank', done: pipelineProgress.ranking },
          ].map((step, i, arr) => (
            <div key={step.key} className="flex items-center gap-3">
              <span className={`flex items-center gap-1.5 ${step.done ? 'text-green-600 dark:text-green-400' : 'text-muted-foreground/60'}`}>
                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${
                  step.done
                    ? 'bg-green-500/10 dark:bg-green-500/20'
                    : 'bg-muted/50'
                }`}>
                  {step.done ? <Check size={12} /> : <Circle size={10} />}
                </div>
                <span className="font-medium">{step.label}</span>
              </span>
              {i < arr.length - 1 && (
                <div className={`w-8 h-px ${step.done ? 'bg-green-500/30' : 'bg-border'}`} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Sidebar + Content */}
      <div className="flex flex-1 min-h-0">
        {/* Sidebar Navigation */}
        <nav className="w-52 shrink-0 border-r border-border/50 overflow-y-auto elegant-scrollbar py-3 bg-background/30">
          {NAV_ITEMS.map(({ id, label, icon: Icon, group }) => {
            const count = getCount(id);
            const isActive = activeSection === id;
            const disabled = isTabDisabled(id);
            const showSeparator = prevGroup !== null && prevGroup !== group;
            prevGroup = group;

            return (
              <div key={id}>
                {showSeparator && <div className="mx-4 my-2 border-t border-border/30" />}
                <button
                  onClick={() => handleTabClick(id)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-all rounded-r-lg mr-2 ${
                    isActive
                      ? 'bg-primary/10 text-primary border-l-2 border-l-primary font-medium'
                      : disabled
                        ? 'text-muted-foreground/40 cursor-default'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/30'
                  }`}
                >
                  <Icon size={16} className="shrink-0" />
                  <span className="flex-1 text-left truncate">{label}</span>
                  {count !== null && (
                    <span className={`text-xs tabular-nums px-1.5 py-0.5 rounded-full ${
                      isActive ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground/60'
                    }`}>
                      {count}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </nav>

        {/* Content Area */}
        <div className="flex-1 min-w-0 overflow-y-auto elegant-scrollbar px-6 py-6">
          {activeSection === 'uebersicht' && (
            <UebersichtSection
              clientName={clientName}
              clientIndustry={clientIndustry}
              extraction={extraction}
              synthesis={synthesis}
              topFive={topFive}
              onNavigate={setActiveSection}
            />
          )}
          {activeSection === 'erkenntnisse' && (
            <ErkenntnisseSection
              extraction={extraction}
              synthesis={synthesis}
              painPoints={painPoints}
              processes={processes}
              opportunities={opportunities}
            />
          )}
          {activeSection === 'anwendungsfaelle' && (
            <AnwendungsfaelleSection
              allUseCases={allUseCases}
              topFive={topFive}
              pipelineProgress={pipelineProgress}
            />
          )}
          {activeSection === 'loesungen' && (
            <PlaceholderSection
              title="Loesungen"
              icon={Puzzle}
              message="Wird in Workshop 2 erarbeitet. Hier erscheinen konkrete Loesungsarchitekturen fuer die ausgewaehlten Use Cases."
            />
          )}
          {activeSection === 'roadmap' && (
            <PlaceholderSection
              title="Roadmap"
              icon={Map}
              message="Wird in Workshop 3 erarbeitet. Hier erscheint der Umsetzungsplan mit Phasen, Meilensteinen und Abhaengigkeiten."
            />
          )}
          {activeSection === 'artefakte' && (
            <PlaceholderSection
              title="Artefakte"
              icon={Package}
              message="Noch keine Artefakte vorhanden. Artefakte werden erstellt wenn Analyse-Ergebnisse exportiert oder Praesentationen generiert werden."
            />
          )}
          {activeSection === 'quellen' && (
            <QuellenSection sources={sources} clientId={clientId} clientName={clientName} onSourcesChange={onSourcesChange} />
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Tab 1: Uebersicht (Card Dashboard) ──────────────────

function UebersichtSection({
  clientName,
  clientIndustry,
  extraction,
  synthesis,
  topFive,
  onNavigate,
}: {
  clientName: string;
  clientIndustry: string | null;
  extraction: ExtractionResult | null;
  synthesis: StrategicSynthesis | null;
  topFive: RankedUseCase[];
  onNavigate: (s: Section) => void;
}) {
  if (!extraction && topFive.length === 0) {
    return (
      <div className="space-y-6">
        {/* Client Header */}
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
            <Building2 size={20} className="text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">{clientName}</h2>
            <Badge variant="secondary" className="text-xs mt-0.5">{clientIndustry}</Badge>
          </div>
        </div>
        <EmptyState
          icon={Sparkles}
          text="Noch keine Ergebnisse vorhanden. Teile ein Interview-Transkript im Chat, um die Analyse zu starten."
        />
      </div>
    );
  }

  const themes = synthesis?.themes ? [...synthesis.themes].sort((a, b) => a.priority - b.priority) : [];
  const topThree = topFive.slice(0, 3);

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Client Header */}
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
          <Building2 size={20} className="text-primary" />
        </div>
        <div>
          <h2 className="text-lg font-semibold">{clientName}</h2>
          <Badge variant="secondary" className="text-xs mt-0.5">{clientIndustry}</Badge>
        </div>
      </div>

      {/* Executive Brief */}
      {synthesis?.executiveBrief && (
        <div className="glass-card rounded-2xl p-5 border border-border/50">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0 mt-0.5">
              <Target size={16} className="text-blue-600 dark:text-blue-400" />
            </div>
            <p className="text-sm text-foreground/80 leading-relaxed">{synthesis.executiveBrief}</p>
          </div>
        </div>
      )}

      {/* Handlungsfelder Cards */}
      {themes.length > 0 ? (
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Handlungsfelder</h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {themes.map((theme, i) => (
              <button
                key={i}
                onClick={() => onNavigate('erkenntnisse')}
                className={`text-left glass-card border border-l-4 ${priorityBorderColor(theme.priority)} rounded-xl p-4 hover:bg-muted/30 transition-all group`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <Badge className={`${priorityColor(theme.priority)} text-xs font-medium`}>P{theme.priority}</Badge>
                </div>
                <div className="text-sm font-medium leading-snug line-clamp-2 group-hover:text-primary transition-colors">{theme.theme}</div>
                <div className="flex gap-2 mt-3 text-xs text-muted-foreground">
                  <span className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-600 dark:text-red-400">{theme.painPoints.length} PP</span>
                  <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">{theme.affectedProcesses.length} Proc</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : extraction ? (
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Erkenntnisse</h3>
          <button
            onClick={() => onNavigate('erkenntnisse')}
            className="w-full text-left glass-card border border-border/50 rounded-xl p-5 hover:bg-muted/30 transition-all group"
          >
            <p className="text-sm text-foreground/80 line-clamp-3 leading-relaxed">{extraction.summary}</p>
            <div className="flex gap-4 mt-4 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-red-500/10 text-red-600 dark:text-red-400 font-medium">{extraction.painPoints.length} Pain Points</span>
              <span className="px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-medium">{extraction.processes.length} Prozesse</span>
              <span className="px-2.5 py-1 rounded-full bg-green-500/10 text-green-600 dark:text-green-400 font-medium">{extraction.opportunities.length} Opportunities</span>
            </div>
          </button>
        </div>
      ) : null}

      {/* Top Use Cases */}
      {topThree.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Top Empfehlungen</h3>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {topThree.map((r) => (
              <button
                key={r.useCase.id}
                onClick={() => onNavigate('anwendungsfaelle')}
                className="text-left glass-card border border-primary/20 rounded-xl p-4 hover:bg-primary/5 transition-all group"
              >
                <div className="flex items-center gap-3 mb-3">
                  <span className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 text-primary text-sm font-bold">
                    #{r.rank}
                  </span>
                  <TrendingUp size={14} className="text-green-600 dark:text-green-400" />
                </div>
                <div className="text-sm font-medium leading-snug line-clamp-2 group-hover:text-primary transition-colors">{r.useCase.title}</div>
                <div className="text-xs text-green-600 dark:text-green-400 mt-2 line-clamp-1">{r.useCase.expectedBenefit}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Tab 2: Erkenntnisse (Dual Mode) ─────────────────────

function ErkenntnisseSection({
  extraction,
  synthesis,
  painPoints,
  processes,
  opportunities,
}: {
  extraction: ExtractionResult | null;
  synthesis: StrategicSynthesis | null;
  painPoints: PainPoint[];
  processes: Process[];
  opportunities: Opportunity[];
}) {
  if (!extraction) {
    return <EmptyState icon={Search} text="Noch keine Erkenntnisse. Bitte im Chat ein Interview-Transkript teilen." />;
  }

  if (synthesis && synthesis.themes.length > 0) {
    return <ErkenntnisseSynthesisMode synthesis={synthesis} painPoints={painPoints} processes={processes} opportunities={opportunities} />;
  }

  return <ErkenntnisseExtractionMode extraction={extraction} painPoints={painPoints} processes={processes} opportunities={opportunities} />;
}

function ErkenntnisseExtractionMode({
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
    <div className="space-y-10 animate-fade-up">
      <SectionHeader title="Erkenntnisse" count={painPoints.length + processes.length + opportunities.length} />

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

function ErkenntnisseSynthesisMode({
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
    <div className="space-y-8 animate-fade-up">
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

// ─── Tab 3: Anwendungsfaelle ──────────────────────────────

function AnwendungsfaelleSection({
  allUseCases,
  topFive,
  pipelineProgress,
}: {
  allUseCases: RankedUseCase[];
  topFive: RankedUseCase[];
  pipelineProgress: ResultsPanelProps['pipelineProgress'];
}) {
  if (allUseCases.length === 0) {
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

  const remaining = allUseCases.filter((r) => !r.isTopFive);

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Top 5 */}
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

      {/* Remaining */}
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

// ─── Tab 7: Quellen ───────────────────────────────────────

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
    placeholder: 'Transkript hier einfuegen oder Datei ablegen...',
    color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
    icon: Mic,
    iconColor: 'text-purple-500 dark:text-purple-400',
  },
  questionnaire: {
    label: 'Fragebogen',
    labelPlural: 'Frageboegen',
    chatLabel: 'Fragebogen',
    placeholder: 'Fragebogen-Antworten hier einfuegen oder Datei ablegen...',
    color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
    icon: ClipboardList,
    iconColor: 'text-blue-500 dark:text-blue-400',
  },
  research: {
    label: 'Research',
    labelPlural: 'Research',
    chatLabel: 'Recherche-Dokument',
    placeholder: 'Recherche hier einfuegen oder Datei ablegen...',
    color: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20',
    icon: Globe,
    iconColor: 'text-green-500 dark:text-green-400',
  },
  document: {
    label: 'Dokument',
    labelPlural: 'Dokumente',
    chatLabel: 'Dokument',
    placeholder: 'Dokument-Inhalt hier einfuegen oder Datei ablegen...',
    color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    icon: FileText,
    iconColor: 'text-amber-500 dark:text-amber-400',
  },
  other: {
    label: 'Sonstiges',
    labelPlural: 'Sonstiges',
    chatLabel: 'Datei',
    placeholder: 'Inhalt hier einfuegen oder Datei ablegen...',
    color: 'bg-muted text-muted-foreground',
    icon: File,
    iconColor: 'text-muted-foreground',
  },
};

// Stable display order for source type groups
const SOURCE_TYPE_ORDER: string[] = ['transcript', 'questionnaire', 'research', 'document', 'other'];

function QuellenSection({ sources, clientId, clientName, onSourcesChange }: { sources: ClientSource[]; clientId: string; clientName: string; onSourcesChange?: () => void }) {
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
    <div className="space-y-6 animate-fade-up">
      {/* Summary header */}
      <div>
        <SectionHeader title="Quellen" count={sources.length} />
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
            title={`${config.chatLabel} hinzufuegen`}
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
            {config.chatLabel} hinzufuegen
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
      if (!res.ok) throw new Error('Loeschen fehlgeschlagen');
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
                title="Quelle loeschen"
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
            <span className="text-xs text-destructive flex-1">Quelle endgueltig loeschen?</span>
            <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => setShowDeleteConfirm(false)} disabled={isDeleting}>
              Abbrechen
            </Button>
            <Button variant="destructive" size="sm" className="h-6 text-xs" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? 'Loescht...' : 'Loeschen'}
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

// ─── Placeholder Tab ──────────────────────────────────────

function PlaceholderSection({ title, icon: Icon, message }: { title: string; icon: typeof Puzzle; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-80 text-center px-8">
      <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mb-4">
        <Icon className="w-8 h-8 text-muted-foreground/40" />
      </div>
      <h2 className="text-lg font-semibold text-muted-foreground/60 mb-2">{title}</h2>
      <p className="text-sm text-muted-foreground/40 max-w-md leading-relaxed">{message}</p>
    </div>
  );
}

// ─── Shared helpers ───────────────────────────────────────

function SectionHeader({ title, count }: { title: string; count: number }) {
  return (
    <div className="flex items-center gap-3 mb-2">
      <h2 className="text-xl font-semibold">{title}</h2>
      <Badge variant="secondary" className="font-medium tabular-nums">{count}</Badge>
    </div>
  );
}

function EmptyState({ icon: Icon, text }: { icon: typeof Sparkles; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-80 text-center px-8">
      <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mb-4">
        <Icon className="w-8 h-8 text-muted-foreground/40" />
      </div>
      <p className="text-muted-foreground max-w-md leading-relaxed">{text}</p>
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
