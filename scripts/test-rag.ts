import { config as loadEnv } from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) loadEnv({ path: envPath });
else loadEnv();

import { detectIntent, buildProductSearchFilters } from '@/lib/rag/intent';
import { searchProducts } from '@/lib/db/operations';
import { retrieveDocuments } from '@/lib/rag/retrieve';

async function main() {
  const queries = [
    'Do you sell cotton onesies for newborn babies?',
    'What is your shipping policy?',
    'show me bottle warmers',
  ];

  for (const q of queries) {
    console.log('\n=== QUERY:', q, '===');
    const intent = await detectIntent(q);
    console.log('intent:', intent.intent, 'conf:', intent.confidence, 'entities:', JSON.stringify(intent.entities));
    console.log('searchQuery:', intent.searchQuery);

    if (intent.intent === 'product_search') {
      const filters = buildProductSearchFilters(intent.entities);
      console.log('filters:', JSON.stringify(filters));
      const products = await searchProducts({ ...filters, limit: 10 });
      console.log('searchProducts:', products.length);
      for (const p of products.slice(0, 3)) console.log('  -', p.title);
    }

    if (['knowledge', 'policy', 'general'].includes(intent.intent)) {
      const res = await retrieveDocuments({ query: intent.searchQuery, limit: 8, useRerank: true });
      console.log('retrieveDocuments:', res.documents.length);
      for (const d of res.documents.slice(0, 3)) console.log(`  - [${d.source}] ${d.title} (${(d.similarity * 100).toFixed(1)}%)`);
      if (res.documents.length === 0) {
        const res2 = await retrieveDocuments({ query: intent.searchQuery, limit: 8, useRerank: false, minSimilarity: 0.3 });
        console.log('low-threshold docs:', res2.documents.length);
        for (const d of res2.documents.slice(0, 5)) console.log(`  - [${d.source}] ${d.title} (${(d.similarity * 100).toFixed(1)}%)`);
      }
    }
  }
}

main().catch(e => { console.error(e); process.exit(1); });
