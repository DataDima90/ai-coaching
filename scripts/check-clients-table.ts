// Quick check if clients table exists
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { resolve } from 'path';

config({ path: resolve(process.cwd(), '.env.local') });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

async function checkTable() {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .limit(0);

  if (error) {
    if (error.code === 'PGRST116' || error.message.includes('not found')) {
      console.log('✗ Table does not exist');
      console.log('Error:', error.message);
      return false;
    }
    console.log('✗ Error checking table:', error.message);
    return false;
  }

  console.log('✓ Table exists and is accessible');
  return true;
}

checkTable().then(exists => process.exit(exists ? 0 : 1));
