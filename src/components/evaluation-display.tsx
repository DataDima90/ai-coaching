import { UseCaseEvaluation } from '@/types/pipeline';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface EvaluationDisplayProps {
  evaluation: UseCaseEvaluation;
}

function getScoreColor(score: number, inverted = false): string {
  const effectiveScore = inverted ? 11 - score : score;
  if (effectiveScore >= 7) return 'text-green-700';
  if (effectiveScore >= 4) return 'text-amber-700';
  return 'text-red-700';
}

function getProgressColor(score: number, inverted = false): string {
  const effectiveScore = inverted ? 11 - score : score;
  if (effectiveScore >= 7) return '[&>div]:bg-green-500';
  if (effectiveScore >= 4) return '[&>div]:bg-amber-500';
  return '[&>div]:bg-red-500';
}

function getConfidenceColor(confidence: 'high' | 'medium' | 'low'): string {
  switch (confidence) {
    case 'high':
      return 'bg-green-100 text-green-800 border-green-200';
    case 'medium':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'low':
      return 'bg-red-100 text-red-800 border-red-200';
  }
}

interface ScoreBarProps {
  label: string;
  score: number;
  confidence: 'high' | 'medium' | 'low';
  rationale: string;
  inverted?: boolean;
}

function ScoreBar({ label, score, confidence, rationale, inverted }: ScoreBarProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{label}</span>
        <div className="flex items-center gap-2">
          <span className={`text-sm font-bold ${getScoreColor(score, inverted)}`}>
            {score}/10
          </span>
          <Badge className={`text-xs ${getConfidenceColor(confidence)}`}>
            {confidence}
          </Badge>
        </div>
      </div>
      <Progress
        value={score * 10}
        className={`h-2 ${getProgressColor(score, inverted)}`}
      />
      <p className="text-xs text-gray-500">{rationale}</p>
    </div>
  );
}

export function EvaluationDisplay({ evaluation }: EvaluationDisplayProps) {
  return (
    <div className="space-y-4">
      <ScoreBar
        label="Feasibility"
        score={evaluation.feasibility.score}
        confidence={evaluation.feasibility.confidence}
        rationale={evaluation.feasibility.rationale}
      />
      <ScoreBar
        label="Business Impact"
        score={evaluation.businessImpact.score}
        confidence={evaluation.businessImpact.confidence}
        rationale={evaluation.businessImpact.rationale}
      />
      <ScoreBar
        label="Technical Complexity"
        score={evaluation.technicalComplexity.score}
        confidence={evaluation.technicalComplexity.confidence}
        rationale={evaluation.technicalComplexity.rationale}
        inverted
      />

      {evaluation.openQuestions.length > 0 && (
        <div>
          <h4 className="font-semibold text-sm mb-1 text-blue-700">Open Questions</h4>
          <ul className="list-disc list-inside text-sm space-y-1 text-gray-600">
            {evaluation.openQuestions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </div>
      )}

      {evaluation.risks.length > 0 && (
        <div>
          <h4 className="font-semibold text-sm mb-1 text-amber-700">Risks</h4>
          <ul className="list-disc list-inside text-sm space-y-1 text-amber-600">
            {evaluation.risks.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
