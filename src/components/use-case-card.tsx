import { UseCase } from '@/types/pipeline';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface UseCaseCardProps {
  useCase: UseCase;
  rank?: number;
  isTopFive?: boolean;
  compositeScore?: number;
}

export function UseCaseCard({ useCase, rank, isTopFive, compositeScore }: UseCaseCardProps) {
  return (
    <Card className={isTopFive ? 'border-amber-500/40 bg-amber-500/10' : ''}>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            {rank !== undefined && (
              <span
                className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold ${
                  isTopFive
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                #{rank}
              </span>
            )}
            <CardTitle className="text-lg">{useCase.title}</CardTitle>
          </div>
          {compositeScore !== undefined && (
            <Badge variant="outline" className="shrink-0">
              Score: {compositeScore.toFixed(1)}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Problem Statement */}
        <div className="bg-red-500/10 border border-red-500/20 rounded-md p-3">
          <h4 className="font-semibold text-xs text-red-400 mb-1">Problem</h4>
          <p className="text-sm text-red-300">{useCase.problemStatement}</p>
        </div>

        {/* Description */}
        <p className="text-sm text-muted-foreground">{useCase.description}</p>

        {/* AI Approach */}
        <div>
          <h4 className="font-semibold text-xs text-muted-foreground mb-1">AI Approach</h4>
          <Badge className="bg-purple-500/15 text-purple-400 border-purple-500/30">
            {useCase.aiApproach}
          </Badge>
        </div>

        {/* Expected Benefit */}
        <div>
          <h4 className="font-semibold text-xs text-muted-foreground mb-1">Expected Benefit</h4>
          <p className="text-sm text-green-400">{useCase.expectedBenefit}</p>
        </div>

        {/* Source References */}
        <div className="flex flex-wrap gap-1 pt-2 border-t">
          {useCase.sourcePainPoints.map((ref, i) => (
            <Badge key={`pp-${i}`} variant="secondary" className="text-xs bg-red-500/10 text-red-400">
              {ref}
            </Badge>
          ))}
          {useCase.sourceProcesses.map((ref, i) => (
            <Badge key={`pr-${i}`} variant="secondary" className="text-xs bg-blue-500/10 text-blue-400">
              {ref}
            </Badge>
          ))}
          {useCase.sourceOpportunities.map((ref, i) => (
            <Badge key={`op-${i}`} variant="secondary" className="text-xs bg-green-500/10 text-green-400">
              {ref}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
