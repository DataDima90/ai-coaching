import { TranscriptForm } from '@/components/transcript-form';

export default function HomePage() {
  return (
    <main className="container mx-auto py-10 px-4">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold">AI Use Case Generator</h1>
        <p className="text-muted-foreground mt-2 mb-8">
          Paste an interview transcript below to extract pain points, processes, and opportunities.
        </p>
        <TranscriptForm />
      </div>
    </main>
  );
}
