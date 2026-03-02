import { getClient } from '@/lib/db/clients';
import { ClientPageContent } from '@/components/client-page-content';
import Link from 'next/link';
import type { PanelTab } from '@/types/panel-control';

export default async function ClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;

  let client;
  try {
    client = await getClient(id);
  } catch {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Client not found</h1>
          <Link href="/dashboard" className="text-primary hover:underline">Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  // Validate tab parameter
  const validTabs: PanelTab[] = ['übersicht', 'profil', 'erkenntnisse', 'gesamtbild', 'strategie', 'roadmap', 'daten', 'artefakte'];
  const initialTab = tab && validTabs.includes(tab as PanelTab) ? (tab as PanelTab) : undefined;

  return (
    <ClientPageContent
      clientId={client.id}
      clientName={client.name}
      clientIndustry={client.industry}
      initialTab={initialTab}
    />
  );
}
