import { PipelineForm } from '@/components/pipeline-form';

export default function HomePage() {
  return (
    <main className="container mx-auto py-10 px-4">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold">AI Use Case Generator</h1>
        <p className="text-muted-foreground mt-2 mb-8">
          Paste an interview transcript below to extract insights, generate AI use cases, evaluate feasibility, and get a ranked Top 5.
        </p>
        <PipelineForm />
      </div>
    </main>
  );
}
