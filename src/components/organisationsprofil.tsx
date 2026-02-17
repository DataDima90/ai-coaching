'use client';

import { useState, useRef, useCallback } from 'react';
import {
  Building2, AlertTriangle, Workflow, Database, Brain, Lightbulb,
  ChevronDown, ChevronUp, Check, Circle, Minus,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  DimensionAnswer,
  DimensionKey,
  DimensionDefinition,
  DimensionStatus,
  ConfidenceLevel,
  DIMENSION_DEFINITIONS,
  computeDimensionStatus,
} from '@/types/dimensions';

// ─── Icon Lookup ─────────────────────────────────────────

const DIMENSION_ICONS: Record<string, typeof Building2> = {
  Building2,
  AlertTriangle,
  Workflow,
  Database,
  Brain,
  Lightbulb,
};

// ─── Color config per dimension ──────────────────────────

const STATUS_COLORS: Record<DimensionStatus, { dot: string; label: string }> = {
  complete: { dot: 'bg-green-500', label: 'Vollständig' },
  partial: { dot: 'bg-amber-500', label: 'Teilweise' },
  empty: { dot: 'bg-red-500/60', label: 'Offen' },
};

const DIMENSION_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  blue: { bg: 'bg-blue-500/10', text: 'text-blue-600 dark:text-blue-400', border: 'border-blue-500/20' },
  red: { bg: 'bg-red-500/10', text: 'text-red-600 dark:text-red-400', border: 'border-red-500/20' },
  purple: { bg: 'bg-purple-500/10', text: 'text-purple-600 dark:text-purple-400', border: 'border-purple-500/20' },
  cyan: { bg: 'bg-cyan-500/10', text: 'text-cyan-600 dark:text-cyan-400', border: 'border-cyan-500/20' },
  emerald: { bg: 'bg-emerald-500/10', text: 'text-emerald-600 dark:text-emerald-400', border: 'border-emerald-500/20' },
  amber: { bg: 'bg-amber-500/10', text: 'text-amber-600 dark:text-amber-400', border: 'border-amber-500/20' },
};

const CONFIDENCE_CONFIG: Record<ConfidenceLevel, { label: string; color: string }> = {
  high: { label: 'Hoch', color: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20' },
  medium: { label: 'Mittel', color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' },
  low: { label: 'Niedrig', color: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20' },
};

// ─── Main Section ────────────────────────────────────────

interface OrganisationsprofilSectionProps {
  clientId: string;
  answers: DimensionAnswer[];
  onAnswerChange?: () => void;
}

export function OrganisationsprofilSection({ clientId, answers, onAnswerChange }: OrganisationsprofilSectionProps) {
  const [expandedDimension, setExpandedDimension] = useState<DimensionKey | null>(null);

  const toggleDimension = (key: DimensionKey) => {
    setExpandedDimension((prev) => (prev === key ? null : key));
  };

  // Global summary
  const totalQuestions = DIMENSION_DEFINITIONS.reduce((sum, d) => sum + d.questions.length, 0);
  const totalAnswered = answers.filter((a) => a.answer != null && a.answer.trim() !== '').length;

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex items-center gap-3 mb-4">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground/60">
          Organisationsprofil
        </h3>
        <div className="flex-1 h-px bg-border/30" />
        <span className="text-[10px] text-muted-foreground/40 tabular-nums">
          {totalAnswered}/{totalQuestions}
        </span>
      </div>

      {/* Dimension Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {DIMENSION_DEFINITIONS.map((dim) => {
          const { status, answered, total } = computeDimensionStatus(dim.key, answers);
          const isExpanded = expandedDimension === dim.key;

          return (
            <DimensionCard
              key={dim.key}
              definition={dim}
              status={status}
              answered={answered}
              total={total}
              isExpanded={isExpanded}
              onClick={() => toggleDimension(dim.key)}
            />
          );
        })}
      </div>

      {/* Expanded Detail */}
      {expandedDimension && (
        <DimensionDetail
          clientId={clientId}
          definition={DIMENSION_DEFINITIONS.find((d) => d.key === expandedDimension)!}
          answers={answers.filter((a) => a.dimension === expandedDimension)}
          onAnswerChange={onAnswerChange}
        />
      )}
    </div>
  );
}

// ─── Dimension Card ──────────────────────────────────────

function DimensionCard({
  definition,
  status,
  answered,
  total,
  isExpanded,
  onClick,
}: {
  definition: DimensionDefinition;
  status: DimensionStatus;
  answered: number;
  total: number;
  isExpanded: boolean;
  onClick: () => void;
}) {
  const Icon = DIMENSION_ICONS[definition.iconName] ?? Circle;
  const colors = DIMENSION_COLORS[definition.color] ?? DIMENSION_COLORS.blue;
  const statusConfig = STATUS_COLORS[status];

  return (
    <button
      onClick={onClick}
      className={`
        w-full text-left rounded-xl border p-3.5 transition-all duration-200
        hover:bg-muted/20 group cursor-pointer
        ${isExpanded
          ? `${colors.border} bg-muted/10 dark:bg-muted/5`
          : 'border-border/40 bg-transparent'
        }
      `}
    >
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className={`w-8 h-8 rounded-lg ${colors.bg} flex items-center justify-center shrink-0`}>
          <Icon size={15} className={colors.text} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-foreground/80 truncate">
              {definition.label}
            </span>
            {isExpanded ? (
              <ChevronUp size={12} className="text-muted-foreground/40 shrink-0" />
            ) : (
              <ChevronDown size={12} className="text-muted-foreground/40 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
            )}
          </div>

          {/* Progress */}
          <div className="flex items-center gap-2 mt-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dot}`} />
            <span className="text-[10px] text-muted-foreground/50 tabular-nums">
              {answered}/{total} beantwortet
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}

// ─── Dimension Detail (expanded) ─────────────────────────

function DimensionDetail({
  clientId,
  definition,
  answers,
  onAnswerChange,
}: {
  clientId: string;
  definition: DimensionDefinition;
  answers: DimensionAnswer[];
  onAnswerChange?: () => void;
}) {
  const colors = DIMENSION_COLORS[definition.color] ?? DIMENSION_COLORS.blue;

  return (
    <div className={`rounded-xl border ${colors.border} bg-muted/5 dark:bg-muted/[0.02] p-4 space-y-3 animate-fade-up`}>
      <h4 className="text-xs font-semibold text-foreground/70 flex items-center gap-2">
        {definition.label}
        <span className="text-[10px] font-normal text-muted-foreground/40">
          — Klicke auf eine Frage zum Bearbeiten
        </span>
      </h4>

      <div className="space-y-2">
        {definition.questions.map((q) => {
          const existing = answers.find((a) => a.question_key === q.key);
          return (
            <DimensionQuestion
              key={q.key}
              clientId={clientId}
              dimension={definition.key}
              questionKey={q.key}
              label={q.label}
              description={q.description}
              answer={existing?.answer ?? null}
              confidence={existing?.confidence ?? null}
              updatedBy={existing?.updated_by ?? null}
              onSaved={onAnswerChange}
            />
          );
        })}
      </div>
    </div>
  );
}

// ─── Single Question Row ─────────────────────────────────

function DimensionQuestion({
  clientId,
  dimension,
  questionKey,
  label,
  description,
  answer,
  confidence,
  updatedBy,
  onSaved,
}: {
  clientId: string;
  dimension: DimensionKey;
  questionKey: string;
  label: string;
  description: string;
  answer: string | null;
  confidence: ConfidenceLevel | null;
  updatedBy: string | null;
  onSaved?: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(answer ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasAnswer = answer != null && answer.trim() !== '';

  const saveAnswer = useCallback(
    async (newValue: string) => {
      setIsSaving(true);
      try {
        await fetch(`/api/clients/${clientId}/dimensions`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dimension,
            questionKey,
            answer: newValue.trim() || null,
            confidence: newValue.trim() ? 'high' : null,
            updatedBy: 'berater',
          }),
        });
        onSaved?.();
      } catch (error) {
        console.error('Failed to save dimension answer:', error);
      } finally {
        setIsSaving(false);
      }
    },
    [clientId, dimension, questionKey, onSaved]
  );

  const handleChange = (newValue: string) => {
    setValue(newValue);
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => saveAnswer(newValue), 1500);
  };

  const handleBlur = () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveAnswer(value);
    }
    if (!value.trim()) setIsEditing(false);
  };

  return (
    <div className="group">
      <button
        onClick={() => setIsEditing(!isEditing)}
        className="w-full flex items-start gap-2.5 text-left py-1.5 px-2 -mx-2 rounded-lg hover:bg-muted/20 transition-colors"
      >
        {/* Status indicator */}
        {hasAnswer ? (
          <Check size={12} className="text-green-500 mt-0.5 shrink-0" />
        ) : (
          <Minus size={12} className="text-muted-foreground/30 mt-0.5 shrink-0" />
        )}

        {/* Question */}
        <div className="flex-1 min-w-0">
          <span className={`text-xs ${hasAnswer ? 'text-foreground/70' : 'text-muted-foreground/50'}`}>
            {label}
          </span>
          {hasAnswer && !isEditing && (
            <p className="text-[11px] text-muted-foreground/60 line-clamp-1 mt-0.5">
              {answer}
            </p>
          )}
        </div>

        {/* Badges */}
        <div className="flex items-center gap-1.5 shrink-0">
          {confidence && (
            <Badge variant="outline" className={`text-[9px] px-1.5 py-0 h-4 ${CONFIDENCE_CONFIG[confidence].color}`}>
              {CONFIDENCE_CONFIG[confidence].label}
            </Badge>
          )}
          {updatedBy && updatedBy.startsWith('agent:') && (
            <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 bg-primary/5 text-primary/60 border-primary/20">
              AI
            </Badge>
          )}
          {isSaving && (
            <span className="text-[9px] text-muted-foreground/40">...</span>
          )}
        </div>
      </button>

      {/* Editable textarea */}
      {isEditing && (
        <div className="ml-5 mt-1 mb-2 space-y-1.5 animate-fade-up">
          <p className="text-[10px] text-muted-foreground/40">{description}</p>
          <Textarea
            value={value}
            onChange={(e) => handleChange(e.target.value)}
            onBlur={handleBlur}
            placeholder="Antwort eingeben..."
            className="min-h-[60px] text-xs resize-none bg-background/50 border-border/30 focus:border-primary/30"
            autoFocus
          />
        </div>
      )}
    </div>
  );
}
