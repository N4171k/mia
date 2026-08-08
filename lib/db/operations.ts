import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';
import type { Document, Product, Collection, SyncLog, DocumentSource } from './schema';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function toUuid(id: string): string {
  if (UUID_RE.test(id)) return id;
  const hash = createHash('md5').update(id).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;
}

let supabaseInstance: SupabaseClient | null = null;

function getSupabase(): SupabaseClient {
  if (!supabaseInstance) {
    const supabaseUrl = process.env.SUPABASE_URL!;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    
    if (!supabaseUrl || !supabaseKey) {
      throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
    }
    
    supabaseInstance = createClient(supabaseUrl, supabaseKey);
  }
  return supabaseInstance;
}

export async function getDbClient() {
  return getSupabase();
}

export async function storeDocument(doc: Omit<Document, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) {
  const embedding = doc.embedding ? `[${doc.embedding.join(',')}]` : null;
  
  const { data, error } = await getSupabase()
    .from('mia_documents')
    .upsert({
      id: doc.id ? toUuid(doc.id) : undefined,
      source: doc.source,
      title: doc.title,
      content: doc.content,
      url: doc.url,
      metadata: doc.metadata,
      embedding: embedding,
      shopify_id: doc.shopifyId,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' })
    .select('id')
    .single();
  
  if (error) throw error;
  return data?.id;
}

export async function storeDocuments(docs: Array<Omit<Document, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }>) {
  const BATCH_SIZE = 100;
  
  for (let i = 0; i < docs.length; i += BATCH_SIZE) {
    const batch = docs.slice(i, i + BATCH_SIZE);
    const rows = batch.map(doc => ({
      id: doc.id ? toUuid(doc.id) : undefined,
      source: doc.source,
      title: doc.title,
      content: doc.content,
      url: doc.url,
      metadata: doc.metadata,
      embedding: doc.embedding ? `[${doc.embedding.join(',')}]` : null,
      shopify_id: doc.shopifyId,
      updated_at: new Date().toISOString(),
    }));
    
    await withRetry(async () => {
      const { error } = await getSupabase()
        .from('mia_documents')
        .upsert(rows, { onConflict: 'id' });
      if (error) throw error;
    });
  }
}

const MAX_RETRIES = 3;

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < MAX_RETRIES - 1) {
        const delay = 500 * (attempt + 1);
        console.warn(`[DB] Retrying after error (${attempt + 1}/${MAX_RETRIES}) in ${delay}ms: ${(error as Error)?.message}`);
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }
  throw lastError;
}

export async function searchDocuments(
  queryEmbedding: number[],
  options: {
    limit?: number;
    source?: DocumentSource;
    minSimilarity?: number;
  } = {}
): Promise<Array<Document & { similarity: number }>> {
  const { limit = 10, source, minSimilarity = 0.7 } = options;
  const embedding = `[${queryEmbedding.join(',')}]`;
  
  const { data, error } = await getSupabase()
    .rpc('search_documents', {
      query_embedding: embedding,
      match_threshold: minSimilarity,
      match_count: limit,
    });
  
  if (error) throw error;
  
  let results = (data || []) as Array<Document & { similarity: number }>;
  
  if (source) {
    results = results.filter(r => r.source === source);
  }
  
  return results;
}

export async function getDocumentByShopifyId(shopifyId: string, source: DocumentSource): Promise<Document | null> {
  const { data, error } = await getSupabase()
    .from('mia_documents')
    .select('*')
    .eq('shopify_id', shopifyId)
    .eq('source', source)
    .single();
  
  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }
  
  return data as Document;
}

export async function deleteDocumentsByShopifyId(shopifyId: string, source: DocumentSource) {
  const { error } = await getSupabase()
    .from('mia_documents')
    .delete()
    .eq('shopify_id', shopifyId)
    .eq('source', source);
  
  if (error) throw error;
}

export async function storeProduct(product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) {
  const { error } = await getSupabase()
    .from('mia_products')
    .upsert({
      shopify_id: product.shopifyId,
      title: product.title,
      handle: product.handle,
      description: product.description,
      vendor: product.vendor,
      product_type: product.productType,
      tags: product.tags,
      price_min: product.priceMin,
      price_max: product.priceMax,
      available: product.available,
      images: product.images,
      variants: product.variants,
      metafields: product.metafields,
      url: product.url,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'shopify_id' });
  
  if (error) throw error;
}

export async function searchProducts(options: {
  query?: string;
  minPrice?: number;
  maxPrice?: number;
  tags?: string[];
  available?: boolean;
  limit?: number;
  offset?: number;
}): Promise<Product[]> {
  const { query, minPrice, maxPrice, tags, available = true, limit = 10, offset = 0 } = options;

  const stages: Array<{
    minPrice?: number;
    maxPrice?: number;
    tags?: string[];
    query?: string;
    available?: boolean;
    titleOnly?: boolean;
  }> = [
    { minPrice, maxPrice, tags, query, available, titleOnly: true },
    { minPrice, maxPrice, tags, query, available },
    { minPrice, maxPrice, query, available, titleOnly: true },
    { minPrice, maxPrice, query, available },
    { minPrice, maxPrice, tags, available },
    { minPrice, maxPrice, available },
  ];

  for (const stage of stages) {
    const results = await runProductSearch(stage, limit, offset);
    if (results.length > 0) return results;
  }
  return [];
}

async function runProductSearch(
  options: { minPrice?: number; maxPrice?: number; tags?: string[]; query?: string; available?: boolean; titleOnly?: boolean },
  limit: number,
  offset: number
): Promise<Product[]> {
  const { minPrice, maxPrice, tags, query, available = true, titleOnly = false } = options;

  let queryBuilder = getSupabase()
    .from('mia_products')
    .select('*')
    .eq('available', available);

  if (minPrice !== undefined) {
    queryBuilder = queryBuilder.gte('price_max', minPrice);
  }
  if (maxPrice !== undefined) {
    queryBuilder = queryBuilder.lte('price_min', maxPrice);
  }
  if (tags && tags.length > 0) {
    queryBuilder = queryBuilder.overlaps('tags', tags);
  }
  if (query) {
    const tokens = query.split(/\s+/).filter((t) => t.length > 2);
    if (tokens.length > 0) {
      const orTerms = tokens.flatMap((t) => {
        const fields = titleOnly ? ['title'] : ['title', 'description', 'vendor'];
        return fields.map((f) => `${f}.ilike.%${t}%`);
      });
      queryBuilder = queryBuilder.or(orTerms.join(','));
    }
  }

  const { data, error } = await queryBuilder
    .order('price_min', { ascending: true })
    .range(offset, offset + limit - 1);

  if (error) throw error;

  return (data || []).map(row => ({
    id: row.shopify_id,
    shopifyId: row.shopify_id,
    title: row.title,
    handle: row.handle,
    description: row.description,
    vendor: row.vendor,
    productType: row.product_type,
    tags: row.tags || [],
    priceMin: row.price_min,
    priceMax: row.price_max,
    available: row.available,
    images: row.images || [],
    variants: row.variants || [],
    metafields: row.metafields || {},
    url: row.url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function getProductByHandle(handle: string): Promise<Product | null> {
  const { data, error } = await getSupabase()
    .from('mia_products')
    .select('*')
    .eq('handle', handle)
    .single();
  
  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }
  
  return {
    id: data.shopify_id,
    shopifyId: data.shopify_id,
    title: data.title,
    handle: data.handle,
    description: data.description,
    vendor: data.vendor,
    productType: data.product_type,
    tags: data.tags || [],
    priceMin: data.price_min,
    priceMax: data.price_max,
    available: data.available,
    images: data.images || [],
    variants: data.variants || [],
    metafields: data.metafields || {},
    url: data.url,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function storeCollection(collection: Omit<Collection, 'id' | 'createdAt' | 'updatedAt'>) {
  const { error } = await getSupabase()
    .from('mia_collections')
    .upsert({
      shopify_id: collection.shopifyId,
      title: collection.title,
      handle: collection.handle,
      description: collection.description,
      image_url: collection.imageUrl,
      product_count: collection.productCount,
      url: collection.url,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'shopify_id' });
  
  if (error) throw error;
}

export async function logSyncStart(syncType: SyncLog['syncType']): Promise<string> {
  const { data, error } = await getSupabase()
    .from('mia_sync_log')
    .insert({
      sync_type: syncType,
      status: 'started',
      items_processed: 0,
      items_created: 0,
      items_updated: 0,
      items_deleted: 0,
    })
    .select('id')
    .single();
  
  if (error) throw error;
  return data.id;
}

export async function logSyncComplete(
  syncId: string,
  status: 'completed' | 'failed',
  stats: { processed: number; created: number; updated: number; deleted: number },
  errorMessage?: string
) {
  const { error } = await getSupabase()
    .from('mia_sync_log')
    .update({
      status,
      items_processed: stats.processed,
      items_created: stats.created,
      items_updated: stats.updated,
      items_deleted: stats.deleted,
      error_message: errorMessage || null,
      completed_at: new Date().toISOString(),
    })
    .eq('id', syncId);
  
  if (error) throw error;
}

export async function getRecentSyncLogs(limit = 10): Promise<SyncLog[]> {
  const { data, error } = await getSupabase()
    .from('mia_sync_log')
    .select('*')
    .order('started_at', { ascending: false })
    .limit(limit);
  
  if (error) throw error;
  return (data || []) as SyncLog[];
}

export type { Product };