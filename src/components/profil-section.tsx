'use client';

import { useState, useEffect } from 'react';
import { useAppShell } from '@/components/app-shell';
import {
  Building2, TrendingUp, Users, Database, Shield, AlertTriangle, Brain,
  Globe, ExternalLink, ChevronDown, ChevronUp, MapPin, Calendar, Factory,
  DollarSign, Mail, Phone,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  ClientResearch,
  RESEARCH_DIMENSION_META,
  ResearchDimensionKey,
  ResearchDimensionBase,
  CompanyProfileDimension,
  IndustryAnalysisDimension,
  CompetitiveLandscapeDimension,
  TechnologyDigitalizationDimension,
  RegulatoryEnvironmentDimension,
  StrategicChallengesDimension,
  AiReadinessPotentialDimension,
  ResearchSource,
} from '@/types/research';

// ─── Icon Registry ───────────────────────────────────────

const ICON_MAP: Record<string, typeof Building2> = {
  Building2, TrendingUp, Users, Database, Shield, AlertTriangle, Brain,
};

// ─── Color System ────────────────────────────────────────

const ACCENT_COLORS: Record<string, {
  bg: string;
  bgSubtle: string;
  text: string;
  border: string;
  dot: string;
  chip: string;
  iconBg: string;
}> = {
  blue: {
    bg: 'bg-blue-500/10',
    bgSubtle: 'bg-blue-500/[0.04]',
    text: 'text-blue-600 dark:text-blue-400',
    border: 'border-blue-500/15',
    dot: 'bg-blue-500',
    chip: 'bg-blue-500/8 text-blue-700 dark:text-blue-300 border-blue-500/15',
    iconBg: 'bg-blue-500/10',
  },
  emerald: {
    bg: 'bg-emerald-500/10',
    bgSubtle: 'bg-emerald-500/[0.04]',
    text: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-500/15',
    dot: 'bg-emerald-500',
    chip: 'bg-emerald-500/8 text-emerald-700 dark:text-emerald-300 border-emerald-500/15',
    iconBg: 'bg-emerald-500/10',
  },
  purple: {
    bg: 'bg-purple-500/10',
    bgSubtle: 'bg-purple-500/[0.04]',
    text: 'text-purple-600 dark:text-purple-400',
    border: 'border-purple-500/15',
    dot: 'bg-purple-500',
    chip: 'bg-purple-500/8 text-purple-700 dark:text-purple-300 border-purple-500/15',
    iconBg: 'bg-purple-500/10',
  },
  cyan: {
    bg: 'bg-cyan-500/10',
    bgSubtle: 'bg-cyan-500/[0.04]',
    text: 'text-cyan-600 dark:text-cyan-400',
    border: 'border-cyan-500/15',
    dot: 'bg-cyan-500',
    chip: 'bg-cyan-500/8 text-cyan-700 dark:text-cyan-300 border-cyan-500/15',
    iconBg: 'bg-cyan-500/10',
  },
  red: {
    bg: 'bg-red-500/10',
    bgSubtle: 'bg-red-500/[0.04]',
    text: 'text-red-600 dark:text-red-400',
    border: 'border-red-500/15',
    dot: 'bg-red-500',
    chip: 'bg-red-500/8 text-red-700 dark:text-red-300 border-red-500/15',
    iconBg: 'bg-red-500/10',
  },
  amber: {
    bg: 'bg-amber-500/10',
    bgSubtle: 'bg-amber-500/[0.04]',
    text: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-500/15',
    dot: 'bg-amber-500',
    chip: 'bg-amber-500/8 text-amber-700 dark:text-amber-300 border-amber-500/15',
    iconBg: 'bg-amber-500/10',
  },
  violet: {
    bg: 'bg-violet-500/10',
    bgSubtle: 'bg-violet-500/[0.04]',
    text: 'text-violet-600 dark:text-violet-400',
    border: 'border-violet-500/15',
    dot: 'bg-violet-500',
    chip: 'bg-violet-500/8 text-violet-700 dark:text-violet-300 border-violet-500/15',
    iconBg: 'bg-violet-500/10',
  },
};

function getColors(color: string) {
  return ACCENT_COLORS[color] ?? ACCENT_COLORS.blue;
}

// ─── Confidence Badge ────────────────────────────────────

function ConfBadge({ level }: { level: 'high' | 'medium' | 'low' }) {
  const config = {
    high: { label: 'Hoch', cls: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20' },
    medium: { label: 'Mittel', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' },
    low: { label: 'Niedrig', cls: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20' },
  }[level];
  return (
    <Badge variant="outline" className={`${config.cls} text-[10px] font-medium`}>
      {config.label}
    </Badge>
  );
}

// ─── Chip Component ──────────────────────────────────────

function Chip({ label, color = 'blue' }: { label: string; color?: string }) {
  const c = getColors(color);
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium leading-tight ${c.chip}`}>
      {label}
    </span>
  );
}

// ─── Stat Card (for key facts) ───────────────────────────

function StatCard({ icon: Icon, label, value }: { icon: typeof Building2; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-border/30 bg-muted/[0.04] px-3 py-2.5">
      <Icon size={14} className="text-muted-foreground/50 shrink-0" />
      <div className="min-w-0">
        <div className="text-[10px] text-muted-foreground/60 uppercase tracking-wider">{label}</div>
        <div className="text-sm font-medium text-foreground/90 truncate">{value}</div>
      </div>
    </div>
  );
}

// ─── Prose Expander ──────────────────────────────────────

function ProseExpander({ content, footnotes, sources }: {
  content: string;
  footnotes: number[];
  sources: ResearchSource[];
}) {
  const [isOpen, setIsOpen] = useState(false);

  if (!content || content.length < 20) return null;

  return (
    <div className="mt-3">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 text-xs text-muted-foreground/60 hover:text-muted-foreground/80 transition-colors"
      >
        {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        <span>{isOpen ? 'Detailbericht ausblenden' : 'Detailbericht anzeigen'}</span>
        {footnotes.length > 0 && (
          <span className="text-[10px] text-primary/40 ml-1">
            {footnotes.map((n) => `[${n}]`).join('')}
          </span>
        )}
      </button>
      {isOpen && (
        <div className="mt-2.5 space-y-2.5 animate-fade-up">
          <p className="text-sm text-foreground/75 leading-relaxed whitespace-pre-line">
            {content}
          </p>
          {footnotes.length > 0 && (
            <div className="pt-2 border-t border-border/20 space-y-1.5">
              {footnotes.map((n) => {
                const src = sources[n - 1];
                if (!src) return null;
                return (
                  <a
                    key={n}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-[11px] text-primary/60 hover:text-primary transition-colors"
                  >
                    <span className="font-semibold">[{n}]</span>
                    <span className="truncate">{src.title || src.url}</span>
                    <ExternalLink size={10} className="shrink-0" />
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Dimension Section Wrapper ───────────────────────────

function DimensionSection({
  iconName,
  label,
  color,
  confidence,
  children,
}: {
  iconName: string;
  label: string;
  color: string;
  confidence: 'high' | 'medium' | 'low';
  children: React.ReactNode;
}) {
  const Icon = ICON_MAP[iconName] ?? Globe;
  const c = getColors(color);

  return (
    <div className={`rounded-xl border ${c.border} ${c.bgSubtle} p-4 space-y-3.5`}>
      {/* Header */}
      <div className="flex items-center gap-2.5">
        <div className={`w-8 h-8 rounded-lg ${c.iconBg} flex items-center justify-center shrink-0`}>
          <Icon size={15} className={c.text} />
        </div>
        <h4 className="text-sm font-semibold text-foreground/90 flex-1">{label}</h4>
        <ConfBadge level={confidence} />
      </div>
      {/* Structured Content */}
      {children}
    </div>
  );
}

// ─── Labeled Chip Row ────────────────────────────────────

function ChipRow({ label, items, color }: { label: string; items: string[]; color: string }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <div className="text-[11px] font-medium text-muted-foreground/60 uppercase tracking-wider mb-1.5">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item, i) => (
          <Chip key={i} label={item} color={color} />
        ))}
      </div>
    </div>
  );
}

// ─── Highlighted Quote ───────────────────────────────────

function HighlightedValue({ label, value, color }: { label: string; value: string; color: string }) {
  const c = getColors(color);
  return (
    <div>
      <div className="text-[11px] font-medium text-muted-foreground/60 uppercase tracking-wider mb-1">{label}</div>
      <div className={`text-sm font-medium ${c.text} leading-relaxed`}>{value}</div>
    </div>
  );
}

// ═══ Per-Dimension Renderers ═════════════════════════════

function CompanyProfileContent({ data }: { data: CompanyProfileDimension }) {
  const facts = data.keyFacts;
  const hasAnyFact = facts.founded || facts.headquarters || facts.size || facts.revenueClass;

  return (
    <>
      {hasAnyFact && (
        <div className="grid grid-cols-2 gap-2">
          {facts.founded && <StatCard icon={Calendar} label="Gegr." value={facts.founded} />}
          {facts.headquarters && <StatCard icon={MapPin} label="Hauptsitz" value={facts.headquarters} />}
          {facts.size && <StatCard icon={Users} label="Größe" value={facts.size} />}
          {facts.revenueClass && <StatCard icon={DollarSign} label="Umsatz" value={facts.revenueClass} />}
        </div>
      )}
    </>
  );
}

function IndustryAnalysisContent({ data, color }: { data: IndustryAnalysisDimension; color: string }) {
  return (
    <div className="space-y-3">
      {data.classification && (
        <HighlightedValue label="Klassifizierung" value={data.classification} color={color} />
      )}
      <ChipRow label="Markttrends" items={data.marketTrends} color={color} />
      <ChipRow label="Wachstumstreiber" items={data.growthDrivers} color={color} />
    </div>
  );
}

function CompetitiveLandscapeContent({ data, color }: { data: CompetitiveLandscapeDimension; color: string }) {
  return (
    <div className="space-y-3">
      {data.marketPosition && (
        <HighlightedValue label="Marktposition" value={data.marketPosition} color={color} />
      )}
      <ChipRow label="Wettbewerber" items={data.keyCompetitors} color={color} />
    </div>
  );
}

function TechnologyContent({ data, color }: { data: TechnologyDigitalizationDimension; color: string }) {
  const maturity = data.digitalMaturityEstimate ? parseMaturityScore(data.digitalMaturityEstimate) : null;

  return (
    <div className="space-y-3">
      {maturity ? (
        <div>
          <div className="text-[11px] font-medium text-muted-foreground/60 uppercase tracking-wider mb-1.5">Digitaler Reifegrad</div>
          <MaturityBar score={maturity.score} max={maturity.max} color={color} />
          <div className="text-xs text-muted-foreground/70 mt-1 leading-relaxed">{maturity.description}</div>
        </div>
      ) : data.digitalMaturityEstimate ? (
        <HighlightedValue label="Digitaler Reifegrad" value={data.digitalMaturityEstimate} color={color} />
      ) : null}
      <ChipRow label="Technologien" items={data.knownTechnologies} color={color} />
    </div>
  );
}

function RegulatoryContent({ data, color }: { data: RegulatoryEnvironmentDimension; color: string }) {
  return (
    <div className="space-y-3">
      <ChipRow label="Regulierungen" items={data.relevantRegulations} color={color} />
      <ChipRow label="Compliance-Bereiche" items={data.complianceAreas} color={color} />
    </div>
  );
}

function ChallengesContent({ data, color }: { data: StrategicChallengesDimension; color: string }) {
  return (
    <div className="space-y-3">
      <ChipRow label="Disruptionsrisiken" items={data.disruptionRisks} color={color} />
      <ChipRow label="Branchenherausforderungen" items={data.industryChallenges} color={color} />
    </div>
  );
}

function AiReadinessContent({ data, color }: { data: AiReadinessPotentialDimension; color: string }) {
  const maturity = data.maturityLevel ? parseMaturityScore(data.maturityLevel) : null;

  return (
    <div className="space-y-3">
      {maturity ? (
        <div>
          <div className="text-[11px] font-medium text-muted-foreground/60 uppercase tracking-wider mb-1.5">KI-Reifegrad</div>
          <MaturityBar score={maturity.score} max={maturity.max} color={color} />
          <div className="text-xs text-muted-foreground/70 mt-1 leading-relaxed">{maturity.description}</div>
        </div>
      ) : data.maturityLevel ? (
        <HighlightedValue label="KI-Reifegrad" value={data.maturityLevel} color={color} />
      ) : null}
      <ChipRow label="Benchmarks" items={data.adoptionBenchmarks} color={color} />
      {data.relevantAiUseCases && data.relevantAiUseCases.length > 0 && (
        <div>
          <div className="text-[11px] font-medium text-muted-foreground/60 uppercase tracking-wider mb-1.5">
            Relevante KI-Anwendungen
          </div>
          <div className="space-y-1.5">
            {data.relevantAiUseCases.map((uc, i) => (
              <div key={i} className="flex items-start gap-2 text-sm text-foreground/75">
                <span className="text-[11px] font-semibold text-muted-foreground/50 mt-px shrink-0">{i + 1}.</span>
                <span className="leading-relaxed">{uc}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Map dimension key -> renderer
function renderDimensionContent(key: ResearchDimensionKey, data: ResearchDimensionBase, color: string) {
  switch (key) {
    case 'companyProfile':
      return <CompanyProfileContent data={data as CompanyProfileDimension} />;
    case 'industryAnalysis':
      return <IndustryAnalysisContent data={data as IndustryAnalysisDimension} color={color} />;
    case 'competitiveLandscape':
      return <CompetitiveLandscapeContent data={data as CompetitiveLandscapeDimension} color={color} />;
    case 'technologyDigitalization':
      return <TechnologyContent data={data as TechnologyDigitalizationDimension} color={color} />;
    case 'regulatoryEnvironment':
      return <RegulatoryContent data={data as RegulatoryEnvironmentDimension} color={color} />;
    case 'strategicChallenges':
      return <ChallengesContent data={data as StrategicChallengesDimension} color={color} />;
    case 'aiReadinessPotential':
      return <AiReadinessContent data={data as AiReadinessPotentialDimension} color={color} />;
    default:
      return null;
  }
}

// ─── Maturity Bar (used by Technology + AI dimension renderers) ──

function parseMaturityScore(text: string): { score: number; max: number; description: string } | null {
  const match = text.match(/^.*?\((\d+)\/(\d+)\)\s*[-–—]\s*(.+)$/);
  if (!match) return null;
  return { score: parseInt(match[1]), max: parseInt(match[2]), description: match[3] };
}

function MaturityBar({ score, max, color }: { score: number; max: number; color: string }) {
  const c = getColors(color);
  const pct = Math.round((score / max) * 100);
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex-1 h-1.5 rounded-full bg-border/30 overflow-hidden">
        <div className={`h-full rounded-full ${c.dot} transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`text-xs font-semibold tabular-nums ${c.text}`}>{score}/{max}</span>
    </div>
  );
}

// ═══ Main ProfilSection ══════════════════════════════════

// ─── Contact type (mirrors ContactRecord from db) ────────

type ContactType = 'ansprechpartner' | 'teilnehmer';

interface Contact {
  id: string;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  is_primary: boolean;
  contact_type: ContactType;
}

interface ProfilSectionProps {
  research: ClientResearch | null;
  clientName: string;
  clientId: string;
}

export function ProfilSection({ research, clientName, clientId }: ProfilSectionProps) {
  const { clientDataVersion } = useAppShell();
  const [contacts, setContacts] = useState<Contact[]>([]);

  useEffect(() => {
    if (!clientId) return;
    fetch(`/api/clients/${clientId}/contacts`)
      .then((r) => r.ok ? r.json() : null)
      .then((data) => { if (data?.contacts) setContacts(data.contacts); })
      .catch(() => {});
  }, [clientId, clientDataVersion]);

  if (!research || research.status !== 'completed') {
    return (
      <div className="flex flex-col items-center justify-center h-80 text-center px-8">
        <div className="w-16 h-16 rounded-2xl bg-muted/30 flex items-center justify-center mb-5">
          <Globe className="w-7 h-7 text-muted-foreground/30" />
        </div>
        <p className="text-sm text-muted-foreground/60 max-w-sm leading-relaxed">
          Noch kein Unternehmensprofil vorhanden. Starte eine Recherche im Chat.
        </p>
      </div>
    );
  }

  // Global source index for footnotes
  const allSources = research.sources ?? [];
  const sourceIndexMap: Record<string, number> = {};
  allSources.forEach((s, i) => { sourceIndexMap[s.url] = i + 1; });

  function getFootnotes(dim: ResearchDimensionBase): number[] {
    return (dim.sourceUrls ?? [])
      .map((url) => sourceIndexMap[url])
      .filter((n): n is number => n != null)
      .sort((a, b) => a - b);
  }

  // Extract company profile facts for the hero section
  const companyProfile = research.dimensions.companyProfile;
  const facts = companyProfile?.keyFacts;

  return (
    <div className="space-y-6">

      {/* ── Zone 1: Company Identity Hero ── */}
      <div className="space-y-3">
        {/* Badges row */}
        <div className="flex items-center gap-2 flex-wrap">
          {research.detected_industry && (
            <Badge variant="outline" className="text-[10px] font-medium bg-muted/10">
              <Factory size={10} className="mr-1" />
              {research.detected_industry}
            </Badge>
          )}
          {research.overall_confidence && (
            <ConfBadge level={research.overall_confidence} />
          )}
          {research.search_count != null && (
            <span className="text-[10px] text-muted-foreground/50">
              {research.search_count} Recherchen
            </span>
          )}
          {research.duration_ms != null && (
            <span className="text-[10px] text-muted-foreground/50">
              {(research.duration_ms / 1000).toFixed(0)}s
            </span>
          )}
        </div>

        {/* Summary */}
        {research.overall_summary && (
          <p className="text-sm text-foreground/85 leading-relaxed">
            {research.overall_summary}
          </p>
        )}

        {/* Key Facts row (economic) */}
        {facts && (facts.founded || facts.headquarters || facts.size || facts.revenueClass) && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {facts.founded && <StatCard icon={Calendar} label="Gegr." value={facts.founded} />}
            {facts.headquarters && <StatCard icon={MapPin} label="Hauptsitz" value={facts.headquarters} />}
            {facts.size && <StatCard icon={Users} label="Größe" value={facts.size} />}
            {facts.revenueClass && <StatCard icon={DollarSign} label="Umsatz" value={facts.revenueClass} />}
          </div>
        )}

      </div>

      {/* ── Kontakte ── */}
      {contacts.length > 0 && (
        <div>
          <div className="flex items-center gap-3 mb-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground/60">
              Kontakte
            </h3>
            <div className="flex-1 h-px bg-border/20" />
            <span className="text-[10px] text-muted-foreground/40 tabular-nums">{contacts.length}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {contacts.map((contact) => {
              const isAnsprechpartner = contact.contact_type === 'ansprechpartner';
              const initials = contact.name
                .split(/\s+/)
                .map((w) => w[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();
              return (
                <div
                  key={contact.id}
                  className={`
                    rounded-xl border px-4 py-3.5 transition-all
                    ${isAnsprechpartner
                      ? 'border-amber-500/25 bg-amber-500/[0.04] dark:bg-amber-500/[0.03]'
                      : 'border-border/40 bg-muted/[0.04]'
                    }
                  `}
                >
                  {/* Header: Avatar + Name + Badge */}
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* Initials avatar */}
                      <div className={`
                        w-9 h-9 rounded-full flex items-center justify-center shrink-0
                        text-[11px] font-bold tracking-tight select-none
                        ${isAnsprechpartner
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/25'
                          : 'bg-muted/40 text-muted-foreground/60 ring-1 ring-border/30'
                        }
                      `}>
                        {initials}
                      </div>
                      {/* Name + Role */}
                      <div className="min-w-0">
                        <span className="text-sm font-semibold text-foreground/90 truncate block">
                          {contact.name}
                        </span>
                        {contact.role && (
                          <span className="text-xs text-muted-foreground/65 block truncate leading-snug">
                            {contact.role}
                          </span>
                        )}
                      </div>
                    </div>
                    {/* Type badge */}
                    <span className={`
                      inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide shrink-0 leading-none mt-0.5
                      ${isAnsprechpartner
                        ? 'bg-amber-500/12 text-amber-700 dark:text-amber-400 border-amber-500/25'
                        : 'bg-muted/30 text-muted-foreground/50 border-border/30'
                      }
                    `}>
                      {isAnsprechpartner ? 'Ansprechpartner' : 'Beteiligter'}
                    </span>
                  </div>
                  {/* Contact details */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 ml-[46px]">
                    {contact.email && (
                      <a
                        href={`mailto:${contact.email}`}
                        className="flex items-center gap-1.5 text-xs text-primary/70 hover:text-primary transition-colors"
                      >
                        <Mail size={12} className="shrink-0" />
                        <span className="truncate">{contact.email}</span>
                      </a>
                    )}
                    {contact.phone && (
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground/60">
                        <Phone size={12} />
                        {contact.phone}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Zone 2: Dimension Sections (skip companyProfile — already in Hero StatCards) ── */}
      <div className="space-y-4">
        {RESEARCH_DIMENSION_META.filter((meta) => meta.key !== 'companyProfile').map((meta) => {
          const data = research.dimensions[meta.key] as ResearchDimensionBase | undefined;
          if (!data) return null;

          const footnotes = getFootnotes(data);

          return (
            <DimensionSection
              key={meta.key}
              iconName={meta.iconName}
              label={meta.label}
              color={meta.color}
              confidence={data.confidence}
            >
              {/* Structured content (scannable) */}
              {renderDimensionContent(meta.key, data, meta.color)}

              {/* Prose detail (expandable) */}
              <ProseExpander
                content={data.content}
                footnotes={footnotes}
                sources={allSources}
              />
            </DimensionSection>
          );
        })}
      </div>

      {/* ── Zone 3: Global Source List ── */}
      {allSources.length > 0 && (
        <div className="space-y-2 pt-2">
          <div className="flex items-center gap-3 mb-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground/60">
              Quellen ({allSources.length})
            </h3>
            <div className="flex-1 h-px bg-border/20" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
            {allSources.map((src, i) => (
              <a
                key={i}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-2 text-xs text-foreground/60 hover:text-primary transition-colors group py-0.5"
              >
                <span className="text-[11px] font-semibold text-primary/40 mt-px shrink-0">[{i + 1}]</span>
                <span className="group-hover:underline truncate">{src.title || src.url}</span>
                <ExternalLink size={10} className="shrink-0 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
