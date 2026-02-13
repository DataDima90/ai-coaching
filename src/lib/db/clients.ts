import { supabase } from './supabase';
import { Client, ClientWithBerater, CreateClientInput } from '@/types/client';
import { PipelineResults } from '@/types/pipeline-results';

// Pipeline status derived from results
export type PipelineStatus =
  | 'new'           // No results yet
  | 'extracted'     // Extraction done
  | 'generated'     // Use cases generated
  | 'evaluated'     // Use cases evaluated
  | 'complete';     // Ranking done

export interface ClientWithStatus extends Client {
  pipelineStatus: PipelineStatus;
  pipelineSummary: {
    painPointsCount: number;
    useCasesCount: number;
    topFiveReady: boolean;
  };
  nextStep: string;
}

export async function createClient(
  input: CreateClientInput,
  assignedBeraterId?: string
): Promise<Client> {
  const { data, error } = await supabase
    .from('clients')
    .insert({
      name: input.name,
      industry: input.industry,
      assigned_berater_id: assignedBeraterId ?? null,
    })
    .select('*')
    .single();

  if (error) throw new Error(`Failed to create client: ${error.message}`);

  // If primary contact provided, create contact entry
  if (input.primaryContact && data) {
    const { error: contactError } = await supabase
      .from('contacts')
      .insert({
        client_id: data.id,
        name: input.primaryContact.name,
        role: input.primaryContact.role,
        email: input.primaryContact.email,
        is_primary: true,
      });

    if (contactError) {
      console.error('Failed to create primary contact:', contactError);
      // Don't fail the client creation for this
    }
  }

  return data as Client;
}

export async function listClients(): Promise<ClientWithBerater[]> {
  // Query clients with berater + primary contact joins
  const { data, error } = await supabase
    .from('clients')
    .select(`
      *,
      berater:berater!clients_assigned_berater_id_fkey(name),
      contacts!contacts_client_id_fkey(name, role, email, is_primary)
    `)
    .order('updated_at', { ascending: false });

  if (error) throw new Error(`Failed to list clients: ${error.message}`);

  // Map to include berater_name and primary contact info
  return (data ?? []).map((client) => {
    const primaryContact = client.contacts?.find((c: { is_primary: boolean }) => c.is_primary);
    return {
      ...client,
      berater_name: client.berater?.name ?? undefined,
      contact_name: primaryContact?.name ?? undefined,
      contact_role: primaryContact?.role ?? undefined,
      contact_email: primaryContact?.email ?? undefined,
      berater: undefined,
      contacts: undefined,
    };
  }) as ClientWithBerater[];
}

export async function getClient(id: string): Promise<Client> {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('id', id)
    .single();

  if (error) throw new Error(`Failed to load client: ${error.message}`);
  return data as Client;
}

function determinePipelineStatus(results: PipelineResults | null): PipelineStatus {
  if (!results) return 'new';
  if (results.ranking) return 'complete';
  if (results.evaluated_use_cases?.length) return 'evaluated';
  if (results.use_cases?.length) return 'generated';
  if (results.extraction) return 'extracted';
  return 'new';
}

function determineNextStep(status: PipelineStatus): string {
  switch (status) {
    case 'new': return 'Transkript hochladen';
    case 'extracted': return 'Use Cases generieren';
    case 'generated': return 'Use Cases bewerten';
    case 'evaluated': return 'Ranking erstellen';
    case 'complete': return 'Analyse abgeschlossen';
  }
}

export async function listClientsWithStatus(): Promise<ClientWithStatus[]> {
  // Load clients
  const { data: clients, error: clientsError } = await supabase
    .from('clients')
    .select('*')
    .order('updated_at', { ascending: false });

  if (clientsError) throw new Error(`Failed to list clients: ${clientsError.message}`);
  if (!clients?.length) return [];

  // Load all pipeline results in one query
  const clientIds = clients.map((c) => c.id);
  const { data: results, error: resultsError } = await supabase
    .from('pipeline_results')
    .select('*')
    .in('client_id', clientIds);

  if (resultsError) throw new Error(`Failed to load pipeline results: ${resultsError.message}`);

  // Build map of client_id -> results
  const resultsMap = new Map<string, PipelineResults>();
  for (const r of results ?? []) {
    resultsMap.set(r.client_id, r as PipelineResults);
  }

  // Enrich clients with status
  return clients.map((client) => {
    const pipelineResults = resultsMap.get(client.id) ?? null;
    const pipelineStatus = determinePipelineStatus(pipelineResults);
    const ranking = pipelineResults?.ranking as { rankedUseCases?: { isTopFive: boolean }[] } | null;

    return {
      ...client,
      pipelineStatus,
      pipelineSummary: {
        painPointsCount: pipelineResults?.extraction?.painPoints?.length ?? 0,
        useCasesCount: pipelineResults?.use_cases?.length ?? 0,
        topFiveReady: ranking?.rankedUseCases?.some((r) => r.isTopFive) ?? false,
      },
      nextStep: determineNextStep(pipelineStatus),
    } as ClientWithStatus;
  });
}
