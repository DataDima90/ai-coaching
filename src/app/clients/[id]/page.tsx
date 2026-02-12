import { getClient } from '@/lib/db/clients';
import { ChatPanelLayout } from '@/components/chat-panel-layout';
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
    <ChatPanelLayout
      clientId={client.id}
      clientName={client.name}
      clientIndustry={client.industry}
    />
  );
}
