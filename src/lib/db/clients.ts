import { supabase } from './supabase';
import { Client, ClientWithBerater, CreateClientInput, MilestoneStep } from '@/types/client';

// Fields that can be updated on a client
export interface UpdateClientInput {
  name?: string;
  industry?: string | null;
  current_milestone?: MilestoneStep;
  is_active?: boolean;
}

export async function createClient(
  input: CreateClientInput,
  assignedBeraterId?: string
): Promise<ClientWithBerater> {
  const { data, error } = await supabase
    .from('clients')
    .insert({
      name: input.name,
      industry: input.industry || null,
      assigned_berater_id: assignedBeraterId ?? null,
    })
    .select(`
      *,
      berater:berater!clients_assigned_berater_id_fkey(name)
    `)
    .single();

  if (error) throw new Error(`Failed to create client: ${error.message}`);

  let contactName: string | undefined;
  let contactRole: string | undefined;
  let contactEmail: string | undefined;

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
        contact_type: 'ansprechpartner',
      });

    if (contactError) {
      console.error('Failed to create primary contact:', contactError);
    } else {
      contactName = input.primaryContact.name;
      contactRole = input.primaryContact.role;
      contactEmail = input.primaryContact.email;
    }
  }

  return {
    ...data,
    berater_name: data.berater?.name ?? undefined,
    contact_name: contactName,
    contact_role: contactRole,
    contact_email: contactEmail,
    berater: undefined,
  } as ClientWithBerater;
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

export async function updateClient(
  id: string,
  updates: UpdateClientInput
): Promise<Client> {
  // Only include fields that are actually provided
  const updatePayload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (updates.name !== undefined) updatePayload.name = updates.name;
  if (updates.industry !== undefined) updatePayload.industry = updates.industry;
  if (updates.current_milestone !== undefined) updatePayload.current_milestone = updates.current_milestone;
  if (updates.is_active !== undefined) updatePayload.is_active = updates.is_active;

  const { data, error } = await supabase
    .from('clients')
    .update(updatePayload)
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw new Error(`Failed to update client: ${error.message}`);
  return data as Client;
}

export async function archiveClient(id: string): Promise<Client> {
  return updateClient(id, { is_active: false });
}

// =============================================================================
// Contact Management
// =============================================================================

export type ContactType = 'ansprechpartner' | 'teilnehmer';

export interface ContactRecord {
  id: string;
  client_id: string;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  is_primary: boolean;
  contact_type: ContactType;
  created_at: string;
}

export async function addContact(
  clientId: string,
  contact: { name: string; role?: string; email?: string; phone?: string; isPrimary?: boolean; contactType?: ContactType }
): Promise<ContactRecord> {
  // If setting as primary, unset any existing primary contact first
  if (contact.isPrimary) {
    await supabase
      .from('contacts')
      .update({ is_primary: false })
      .eq('client_id', clientId)
      .eq('is_primary', true);
  }

  const contactType = contact.contactType ?? (contact.isPrimary ? 'ansprechpartner' : 'teilnehmer');

  const { data, error } = await supabase
    .from('contacts')
    .insert({
      client_id: clientId,
      name: contact.name,
      role: contact.role ?? null,
      email: contact.email ?? null,
      phone: contact.phone ?? null,
      is_primary: contact.isPrimary ?? false,
      contact_type: contactType,
    })
    .select('*')
    .single();

  if (error) throw new Error(`Failed to add contact: ${error.message}`);
  return data as ContactRecord;
}

export async function updateContact(
  contactId: string,
  updates: { name?: string; role?: string; email?: string; phone?: string; isPrimary?: boolean; contactType?: ContactType }
): Promise<ContactRecord> {
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (updates.name !== undefined) payload.name = updates.name;
  if (updates.role !== undefined) payload.role = updates.role;
  if (updates.email !== undefined) payload.email = updates.email;
  if (updates.phone !== undefined) payload.phone = updates.phone;
  if (updates.isPrimary !== undefined) payload.is_primary = updates.isPrimary;
  if (updates.contactType !== undefined) payload.contact_type = updates.contactType;

  const { data, error } = await supabase
    .from('contacts')
    .update(payload)
    .eq('id', contactId)
    .select('*')
    .single();

  if (error) throw new Error(`Failed to update contact: ${error.message}`);
  return data as ContactRecord;
}

export async function listContacts(clientId: string): Promise<ContactRecord[]> {
  const { data, error } = await supabase
    .from('contacts')
    .select('*')
    .eq('client_id', clientId)
    .order('contact_type', { ascending: true }) // ansprechpartner before teilnehmer
    .order('is_primary', { ascending: false })
    .order('name');

  if (error) throw new Error(`Failed to list contacts: ${error.message}`);
  return (data ?? []) as ContactRecord[];
}

export async function deleteContact(contactId: string): Promise<void> {
  const { error } = await supabase
    .from('contacts')
    .delete()
    .eq('id', contactId);

  if (error) throw new Error(`Failed to delete contact: ${error.message}`);
}

