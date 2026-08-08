import { config as loadEnv } from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  loadEnv({ path: envPath });
} else {
  loadEnv();
}

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseKey) {
  console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
  process.exit(1);
}

import { SCHEMA } from '@/lib/db/schema';

export async function setupDatabase() {
  console.log('==========================================================');
  console.log('  Supabase schema setup');
  console.log('==========================================================');
  console.log('');
  console.log('Step 1: Open your Supabase Dashboard');
  console.log(`        Project: ${supabaseUrl.replace('https://', '').replace('.supabase.co', '')}`);
  console.log('        Go to: SQL Editor > New query');
  console.log('');
  console.log('Step 2: Paste the entire SQL below and click "Run":');
  console.log('');
  console.log('----------------------------------------------------------');
  console.log(SCHEMA);
  console.log('----------------------------------------------------------');
  console.log('');
  console.log('Step 3: Done! The tables (mia_documents, mia_products,');
  console.log('        mia_collections, mia_sync_log) and the');
  console.log('        search_documents() RPC function are now created.');
  console.log('');
  console.log('Then run: npm run sync:full');
}

if (require.main === module) {
  setupDatabase();
}