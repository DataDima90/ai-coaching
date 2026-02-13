import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// Load .env.local
const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '..', '.env.local') });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function main() {
  // 1. List all clients
  console.log('Current clients:');
  const { data: clients, error: listError } = await supabase
    .from('clients')
    .select('*');

  if (listError) {
    console.error('Error listing clients:', listError);
    return;
  }

  clients.forEach(c => console.log(`  - ${c.id}: ${c.name} (${c.industry})`));

  // 2. Find BMW and rename to Trivest
  const bmw = clients.find(c => c.name.toLowerCase().includes('bmw'));

  if (!bmw) {
    console.log('\nNo client with "BMW" found.');
    return;
  }

  console.log(`\nRenaming "${bmw.name}" to "Trivest"...`);

  const { data: updated, error: updateError } = await supabase
    .from('clients')
    .update({ name: 'Trivest' })
    .eq('id', bmw.id)
    .select()
    .single();

  if (updateError) {
    console.error('Error updating client:', updateError);
    return;
  }

  console.log('Updated successfully:', updated);
}

main();
