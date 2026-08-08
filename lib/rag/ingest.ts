import { runFullScrape } from '@/lib/scraper/momshome';
import { normalizeScrapedData } from '@/lib/scraper/normalize';
import { chunkDocument, embedDocuments } from '@/lib/rag/embed';
import { storeDocuments, storeProduct, storeCollection, logSyncStart, logSyncComplete } from '@/lib/db/operations';
import type { Document } from '@/lib/db/schema';

export interface IngestionResult {
  documents: number;
  products: number;
  collections: number;
  errors: string[];
}

export async function runFullIngestion(): Promise<IngestionResult> {
  const syncId = await logSyncStart('full');
  const errors: string[] = [];
  let documents = 0;
  let products = 0;
  let collections = 0;
  
  try {
    console.log('[Ingestion] Scraping momshome.in...');
    const { products: scrapedProducts, collections: scrapedCollections, pages, articles } = await runFullScrape();
    
    console.log(`[Ingestion] Got ${scrapedProducts.length} products, ${scrapedCollections.length} collections, ${pages.length} pages, ${articles.length} articles`);
    
    const { documents: rawDocuments, products: productRecords, collections: collectionRecords } = normalizeScrapedData(
      scrapedProducts,
      scrapedCollections,
      pages,
      articles
    );
    
    console.log('[Ingestion] Chunking documents...');
    const chunkedDocuments: Document[] = [];
    for (const doc of rawDocuments) {
      const chunks = chunkDocument(doc);
      chunkedDocuments.push(...chunks);
    }
    
    console.log(`[Ingestion] Generated ${chunkedDocuments.length} chunks, generating embeddings...`);
    const embeddedDocuments = await embedDocuments(chunkedDocuments);
    
    console.log('[Ingestion] Storing documents...');
    await storeDocuments(embeddedDocuments);
    documents = embeddedDocuments.length;
    
    console.log('[Ingestion] Storing products...');
    for (const product of productRecords) {
      await storeProduct(product);
    }
    products = productRecords.length;
    
    console.log('[Ingestion] Storing collections...');
    for (const collection of collectionRecords) {
      await storeCollection(collection);
    }
    collections = collectionRecords.length;
    
    await logSyncComplete(syncId, 'completed', { processed: documents + products + collections, created: documents, updated: 0, deleted: 0 });
    
    console.log('[Ingestion] Complete!');
    return { documents, products, collections, errors };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    errors.push(message);
    await logSyncComplete(syncId, 'failed', { processed: 0, created: 0, updated: 0, deleted: 0 }, message);
    throw error;
  }
}

export async function runIncrementalProductSync(): Promise<IngestionResult> {
  const syncId = await logSyncStart('products');
  const errors: string[] = [];
  let documents = 0;
  let products = 0;
  const collections = 0;
  
  try {
    console.log('[Ingestion] Scraping products only...');
    const { products: scrapedProducts } = await runFullScrape();
    
    const { documents: rawDocuments, products: productRecords } = normalizeScrapedData(
      scrapedProducts,
      [],
      [],
      []
    );
    
    const chunkedDocuments: Document[] = [];
    for (const doc of rawDocuments) {
      const chunks = chunkDocument(doc);
      chunkedDocuments.push(...chunks);
    }
    
    const embeddedDocuments = await embedDocuments(chunkedDocuments);
    await storeDocuments(embeddedDocuments);
    documents = embeddedDocuments.length;
    
    for (const product of productRecords) {
      await storeProduct(product);
    }
    products = productRecords.length;
    
    await logSyncComplete(syncId, 'completed', { processed: documents + products, created: documents, updated: 0, deleted: 0 });
    
    return { documents, products, collections, errors };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    errors.push(message);
    await logSyncComplete(syncId, 'failed', { processed: 0, created: 0, updated: 0, deleted: 0 }, message);
    throw error;
  }
}