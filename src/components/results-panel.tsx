'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { ClientSource } from '@/types/sources';
import { PanelTab } from '@/types/panel-control';
import { ClientResearch } from '@/types/research';
import { useAppShell } from '@/components/app-shell';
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

// ─── Main Component ───────────────────────────────────────

export interface ResultsPanelProps {
  clientId: string;
  clientName: string;
  clientIndustry: string | null;
  sources: ClientSource[];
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
      case 'ausgangslage': return false; // Always accessible — findings may exist
      case 'handlungsfelder': return true; // Future: will show recommendations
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
          {activeSection === 'ausgangslage' && (
            <TabLayout title="Ausgangslage" subtitle="Wo stehen sie heute?" icon={ClipboardCheck}>
              <AusgangslageSection clientId={clientId} />
            </TabLayout>
          )}
          {activeSection === 'handlungsfelder' && (
            <TabLayout title="Handlungsfelder" subtitle="Wo handeln und was tun?" icon={Lightbulb}>
              <PlaceholderSection
                message="Handlungsfelder werden in Workshop 1 erarbeitet. Hier erscheinen konkrete Massnahmen und Empfehlungen basierend auf der Ausgangslage."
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

function ÜbersichtSection({
  clientId,
  sources,
  research,
  onNavigate,
}: {
  clientId: string;
  sources: ClientSource[];
  research: ClientResearch | null;
  onNavigate: (id: Section) => void;
}) {
  const hasCompletedResearch = research?.status === 'completed';
  const hasAnyResults = hasCompletedResearch || sources.length > 0;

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
    return { label: 'Ausgangslage ansehen', tab: 'ausgangslage' as Section };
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
            onClick={() => onNavigate('ausgangslage')}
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

// ─── Tab 3: Ausgangslage (Dual Mode) ─────────────────────

function AusgangslageSection({ clientId }: { clientId: string }) {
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

  if (source.type === 'transcript') {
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
      </div>
    );
  }

  if (source.type === 'questionnaire') {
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
      </div>
    );
  }

  if (source.type === 'research') {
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
