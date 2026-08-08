export const SCHEMA = `
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Documents table for RAG
CREATE TABLE IF NOT EXISTS mia_documents (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  source VARCHAR(50) NOT NULL, -- 'product' | 'collection' | 'page' | 'article' | 'faq'
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  url TEXT,
  metadata JSONB DEFAULT '{}',
  embedding VECTOR(1536),
  shopify_id VARCHAR(100),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for vector similarity search
CREATE INDEX IF NOT EXISTS mia_documents_embedding_idx 
ON mia_documents USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- Index for filtering by source
CREATE INDEX IF NOT EXISTS mia_documents_source_idx ON mia_documents(source);
CREATE INDEX IF NOT EXISTS mia_documents_shopify_id_idx ON mia_documents(shopify_id);

-- RPC function for vector similarity search
CREATE OR REPLACE FUNCTION search_documents(
  query_embedding VECTOR(1536),
  match_threshold FLOAT DEFAULT 0.7,
  match_count INT DEFAULT 10
)
RETURNS TABLE (
  id TEXT,
  source VARCHAR(50),
  title TEXT,
  content TEXT,
  url TEXT,
  metadata JSONB,
  embedding VECTOR(1536),
  shopify_id VARCHAR(100),
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  similarity FLOAT
)
LANGUAGE SQL STABLE
AS $$
  SELECT 
    id, source, title, content, url, metadata, embedding, shopify_id, created_at, updated_at,
    1 - (embedding <=> query_embedding) as similarity
  FROM mia_documents
  WHERE 1 - (embedding <=> query_embedding) >= match_threshold
  ORDER BY similarity DESC
  LIMIT match_count;
$$;

-- Products table for live search
CREATE TABLE IF NOT EXISTS mia_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shopify_id VARCHAR(100) UNIQUE NOT NULL,
  title TEXT NOT NULL,
  handle TEXT NOT NULL,
  description TEXT,
  vendor VARCHAR(200),
  product_type VARCHAR(200),
  tags TEXT[],
  price_min INTEGER, -- in cents
  price_max INTEGER,
  available BOOLEAN DEFAULT true,
  images JSONB DEFAULT '[]',
  variants JSONB DEFAULT '[]',
  metafields JSONB DEFAULT '{}',
  url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS mia_products_available_idx ON mia_products(available);
CREATE INDEX IF NOT EXISTS mia_products_price_idx ON mia_products(price_min, price_max);
CREATE INDEX IF NOT EXISTS mia_products_tags_idx ON mia_products USING GIN(tags);
CREATE INDEX IF NOT EXISTS mia_products_handle_idx ON mia_products(handle);

-- Collections table
CREATE TABLE IF NOT EXISTS mia_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shopify_id VARCHAR(100) UNIQUE NOT NULL,
  title TEXT NOT NULL,
  handle TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  product_count INTEGER DEFAULT 0,
  url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sync log table
CREATE TABLE IF NOT EXISTS mia_sync_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_type VARCHAR(50) NOT NULL, -- 'full' | 'incremental' | 'products' | 'pages'
  status VARCHAR(20) NOT NULL, -- 'started' | 'completed' | 'failed'
  items_processed INTEGER DEFAULT 0,
  items_created INTEGER DEFAULT 0,
  items_updated INTEGER DEFAULT 0,
  items_deleted INTEGER DEFAULT 0,
  error_message TEXT,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
`;

export type DocumentSource = 'product' | 'collection' | 'page' | 'article' | 'faq';

export interface Document {
  id: string;
  source: DocumentSource;
  title: string;
  content: string;
  url?: string;
  metadata: Record<string, unknown>;
  embedding?: number[];
  shopifyId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Product {
  id: string;
  shopifyId: string;
  title: string;
  handle: string;
  description: string | null;
  vendor: string | null;
  productType: string | null;
  tags: string[];
  priceMin: number | null;
  priceMax: number | null;
  available: boolean;
  images: Array<{ url: string; altText?: string }>;
  variants: Array<{
    id: string;
    title: string;
    price: number;
    available: boolean;
    selectedOptions: Array<{ name: string; value: string }>;
  }>;
  metafields: Record<string, unknown>;
  url: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Collection {
  id: string;
  shopifyId: string;
  title: string;
  handle: string;
  description: string | null;
  imageUrl: string | null;
  productCount: number;
  url: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SyncLog {
  id: string;
  syncType: 'full' | 'incremental' | 'products' | 'pages';
  status: 'started' | 'completed' | 'failed';
  itemsProcessed: number;
  itemsCreated: number;
  itemsUpdated: number;
  itemsDeleted: number;
  errorMessage: string | null;
  startedAt: Date;
  completedAt: Date | null;
}