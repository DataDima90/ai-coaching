import { getClient } from '@/lib/db/clients';
import Link from 'next/link';

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let client;
  try {
    client = await getClient(id);
  } catch {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Client not found</h1>
          <Link href="/" className="text-primary hover:underline">Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-8">
      <Link href="/" className="text-muted-foreground hover:text-foreground text-sm mb-4 inline-block">
        &larr; Back to Dashboard
      </Link>
      <h1 className="text-2xl font-bold">{client.name}</h1>
      <p className="text-muted-foreground">{client.industry}</p>
      <div className="mt-8 border border-dashed border-border rounded-lg p-12 text-center text-muted-foreground">
        Chat + Panel interface will be implemented in Phase 5.
      </div>
    </div>
  );
}
