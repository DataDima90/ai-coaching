'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { ClientSourceSummary } from '@/types/sources';
import type { InterviewSpeaker } from '@/types/sources';
import { PanelTab } from '@/types/panel-control';
import { ClientResearch } from '@/types/research';
import { useAppShell } from '@/components/app-shell';
import { ProfilSection } from '@/components/profil-section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  LayoutDashboard, Search, Lightbulb, Check, Circle,
  Puzzle, Map, Package, Database, FileText, Building2,
  ChevronDown, ChevronUp, Sparkles, Target, TrendingUp,
  Users, Mic, ClipboardList, Globe, File, Trash2, MessageSquare, Plus,
  ArrowRight, AlertTriangle, Info, Shield, Brain, ExternalLink,
  ClipboardCheck, FolderOpen, Compass,
} from 'lucide-react';
import { InlineSourceInput } from '@/components/inline-source-input';
import { AusgangslageFindingsView } from '@/components/ausgangslage-findings';
import { HandlungsfelderSection } from '@/components/handlungsfelder-section';
import { GesamtbildSection } from '@/components/gesamtbild-section';

// ─── Tab types ────────────────────────────────────────────

// v3 Information Architecture — Consulting funnel tabs (2026-02-18)
type Section =
  | 'übersicht'
  | 'profil'
  | 'erkenntnisse'
  | 'gesamtbild'
  | 'strategie'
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
    { id: 'erkenntnisse', label: 'Erkenntnisse', icon: ClipboardCheck },
    { id: 'gesamtbild', label: 'Gesamtbild', icon: Compass },
    { id: 'strategie', label: 'Strategie', icon: Lightbulb },
    { id: 'roadmap', label: 'Roadmap', icon: Map },
  ],
  [
    { id: 'daten', label: 'Daten', icon: Database },
    { id: 'artefakte', label: 'Artefakte', icon: Package },
  ],
];

// ─── Main Component ───────────────────────────────────────

export interface ResultsPanelProps {
  clientId: string;
  clientName: string;
  clientIndustry: string | null;
  sources: ClientSourceSummary[];
  onSourcesChange?: () => void;
  research: ClientResearch | null;
}

export function ResultsPanel({ clientId, clientName, clientIndustry, sources, onSourcesChange, research }: ResultsPanelProps) {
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
      let elementId = '';
      if (type === 'source') elementId = `source-${id}`;

      const element = document.getElementById(elementId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element.classList.add('ring-2', 'ring-primary', 'ring-offset-2');
        setTimeout(() => {
          element.classList.remove('ring-2', 'ring-primary', 'ring-offset-2');
          dispatchPanelEvent({ type: 'clear_highlight' });
        }, 2000);
      }
    }
  }, [panelState.highlightedItem, dispatchPanelEvent]);

  function isTabDisabled(id: Section): boolean {
    switch (id) {
      case 'profil': return !research || research.status !== 'completed';
      case 'erkenntnisse': return false; // Always accessible — findings may exist
      case 'gesamtbild': return false; // ATLAS strategic synthesis
      case 'strategie': return false; // Handlungsfelder + Maßnahmen + Bewertungen
      case 'roadmap': return true;
      case 'artefakte': return true;
      case 'daten': return false;
      default: return false;
    }
  }

  function getCount(id: Section): number | null {
    switch (id) {
      case 'daten': return sources.length || null;
      default: return null;
    }
  }

  function handleTabClick(id: Section) {
    setActiveSection(id);
    dispatchPanelEvent({ type: 'navigate_tab', tab: id as PanelTab });
  }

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
                sources={sources}
                research={research}
                onNavigate={handleTabClick}
              />
            </TabLayout>
          )}
          {activeSection === 'profil' && (
            <TabLayout title="Profil" subtitle="Wer ist dieses Unternehmen?" icon={Building2}>
              <ProfilSection research={research} clientName={clientName} clientId={clientId} />
            </TabLayout>
          )}
          {activeSection === 'erkenntnisse' && (
            <TabLayout title="Erkenntnisse" subtitle="Was haben wir herausgefunden?" icon={ClipboardCheck}>
              <ErkenntnisseSection clientId={clientId} />
            </TabLayout>
          )}
          {activeSection === 'gesamtbild' && (
            <TabLayout title="Gesamtbild" subtitle="Was bedeutet das strategisch?" icon={Compass}>
              <GesamtbildSection clientId={clientId} />
            </TabLayout>
          )}
          {activeSection === 'strategie' && (
            <TabLayout title="Strategie" subtitle="Was empfehlen wir?" icon={Lightbulb}>
              <HandlungsfelderSection clientId={clientId} />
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

function ÜbersichtSection({
  clientId,
  sources,
  research,
  onNavigate,
}: {
  clientId: string;
  sources: ClientSourceSummary[];
  research: ClientResearch | null;
  onNavigate: (id: Section) => void;
}) {
  const hasCompletedResearch = research?.status === 'completed';
  const hasAnyResults = hasCompletedResearch || sources.length > 0;
  const { panelState } = useAppShell();

  // Load strategic overview summary for Kernherausforderung
  const [overviewSummary, setOverviewSummary] = useState<{
    coreChallenge: string;
    handlungsfelderCount: number;
    confidence: string;
    isOutdated: boolean;
  } | null>(null);

  useEffect(() => {
    fetch(`/api/clients/${clientId}/strategic-overview`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.hasOverview && data.overview) {
          setOverviewSummary({
            coreChallenge: data.overview.core_challenge_statement,
            handlungsfelderCount: data.overview.opportunity_clusters?.length ?? 0,
            confidence: data.overview.confidence,
            isOutdated: data.isOutdated ?? false,
          });
        } else {
          setOverviewSummary(null);
        }
      })
      .catch(() => setOverviewSummary(null));
  }, [clientId, panelState.dataVersion]);

  // ── Derived: Milestone ──
  const milestone = hasCompletedResearch
    ? 'Research'
    : sources.length > 0
      ? 'Onboarding'
      : 'Neu';

  const milestoneColor = hasCompletedResearch
    ? 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20'
    : sources.length > 0
      ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
      : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';

  // ── Derived: Next Action ──
  const nextAction = useMemo(() => {
    if (sources.length === 0) return null;
    return { label: 'Erkenntnisse ansehen', tab: 'erkenntnisse' as Section };
  }, [sources]);

  // ── Derived: Source Quality ──
  const sourceQuality = useMemo(() => {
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

    return { totalSources: sources.length, byType, freshness };
  }, [sources]);

  // ── Derived: Gaps ──
  const gaps = useMemo(() => {
    const items: { id: string; icon: typeof AlertTriangle; severity: 'warning' | 'info'; text: string; action?: { label: string; tab: Section } }[] = [];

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

    if (sources.length === 1) {
      items.push({
        id: 'single-source',
        icon: Info,
        severity: 'info',
        text: 'Nur eine Quelle vorhanden. Weitere Quellen verbessern die Analyse.',
        action: { label: 'Weitere Quelle', tab: 'daten' },
      });
    }

    return items;
  }, [sources]);

  // ── Lage-Bericht text ──
  const briefText = research?.status === 'completed' ? research.overall_summary : null;

  // ── Empty state ──
  if (!hasAnyResults) {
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

        {/* Kernherausforderung (from ATLAS strategic overview) */}
        {overviewSummary && (
          <button
            onClick={() => onNavigate('gesamtbild')}
            className="w-full rounded-xl border border-primary/15 bg-gradient-to-br from-primary/5 via-transparent to-transparent p-4 text-left hover:border-primary/25 transition-all group"
          >
            <div className="flex items-center gap-2 mb-2">
              <Target size={12} className="text-primary" />
              <span className="text-[10px] font-semibold text-primary uppercase tracking-wide">Kernherausforderung</span>
              {overviewSummary.isOutdated && (
                <AlertTriangle size={10} className="text-amber-500 ml-1" />
              )}
              <ArrowRight size={11} className="ml-auto text-primary/0 group-hover:text-primary/60 transition-colors" />
            </div>
            <p className="text-sm font-medium text-foreground/90 leading-relaxed">{overviewSummary.coreChallenge}</p>
            <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground/50">
              <span>{overviewSummary.handlungsfelderCount} Handlungsfelder identifiziert</span>
              <span className="flex items-center gap-1">
                <span className={`w-1.5 h-1.5 rounded-full ${
                  overviewSummary.confidence === 'high' ? 'bg-green-500' :
                  overviewSummary.confidence === 'medium' ? 'bg-amber-500' : 'bg-red-500'
                }`} />
                {overviewSummary.confidence === 'high' ? 'Hohe' : overviewSummary.confidence === 'medium' ? 'Mittlere' : 'Niedrige'} Konfidenz
              </span>
            </div>
          </button>
        )}

        {/* Status-Leiste */}
        <div className="flex items-center gap-3 flex-wrap">
          <Badge className={`${milestoneColor} font-semibold text-xs`}>{milestone}</Badge>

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

      {/* ═══ Zone 1.8: Betroffene Abteilungen ═══ */}
      <DepartmentStatsSection clientId={clientId} onNavigate={onNavigate} />

      {/* ═══ Zone 2: Datengrundlage ═══ */}
      <section className="space-y-5 opacity-0 animate-fade-up stagger-3">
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

              {/* Freshness */}
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span>{sourceQuality.totalSources} Quelle{sourceQuality.totalSources !== 1 ? 'n' : ''}</span>
                <span className="flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    sourceQuality.freshness === 'fresh' ? 'bg-green-500' :
                    sourceQuality.freshness === 'aging' ? 'bg-amber-500' : 'bg-red-500'
                  }`} />
                  {sourceQuality.freshness === 'fresh' ? 'Aktuell' :
                   sourceQuality.freshness === 'aging' ? 'Wird aelter' : 'Veraltet'}
                </span>
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground/40">Noch keine Quellen vorhanden.</p>
          )}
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

// ─── Department Stats (for Übersicht) ─────────────────────

function DepartmentStatsSection({
  clientId,
  onNavigate,
}: {
  clientId: string;
  onNavigate: (id: Section) => void;
}) {
  const [stats, setStats] = useState<{ name: string; count: number }[]>([]);
  const [total, setTotal] = useState(0);
  const { panelState } = useAppShell();

  useEffect(() => {
    fetch(`/api/clients/${clientId}/ausgangslage`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const findings: { affected_departments?: string[] }[] = data?.findings ?? [];
        const counts: Record<string, number> = {};
        let t = 0;
        for (const f of findings) {
          t++;
          for (const dept of f.affected_departments ?? []) {
            counts[dept] = (counts[dept] ?? 0) + 1;
          }
        }
        setTotal(t);
        setStats(
          Object.entries(counts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([name, count]) => ({ name, count }))
        );
      })
      .catch(() => {});
  }, [clientId, panelState.dataVersion]);

  if (stats.length === 0) return null;

  const maxCount = stats[0]?.count ?? 1;

  return (
    <section className="opacity-0 animate-fade-up stagger-2">
      <div className="rounded-xl border border-border/40 p-4">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-wide">
            Betroffene Abteilungen
          </h4>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onNavigate('erkenntnisse')}
            className="text-[10px] h-6 text-muted-foreground hover:text-foreground"
          >
            Alle {total} Erkenntnisse
            <ArrowRight size={10} className="ml-1" />
          </Button>
        </div>
        <div className="space-y-2">
          {stats.map(({ name, count }) => (
            <div key={name} className="flex items-center gap-3">
              <span className="text-xs text-foreground/80 w-24 truncate shrink-0">{name}</span>
              <div className="flex-1 h-2 rounded-full bg-muted/30 overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary/40 transition-all duration-500"
                  style={{ width: `${(count / maxCount) * 100}%` }}
                />
              </div>
              <span className="text-[10px] text-muted-foreground w-6 text-right shrink-0">{count}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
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

// ─── Tab 3: Erkenntnisse (Findings per Dimension) ─────────────────────

function ErkenntnisseSection({ clientId }: { clientId: string }) {
  return <AusgangslageFindingsView clientId={clientId} />;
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
    label: 'Website',
    labelPlural: 'Websites',
    chatLabel: 'Recherche-Quelle',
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

// ─── Constants ──

const PERSPECTIVE_LABELS: Record<string, string> = {
  operativ: 'Operativ',
  strategisch: 'Strategisch',
  technisch: 'Technisch',
  kaufmännisch: 'Kaufmännisch',
};

const DIMENSION_LABELS: Record<string, string> = {
  schmerzpunkte: 'Schmerzpunkte',
  prozesse: 'Prozesse',
  technologie: 'Technologie',
  erwartungen: 'Erwartungen',
  organisation: 'Organisation',
  strategie: 'Strategie',
  daten: 'Daten',
  rahmenbedingungen: 'Rahmenbedingungen',
};

// ─── DatenSection ──

function DatenSection({ sources, clientId, clientName, onSourcesChange }: { sources: ClientSourceSummary[]; clientId: string; clientName: string; onSourcesChange?: () => void }) {
  const grouped: Record<string, ClientSourceSummary[]> = {};
  for (const source of sources) {
    if (!grouped[source.type]) grouped[source.type] = [];
    grouped[source.type].push(source);
  }

  return (
    <div className="space-y-6">
      {/* Summary chips */}
      <div>
        {sources.length === 0 ? (
          <div className="flex items-start gap-3 mt-3 p-3 rounded-xl bg-primary/5 border border-primary/10">
            <MessageSquare size={16} className="text-primary shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground">
              Sag ORION im Chat: <span className="text-foreground font-medium">&quot;Hier ist mein Transkript von [Kunde]&quot;</span> — er speichert die Quelle und fragt, ob er analysieren soll.
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 mt-3">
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
      </div>

      {/* Source type groups */}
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

// ─── SourceTypeGroup ──

function SourceTypeGroup({ type, sources, clientId, clientName, onSourcesChange }: { type: string; sources: ClientSourceSummary[]; clientId: string; clientName: string; onSourcesChange?: () => void }) {
  const [showInlineInput, setShowInlineInput] = useState(false);
  const config = SOURCE_TYPE_CONFIG[type] ?? SOURCE_TYPE_CONFIG.other;
  const Icon = config.icon;
  const isEmpty = sources.length === 0;

  return (
    <div>
      {/* Section header */}
      <div className="flex items-center gap-2 mb-2">
        <Icon size={14} className={config.iconColor} />
        <h3 className="text-sm font-medium text-foreground/80">
          {isEmpty ? config.label : (sources.length === 1 ? config.label : config.labelPlural)}
        </h3>
        <span className="text-xs text-muted-foreground">({sources.length})</span>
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

      {/* Source cards — uniform grid */}
      {!isEmpty && (
        <div className="space-y-2">
          {sources.map((source) => (
            <SourceCard key={source.id} source={source} clientId={clientId} onDeleted={onSourcesChange} />
          ))}
        </div>
      )}

      {/* Inline input */}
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

      {/* Empty state */}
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

// ─── SourceCard (unified card component for all source types) ──

function SourceCard({ source, clientId, onDeleted }: { source: ClientSourceSummary; clientId: string; onDeleted?: () => void }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [rawContent, setRawContent] = useState<string | null>(null);
  const [isLoadingContent, setIsLoadingContent] = useState(false);
  const [showRawContent, setShowRawContent] = useState(false);

  const meta = source.metadata ?? {};
  const config = SOURCE_TYPE_CONFIG[source.type] ?? SOURCE_TYPE_CONFIG.other;
  const TypeIcon = config.icon;
  const status = meta.status as string | undefined;
  const isAnalyzing = status === 'analyzing';
  const isCompleted = status === 'completed';

  // Transcript fields
  const interviewee = meta.interviewee as InterviewSpeaker | null | undefined;
  const interviewDate = meta.interview_date as string | undefined;
  const duration = meta.estimated_duration_minutes as number | undefined;
  const explicitDuration = meta.explicit_duration as string | undefined;
  const lang = meta.language as string | undefined;
  const summary = meta.summary as string | undefined;
  const ausgangslage = meta.ausgangslage_results as { total_findings: number; by_dimension: Record<string, number> } | undefined;
  const interviewer = meta.interviewer as string | undefined;

  // Research fields
  const url = (meta.url ?? meta.source_url) as string | undefined;
  const hostname = url ? (() => { try { return new URL(url).hostname.replace('www.', ''); } catch { return null; } })() : null;
  const researchSummary = meta.summary as string | undefined;

  // Questionnaire fields
  const respondent = meta.respondent as string | undefined;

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

  const handleShowRawContent = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (rawContent) { setShowRawContent(!showRawContent); return; }
    setIsLoadingContent(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/sources/${source.id}`);
      if (res.ok) {
        const data = await res.json();
        setRawContent(data.content);
        setShowRawContent(true);
      }
    } catch { /* silently fail */ } finally { setIsLoadingContent(false); }
  };

  // Does this source have expandable detail?
  const hasDetail = source.type === 'transcript'
    ? !!(summary || ausgangslage || interviewee)
    : source.type === 'research'
      ? !!researchSummary
      : false;

  // ── Shared: date line ──
  const dateStr = interviewDate ?? new Date(source.created_at).toLocaleDateString('de-DE');

  return (
    <div
      id={`source-${source.id}`}
      className={`group rounded-xl border transition-all ${isDeleting ? 'opacity-40' : ''} ${
        isExpanded
          ? 'border-border/60 bg-card/60 dark:bg-card/30 shadow-sm'
          : 'border-border/30 hover:border-border/50 bg-card/30 dark:bg-card/20 hover:bg-card/50 dark:hover:bg-card/30'
      }`}
    >
      {/* Card header — always visible */}
      <div
        className={`flex items-start gap-3 p-3.5 ${hasDetail ? 'cursor-pointer' : ''}`}
        onClick={hasDetail ? () => setIsExpanded(!isExpanded) : undefined}
      >
        {/* Type icon badge */}
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${config.color}`}>
          <TypeIcon size={14} />
        </div>

        {/* Content */}
        <div className="min-w-0 flex-1">
          {/* Title row */}
          <div className="flex items-center gap-2">
            {source.type === 'research' && url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[13px] font-medium text-foreground hover:text-primary transition-colors truncate leading-snug"
                onClick={(e) => e.stopPropagation()}
              >
                {source.name}
                <ExternalLink size={10} className="inline ml-1 opacity-40" />
              </a>
            ) : (
              <span className="text-[13px] font-medium text-foreground truncate leading-snug">{source.name}</span>
            )}
          </div>

          {/* Meta line — consistent for all types */}
          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
            {/* Type-specific subtitle */}
            {source.type === 'transcript' && interviewee && (
              <span className="text-[11px] text-muted-foreground/70">
                {interviewee.name}{interviewee.role ? ` · ${interviewee.role}` : ''}
              </span>
            )}
            {source.type === 'transcript' && !interviewee && (
              <span className="text-[11px] text-muted-foreground/70">{dateStr}</span>
            )}
            {source.type === 'research' && hostname && (
              <span className="text-[11px] text-muted-foreground/70">{hostname}</span>
            )}
            {source.type === 'research' && !hostname && (
              <span className="text-[11px] text-muted-foreground/70">{dateStr}</span>
            )}
            {source.type === 'questionnaire' && (
              <span className="text-[11px] text-muted-foreground/70">{respondent ?? dateStr}</span>
            )}
            {source.type !== 'transcript' && source.type !== 'research' && source.type !== 'questionnaire' && (
              <span className="text-[11px] text-muted-foreground/70">{dateStr}</span>
            )}

            {/* Separator dot before badges */}
            {(isAnalyzing || isCompleted || interviewee?.perspective) && (
              <span className="text-muted-foreground/30">·</span>
            )}

            {/* Status badges */}
            {isAnalyzing && (
              <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 animate-pulse text-[10px] px-1.5 py-0">
                Analyse...
              </Badge>
            )}
            {isCompleted && (
              <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[10px] px-1.5 py-0">
                <Check size={9} className="mr-0.5" /> Analysiert
              </Badge>
            )}
            {interviewee?.perspective && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                {PERSPECTIVE_LABELS[interviewee.perspective] ?? interviewee.perspective}
              </Badge>
            )}
          </div>

          {/* Compact stats row for transcripts */}
          {source.type === 'transcript' && (
            <div className="flex items-center gap-3 mt-1.5 text-[10px] text-muted-foreground/50">
              {interviewee && <span>{dateStr}</span>}
              {duration && <span>~{duration} Min.</span>}
              {!duration && explicitDuration && <span>{explicitDuration}</span>}
              {lang && lang !== 'unknown' && <span>{lang === 'de' ? 'Deutsch' : 'Englisch'}</span>}
              {ausgangslage && <span>{ausgangslage.total_findings} Erkenntnisse</span>}
              {interviewer && <span>von {interviewer}</span>}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-0.5 shrink-0 pt-0.5">
          {!showDeleteConfirm && (
            <button
              onClick={(e) => { e.stopPropagation(); setShowDeleteConfirm(true); }}
              className="text-muted-foreground/0 group-hover:text-muted-foreground/30 hover:!text-destructive p-1 rounded-md hover:bg-destructive/10 transition-all"
              title="Quelle löschen"
            >
              <Trash2 size={12} />
            </button>
          )}
          {hasDetail && (
            isExpanded
              ? <ChevronUp size={13} className="text-muted-foreground/40" />
              : <ChevronDown size={13} className="text-muted-foreground/0 group-hover:text-muted-foreground/40 transition-colors" />
          )}
        </div>
      </div>

      {/* Delete confirmation */}
      {showDeleteConfirm && (
        <div className="flex items-center gap-2 px-3.5 pb-3 ml-11" onClick={(e) => e.stopPropagation()}>
          <span className="text-[11px] text-destructive">Quelle löschen?</span>
          <Button variant="ghost" size="sm" className="h-5 text-[11px] px-1.5" onClick={() => setShowDeleteConfirm(false)} disabled={isDeleting}>
            Abbrechen
          </Button>
          <Button variant="destructive" size="sm" className="h-5 text-[11px] px-1.5" onClick={handleDelete} disabled={isDeleting}>
            {isDeleting ? '...' : 'Löschen'}
          </Button>
        </div>
      )}

      {/* Expanded detail */}
      {isExpanded && hasDetail && (
        <div className="px-3.5 pb-3.5 ml-11 space-y-2.5 border-t border-border/20 pt-2.5 mt-0">
          {/* Transcript detail */}
          {source.type === 'transcript' && (
            <>
              {summary && (
                <p className="text-xs text-muted-foreground/80 leading-relaxed">{summary}</p>
              )}

              {ausgangslage && (
                <div className="flex flex-wrap gap-1">
                  {Object.entries(ausgangslage.by_dimension)
                    .filter(([, count]) => count > 0)
                    .sort(([, a], [, b]) => b - a)
                    .map(([dim, count]) => (
                      <Badge key={dim} variant="outline" className="text-[10px] px-1.5 py-0 font-normal">
                        {DIMENSION_LABELS[dim] ?? dim}: {count}
                      </Badge>
                    ))}
                </div>
              )}

              {/* On-demand original text */}
              <button
                onClick={handleShowRawContent}
                className="text-xs text-primary/60 hover:text-primary flex items-center gap-1.5 transition-colors pt-0.5"
              >
                <FileText size={11} />
                {isLoadingContent ? 'Lädt...' : showRawContent ? 'Originaltext ausblenden' : 'Originaltext anzeigen'}
              </button>

              {showRawContent && rawContent && (
                <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono max-h-80 overflow-y-auto elegant-scrollbar p-3 bg-muted/30 rounded-lg border border-border/30">
                  {rawContent}
                </pre>
              )}
            </>
          )}

          {/* Research detail */}
          {source.type === 'research' && researchSummary && (
            <p className="text-xs text-muted-foreground/80 leading-relaxed">{researchSummary}</p>
          )}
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
