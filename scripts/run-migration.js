const https = require('https');
const fs = require('fs');

const sql = fs.readFileSync('supabase/migrations/20260212063808_create_messages_table.sql', 'utf8');
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd2Z214dGhnc21maWp6cW55c2p2Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MDYyNjk3NywiZXhwIjoyMDg2MjAyOTc3fQ.w9mhxSEnIltGfGjzNV_BKlsdue45A0-GP2-dpr5FuLY';

// Split SQL into individual statements
const statements = sql
  .split(';')
  .map(s => s.trim())
  .filter(s => s && !s.startsWith('--'));

console.log(`Executing ${statements.length} SQL statements...`);

// Execute each statement via PostgREST
async function executeStatement(statement) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({ query: statement });
    
    const options = {
      hostname: 'gvgmxthgsmfijzqnysjv.supabase.co',
      port: 443,
      path: '/rest/v1/rpc/exec',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': serviceKey,
        'Authorization': `Bearer ${serviceKey}`,
        'Content-Length': data.length
      }
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode === 200 || res.statusCode === 201) {
          resolve(body);
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${body}`));
        }
      });
    });

    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

(async () => {
  for (const stmt of statements) {
    try {
      console.log(`Executing: ${stmt.substring(0, 50)}...`);
      await executeStatement(stmt);
      console.log('✓ Success');
    } catch (e) {
      // If it's a "function not found" error, we need to apply manually
      if (e.message.includes('PGRST')) {
        console.log('\n⚠️  Cannot execute SQL via REST API.');
        console.log('Please apply manually via Supabase Dashboard SQL Editor:');
        console.log('https://supabase.com/dashboard/project/gvgmxthgsmfijzqnysjv/sql\n');
        console.log('SQL to execute:');
        console.log(sql);
        process.exit(1);
      }
      throw e;
    }
  }
  console.log('✓ All migrations applied');
})();
