import { ExtractionResult, PainPoint, Process, Opportunity } from '@/types/insights';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface InsightDisplayProps {
  data: ExtractionResult;
}

export function InsightDisplay({ data }: InsightDisplayProps) {
  const getSeverityColor = (severity: 'high' | 'medium' | 'low') => {
    switch (severity) {
      case 'high':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'medium':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'low':
        return 'bg-green-100 text-green-800 border-green-200';
    }
  };

  const getImpactColor = (impact: 'high' | 'medium' | 'low') => {
    return getSeverityColor(impact);
  };

  return (
    <div className="space-y-8 mt-8">
      {/* Summary Section */}
      {data.summary && (
        <Card className="bg-blue-50 border-blue-200">
          <CardHeader>
            <CardTitle className="text-xl">Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700">{data.summary}</p>
          </CardContent>
        </Card>
      )}

      {/* Pain Points Section */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-2xl font-bold">Pain Points</h2>
          <Badge variant="outline">{data.painPoints.length}</Badge>
        </div>

        {data.painPoints.length === 0 ? (
          <p className="text-muted-foreground">No pain points identified</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.painPoints.map((painPoint: PainPoint, index: number) => (
              <Card key={index}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg">{painPoint.title}</CardTitle>
                    <Badge className={getSeverityColor(painPoint.severity)}>
                      {painPoint.severity}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm text-gray-600">{painPoint.description}</p>
                  {painPoint.quote && (
                    <blockquote className="border-l-4 border-gray-300 pl-3 italic text-sm text-gray-500">
                      "{painPoint.quote}"
                    </blockquote>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Processes Section */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-2xl font-bold">Processes</h2>
          <Badge variant="outline">{data.processes.length}</Badge>
        </div>

        {data.processes.length === 0 ? (
          <p className="text-muted-foreground">No processes identified</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.processes.map((process: Process, index: number) => (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="text-lg">{process.name}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-gray-600">{process.description}</p>

                  {process.steps.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-sm mb-2">Steps:</h4>
                      <ol className="list-decimal list-inside text-sm space-y-1">
                        {process.steps.map((step: string, stepIndex: number) => (
                          <li key={stepIndex}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {process.inefficiencies.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-sm mb-2 text-amber-700">
                        Inefficiencies:
                      </h4>
                      <ul className="list-disc list-inside text-sm space-y-1 text-amber-600">
                        {process.inefficiencies.map((inefficiency: string, ineffIndex: number) => (
                          <li key={ineffIndex}>{inefficiency}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Opportunities Section */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-2xl font-bold">Opportunities</h2>
          <Badge variant="outline">{data.opportunities.length}</Badge>
        </div>

        {data.opportunities.length === 0 ? (
          <p className="text-muted-foreground">No opportunities identified</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.opportunities.map((opportunity: Opportunity, index: number) => (
              <Card key={index}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg">{opportunity.title}</CardTitle>
                    <Badge className={getImpactColor(opportunity.impact)}>
                      {opportunity.impact}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm text-gray-600">{opportunity.description}</p>

                  {opportunity.relatedPainPoints.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-xs mb-1">Related Pain Points:</h4>
                      <div className="flex flex-wrap gap-1">
                        {opportunity.relatedPainPoints.map((painPoint: string, ppIndex: number) => (
                          <Badge
                            key={ppIndex}
                            variant="secondary"
                            className="text-xs"
                          >
                            {painPoint}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
