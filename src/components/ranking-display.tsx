import { RankingResult } from '@/types/pipeline';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

interface RankingDisplayProps {
  ranking: RankingResult;
}

export function RankingDisplay({ ranking }: RankingDisplayProps) {
  const topFive = ranking.rankedUseCases
    .filter((r) => r.isTopFive)
    .sort((a, b) => a.rank - b.rank);

  const remaining = ranking.rankedUseCases
    .filter((r) => !r.isTopFive)
    .sort((a, b) => a.rank - b.rank);

  return (
    <div className="space-y-8">
      {/* Top 5 Recommendations */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-2xl font-bold">Top 5 Recommendations</h2>
        </div>
        <div className="space-y-4">
          {topFive.map((ranked) => (
            <Card key={ranked.rank} className="border-amber-300 bg-gradient-to-r from-amber-50/50 to-white">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center justify-center w-10 h-10 rounded-full bg-amber-100 text-amber-800 border-2 border-amber-300 text-lg font-bold">
                      #{ranked.rank}
                    </span>
                    <div>
                      <CardTitle className="text-lg">{ranked.useCase.title}</CardTitle>
                      <p className="text-sm text-gray-500 mt-1">{ranked.useCase.description}</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-base font-bold px-3 py-1">
                    {ranked.compositeScore.toFixed(1)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <p className="text-sm text-gray-700">{ranked.rankingRationale}</p>
                  <div className="flex gap-4 text-xs text-gray-500">
                    <span>Feasibility: <strong>{ranked.evaluation.feasibility.score}/10</strong></span>
                    <span>Impact: <strong>{ranked.evaluation.businessImpact.score}/10</strong></span>
                    <span>Complexity: <strong>{ranked.evaluation.technicalComplexity.score}/10</strong></span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <Separator />

      {/* Ranking Methodology */}
      <div>
        <h3 className="text-lg font-semibold mb-3">Ranking Methodology</h3>
        <Card className="bg-gray-50">
          <CardContent className="pt-6 space-y-4">
            <p className="text-sm text-gray-700">{ranking.methodology}</p>

            {ranking.clientPriorities.length > 0 && (
              <div>
                <h4 className="font-semibold text-sm mb-2">Client Priorities</h4>
                <div className="flex flex-wrap gap-1">
                  {ranking.clientPriorities.map((priority, i) => (
                    <Badge key={i} variant="secondary" className="text-xs">
                      {priority}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h4 className="font-semibold text-sm mb-2">Scoring Weights</h4>
              <div className="flex gap-4 text-sm">
                <span className="text-green-700">
                  Feasibility: <strong>{(ranking.scoringBreakdown.feasibilityWeight * 100).toFixed(0)}%</strong>
                </span>
                <span className="text-blue-700">
                  Business Impact: <strong>{(ranking.scoringBreakdown.businessImpactWeight * 100).toFixed(0)}%</strong>
                </span>
                <span className="text-amber-700">
                  Complexity Penalty: <strong>{(ranking.scoringBreakdown.technicalComplexityWeight * 100).toFixed(0)}%</strong>
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Complete Ranking */}
      {remaining.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-3">Complete Ranking</h3>
          <div className="space-y-2">
            {remaining.map((ranked) => (
              <Card key={ranked.rank} className="py-0">
                <CardContent className="flex items-center gap-4 py-3">
                  <span className="flex items-center justify-center w-7 h-7 rounded-full bg-gray-100 text-gray-600 text-sm font-bold">
                    #{ranked.rank}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{ranked.useCase.title}</p>
                    <p className="text-xs text-gray-500 truncate">{ranked.rankingRationale}</p>
                  </div>
                  <Badge variant="outline" className="shrink-0">
                    {ranked.compositeScore.toFixed(1)}
                  </Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
