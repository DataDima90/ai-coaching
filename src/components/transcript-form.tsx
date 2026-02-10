'use client';

import { useActionState, useState } from 'react';
import { extractInsights } from '@/app/actions/extract';
import { InsightDisplay } from '@/components/insight-display';
import { ProgressIndicator } from '@/components/progress-indicator';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function TranscriptForm() {
  const [state, formAction, pending] = useActionState(extractInsights, null);
  const [transcriptLength, setTranscriptLength] = useState(0);

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTranscriptLength(e.target.value.length);
  };

  return (
    <div className="space-y-6">
      <form action={formAction} className="space-y-4">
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

        {state?.errors?._form && (
          <div className="space-y-1">
            {state.errors._form.map((error: string, index: number) => (
              <Alert key={index} variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ))}
          </div>
        )}

        <Button type="submit" disabled={pending} className="w-full">
          {pending ? 'Extracting...' : 'Extract Insights'}
        </Button>
      </form>

      <ProgressIndicator pending={pending} />

      {state?.success && state?.data && <InsightDisplay data={state.data} />}
    </div>
  );
}
