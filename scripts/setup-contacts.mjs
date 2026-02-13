import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFileSync } from 'fs';

// Load .env.local
const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '..', '.env.local') });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function main() {
  // 1. Run migration to create contacts table
  console.log('Creating contacts table...');
  const migrationSql = readFileSync(
    join(__dirname, '..', 'supabase', 'migrations', '20260212210500_create_contacts_table.sql'),
    'utf-8'
  );

  const { error: migrationError } = await supabase.rpc('exec_sql', { sql: migrationSql });

  // If RPC doesn't exist, try direct query (works with service role key)
  if (migrationError) {
    console.log('RPC not available, trying direct SQL...');
    // We'll create the table via raw SQL through the REST API
    // This requires the table to be created via Supabase Dashboard or CLI
    console.log('Please run this migration via Supabase Dashboard SQL Editor:');
    console.log(migrationSql);
    console.log('\nContinuing to add contact (assuming table exists)...');
  }

  // 2. Find Trivest client
  const { data: clients, error: listError } = await supabase
    .from('clients')
    .select('*')
    .eq('name', 'Trivest');

  if (listError || !clients?.length) {
    console.error('Could not find Trivest client:', listError);
    return;
  }

  const trivest = clients[0];
  console.log(`Found Trivest client: ${trivest.id}`);

  // 3. Add Juan Pulido as contact
  console.log('Adding Juan Pulido as contact...');
  const { data: contact, error: contactError } = await supabase
    .from('contacts')
    .insert({
      client_id: trivest.id,
      name: 'Juan Pulido',
      is_primary: true,
    })
    .select()
    .single();

  if (contactError) {
    if (contactError.code === '42P01') {
      console.error('\nTable "contacts" does not exist yet.');
      console.log('Please create it via Supabase Dashboard SQL Editor with the migration above.');
    } else {
      console.error('Error adding contact:', contactError);
    }
    return;
  }

  console.log('Contact added successfully:', contact);

  // 4. Update Trivest industry (optional)
  console.log('\nUpdating Trivest industry...');
  const { error: updateError } = await supabase
    .from('clients')
    .update({ industry: 'Consulting' })
    .eq('id', trivest.id);

  if (updateError) {
    console.error('Error updating industry:', updateError);
  } else {
    console.log('Industry updated to "Consulting"');
  }
}

main();
