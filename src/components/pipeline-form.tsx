'use client';

import { useActionState, useState } from 'react';
import { runPipeline } from '@/app/actions/pipeline';
import { PipelineProgress } from '@/components/pipeline-progress';
import { PipelineResults } from '@/components/pipeline-results';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';

const stageLabels: Record<string, string> = {
  extraction: 'Extraction',
  generation: 'Generation',
  evaluation: 'Evaluation',
  ranking: 'Ranking',
};

export function PipelineForm() {
  const [state, formAction, pending] = useActionState(runPipeline, null);
  const [transcriptLength, setTranscriptLength] = useState(0);

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTranscriptLength(e.target.value.length);
  };

  // Determine which stages are already completed
  const completed = state?.completedStages;
  const completedStageNames = [];
  if (completed?.extraction) completedStageNames.push('extraction');
  if (completed?.useCases) completedStageNames.push('generation');
  if (completed?.evaluatedUseCases) completedStageNames.push('evaluation');
  if (completed?.ranking) completedStageNames.push('ranking');

  const hasError = state?.errors?._form && !state?.success;
  const hasPartialResults = completedStageNames.length > 0 && !state?.success;

  return (
    <div className="space-y-6">
      <form action={formAction} className="space-y-4">
        {/* Pass preserved transcript as hidden field for retries */}
        {state?.transcript && (
          <input type="hidden" name="transcript" value={state.transcript} />
        )}

        <div>
          <div className="flex justify-between items-center mb-2">
            <label htmlFor="transcript" className="text-sm font-medium">
              Interview Transcript
            </label>
            <span className="text-xs text-muted-foreground">
              {transcriptLength.toLocaleString()} / 100,000
            </span>
          </div>

          <Textarea
            id="transcript"
            name={state?.transcript ? undefined : 'transcript'}
            placeholder="Paste your interview transcript here..."
            rows={8}
            disabled={pending}
            onChange={handleTextareaChange}
            className="resize-y min-h-[200px]"
          />

          {state?.errors?.transcript && (
            <div className="mt-2 space-y-1">
              {state.errors.transcript.map((error: string, index: number) => (
                <Alert key={index} variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ))}
            </div>
          )}
        </div>

        {/* Completed stages indicator */}
        {hasPartialResults && (
          <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg">
            <span className="text-sm text-green-800 font-medium">Completed:</span>
            {completedStageNames.map((name) => (
              <Badge key={name} className="bg-green-100 text-green-800 border-green-300">
                {stageLabels[name]}
              </Badge>
            ))}
          </div>
        )}

        {/* Error display */}
        {hasError && (
          <div className="space-y-1">
            {state.errors!._form!.map((error: string, index: number) => (
              <Alert key={index} variant="destructive">
                <AlertDescription>
                  {error}
                  {state.errors?._stage && (
                    <span className="block text-xs mt-1 opacity-75">
                      Failed at stage: {stageLabels[state.errors._stage] ?? state.errors._stage}
                    </span>
                  )}
                </AlertDescription>
              </Alert>
            ))}
          </div>
        )}

        <Button type="submit" disabled={pending} className="w-full">
          {pending
            ? 'Processing Pipeline...'
            : hasPartialResults
              ? `Retry from ${stageLabels[state?.errors?._stage ?? ''] ?? 'failed stage'}`
              : 'Analyze & Generate Use Cases'}
        </Button>
      </form>

      <PipelineProgress pending={pending} />

      {state?.success && state?.data && <PipelineResults data={state.data} />}
    </div>
  );
}
