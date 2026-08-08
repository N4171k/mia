import { config as loadEnv } from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  loadEnv({ path: envPath });
} else {
  loadEnv();
}

const STORE_URL = process.env.STORE_URL || 'https://www.momshome.in';

async function main() {
  const args = process.argv.slice(2);
  const type = args[0] || 'full';
  
  console.log(`[Sync] Starting ${type} sync for ${STORE_URL}...`);
  
  const { runFullIngestion, runIncrementalProductSync } = await import('../lib/rag/ingest.js');
  
  try {
    let result;
    if (type === 'products' || type === 'incremental') {
      result = await runIncrementalProductSync();
    } else {
      result = await runFullIngestion();
    }
    
    console.log('[Sync] Completed:', JSON.stringify(result, null, 2));
    process.exit(0);
  } catch (error) {
    console.error('[Sync] Failed:', error);
    process.exit(1);
  }
}

main();