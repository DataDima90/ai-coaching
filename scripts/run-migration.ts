// Script to run Supabase migration for clients table
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { resolve } from 'path';

// Load environment variables
config({ path: resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing Supabase credentials in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function runMigration() {
  console.log('Creating clients table...\n');

  // Check if table already exists
  const { data: existingTable, error: checkError } = await supabase
    .from('clients')
    .select('id')
    .limit(1);

  if (!checkError || checkError.code !== 'PGRST116') {
    console.log('✓ Table already exists or is accessible');
    return;
  }

  console.log('Table does not exist. Please run the following SQL in Supabase SQL Editor:');
  console.log('(Dashboard → SQL Editor → New query → Paste and run)\n');
  console.log('─'.repeat(80));
  console.log(`
-- Create clients table for v2.0 AI Consultant Workspace
CREATE TABLE IF NOT EXISTS clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  industry text NOT NULL,
  current_milestone text NOT NULL DEFAULT 'onboarding'
    CHECK (current_milestone IN ('onboarding', 'ws1', 'ws2', 'ws3', 'umsetzung')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS clients_is_active_idx ON clients(is_active);
CREATE INDEX IF NOT EXISTS clients_updated_at_idx ON clients(updated_at DESC);

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_clients_updated_at
  BEFORE UPDATE ON clients
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
  `);
  console.log('─'.repeat(80));
  console.log('\nAfter running the SQL, press Enter to verify...');

  // Wait for user input
  await new Promise<void>((resolve) => {
    process.stdin.once('data', () => resolve());
  });

  // Verify table was created
  const { error: verifyError } = await supabase
    .from('clients')
    .select('id')
    .limit(1);

  if (verifyError) {
    console.error('✗ Table verification failed:', verifyError.message);
    process.exit(1);
  }

  console.log('✓ Table verified successfully!');
}

runMigration().catch((error) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
