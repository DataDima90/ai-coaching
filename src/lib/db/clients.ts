import { supabase } from './supabase';
import { Client, CreateClientInput } from '@/types/client';

export async function createClient(input: CreateClientInput): Promise<Client> {
  const { data, error } = await supabase
    .from('clients')
    .insert({ name: input.name, industry: input.industry })
    .select('*')
    .single();

  if (error) throw new Error(`Failed to create client: ${error.message}`);
  return data as Client;
}

export async function listClients(): Promise<Client[]> {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) throw new Error(`Failed to list clients: ${error.message}`);
  return (data ?? []) as Client[];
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
