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
    <Card className={isTopFive ? 'border-amber-300 bg-amber-50/30' : ''}>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            {rank !== undefined && (
              <span
                className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold ${
                  isTopFive
                    ? 'bg-amber-100 text-amber-800 border border-amber-300'
                    : 'bg-gray-100 text-gray-600'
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
        <div className="bg-red-50 border border-red-100 rounded-md p-3">
          <h4 className="font-semibold text-xs text-red-700 mb-1">Problem</h4>
          <p className="text-sm text-red-900">{useCase.problemStatement}</p>
        </div>

        {/* Description */}
        <p className="text-sm text-gray-600">{useCase.description}</p>

        {/* AI Approach */}
        <div>
          <h4 className="font-semibold text-xs text-gray-500 mb-1">AI Approach</h4>
          <Badge className="bg-purple-100 text-purple-800 border-purple-200">
            {useCase.aiApproach}
          </Badge>
        </div>

        {/* Expected Benefit */}
        <div>
          <h4 className="font-semibold text-xs text-gray-500 mb-1">Expected Benefit</h4>
          <p className="text-sm text-green-700">{useCase.expectedBenefit}</p>
        </div>

        {/* Source References */}
        <div className="flex flex-wrap gap-1 pt-2 border-t">
          {useCase.sourcePainPoints.map((ref, i) => (
            <Badge key={`pp-${i}`} variant="secondary" className="text-xs bg-red-50 text-red-700">
              {ref}
            </Badge>
          ))}
          {useCase.sourceProcesses.map((ref, i) => (
            <Badge key={`pr-${i}`} variant="secondary" className="text-xs bg-blue-50 text-blue-700">
              {ref}
            </Badge>
          ))}
          {useCase.sourceOpportunities.map((ref, i) => (
            <Badge key={`op-${i}`} variant="secondary" className="text-xs bg-green-50 text-green-700">
              {ref}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
