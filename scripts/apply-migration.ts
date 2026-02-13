// Migration runner for Supabase
// Run with: npx tsx scripts/apply-migration.ts <migration-file>

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const migrationFile = process.argv[2];
if (!migrationFile) {
  console.error('Usage: npx tsx scripts/apply-migration.ts <migration-file>');
  process.exit(1);
}

const sql = readFileSync(migrationFile, 'utf8');

// Create admin client with service role
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Execute raw SQL via Supabase Edge Function or direct PostgreSQL connection
// Note: Supabase REST API doesn't support raw SQL execution
// This requires manual execution via Dashboard SQL Editor or supabase CLI

console.log('Migration SQL:');
console.log(sql);
console.log('\n===================================');
console.log('⚠️  Supabase REST API does not support raw SQL execution.');
console.log('Please apply this migration manually via:');
console.log('1. Go to https://supabase.com/dashboard/project/gvgmxthgsmfijzqnysjv/sql');
console.log('2. Paste the SQL above');
console.log('3. Click "Run"');
console.log('===================================\n');
