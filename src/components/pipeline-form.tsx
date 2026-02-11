'use client';

import { useState } from 'react';
import { usePipelineStream } from '@/lib/hooks/use-pipeline-stream';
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
  const [transcript, setTranscript] = useState('');
  const [transcriptLength, setTranscriptLength] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);

  const {
    activityLog,
    isRunning,
    error,
    result,
    completedStages,
    startPipeline,
    reset,
  } = usePipelineStream();

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTranscript(e.target.value);
    setTranscriptLength(e.target.value.length);
    setValidationError(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Client-side validation
    if (transcript.length < 100) {
      setValidationError('Transcript must be at least 100 characters long');
      return;
    }

    await startPipeline(transcript);
  };

  const handleRetry = async () => {
    await startPipeline(transcript, completedStages);
  };

  // Determine which stages are already completed
  const completedStageNames: string[] = [];
  if (completedStages?.extraction) completedStageNames.push('extraction');
  if (completedStages?.useCases) completedStageNames.push('generation');
  if (completedStages?.evaluatedUseCases) completedStageNames.push('evaluation');
  if (completedStages?.ranking) completedStageNames.push('ranking');

  const allStages = ['extraction', 'generation', 'evaluation', 'ranking'];
  const hasError = error && !result;
  const hasPartialResults = completedStageNames.length > 0 && !result;
  const showProgress = isRunning || hasPartialResults;

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-4">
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
            name="transcript"
            value={transcript}
            onChange={handleTextareaChange}
            placeholder="Paste your interview transcript here..."
            rows={8}
            disabled={isRunning}
            className="resize-y min-h-[200px]"
          />

          {validationError && (
            <div className="mt-2">
              <Alert variant="destructive">
                <AlertDescription>{validationError}</AlertDescription>
              </Alert>
            </div>
          )}
        </div>

        {/* Stage progress tracker - visible during processing and after errors */}
        {showProgress && (
          <div className="p-4 border rounded-lg bg-muted/30">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium">
                Pipeline Progress: {completedStageNames.length}/{allStages.length} stages
              </span>
              {isRunning && (
                <span className="text-xs text-muted-foreground animate-pulse">Processing...</span>
              )}
            </div>
            <div className="flex gap-2">
              {allStages.map((stage) => {
                const isDone = completedStageNames.includes(stage);
                const isActive = isRunning && !isDone &&
                  completedStageNames.length === allStages.indexOf(stage);
                return (
                  <div key={stage} className="flex-1">
                    <div
                      className={`h-2 rounded-full transition-colors duration-500 ${
                        isDone
                          ? 'bg-green-500'
                          : isActive
                            ? 'bg-blue-400 animate-pulse'
                            : 'bg-muted-foreground/20'
                      }`}
                    />
                    <span className={`text-xs mt-1 block text-center ${
                      isDone ? 'text-green-700 font-medium' : isActive ? 'text-blue-600' : 'text-muted-foreground'
                    }`}>
                      {isDone ? '\u2713 ' : ''}{stageLabels[stage]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Error display */}
        {hasError && (
          <div>
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          </div>
        )}

        <div className="flex gap-2">
          <Button
            type="submit"
            disabled={isRunning || transcript.length < 100}
            className="flex-1"
          >
            {isRunning
              ? 'Processing...'
              : hasPartialResults
                ? 'Retry'
                : 'Analyze & Generate Use Cases'}
          </Button>

          {hasPartialResults && !isRunning && (
            <Button
              type="button"
              variant="outline"
              onClick={handleRetry}
              disabled={isRunning}
            >
              Retry from Checkpoint
            </Button>
          )}

          {(result || error) && !isRunning && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reset();
                setTranscript('');
                setTranscriptLength(0);
                setValidationError(null);
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </form>

      <PipelineProgress entries={activityLog} isRunning={isRunning} />

      {result && <PipelineResults data={result} activityLog={activityLog} />}
    </div>
  );
}
