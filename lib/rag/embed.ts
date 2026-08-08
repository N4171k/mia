import { OpenAI } from 'openai';
import type { Document } from '@/lib/db/schema';

let openaiClient: OpenAI | null = null;

function getOpenAI(): OpenAI {
  if (!openaiClient) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY environment variable is not set');
    }
    openaiClient = new OpenAI({ apiKey });
  }
  return openaiClient;
}

export const CHUNK_SIZE = 1000;
export const CHUNK_OVERLAP = 200;

export function chunkDocument(doc: Document, options: { chunkSize?: number; chunkOverlap?: number } = {}): Document[] {
  const { chunkSize = CHUNK_SIZE, chunkOverlap = CHUNK_OVERLAP } = options;
  const chunks: Document[] = [];
  
  const content = doc.content;
  if (content.length <= chunkSize) {
    return [doc];
  }
  
  let start = 0;
  let chunkIndex = 0;
  
  while (start < content.length) {
    let end = start + chunkSize;
    
    if (end < content.length) {
      const lastPeriod = content.lastIndexOf('.', end);
      const lastNewline = content.lastIndexOf('\n', end);
      const breakPoint = Math.max(lastPeriod, lastNewline);
      
      if (breakPoint > start + chunkSize * 0.5) {
        end = breakPoint + 1;
      }
    }
    
    const chunkContent = content.slice(start, end).trim();
    
    if (chunkContent.length > 50) {
      chunks.push({
        ...doc,
        id: `${doc.id}-chunk-${chunkIndex}`,
        content: chunkContent,
        metadata: {
          ...doc.metadata,
          chunkIndex,
          totalChunks: 0,
          parentId: doc.id,
        },
      });
      chunkIndex++;
    }
    
    start = end - chunkOverlap;
    if (start >= content.length) break;
  }
  
  for (const chunk of chunks) {
    chunk.metadata.totalChunks = chunks.length;
  }
  
  return chunks;
}

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const openai = getOpenAI();
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: texts,
    dimensions: 1536,
  });
  
  return response.data.map(d => d.embedding);
}

export async function embedDocument(doc: Document): Promise<Document> {
  const embeddings = await generateEmbeddings([doc.content]);
  return { ...doc, embedding: embeddings[0] };
}

export async function embedDocuments(docs: Document[]): Promise<Document[]> {
  const batchSize = 100;
  const results: Document[] = [];
  
  for (let i = 0; i < docs.length; i += batchSize) {
    const batch = docs.slice(i, i + batchSize);
    const texts = batch.map(d => d.content);
    const embeddings = await generateEmbeddings(texts);
    
    for (let j = 0; j < batch.length; j++) {
      results.push({ ...batch[j], embedding: embeddings[j] });
    }
  }
  
  return results;
}