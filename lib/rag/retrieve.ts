import { OpenAI } from 'openai';
import { searchDocuments } from '@/lib/db/operations';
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

export interface RetrievalOptions {
  query: string;
  queryEmbedding?: number[];
  limit?: number;
  source?: Document['source'];
  minSimilarity?: number;
  useRerank?: boolean;
}

export interface RetrievalResult {
  documents: Array<Document & { similarity: number; rerankScore?: number }>;
  queryEmbedding: number[];
}

export async function retrieveDocuments(options: RetrievalOptions): Promise<RetrievalResult> {
  const { query, queryEmbedding, limit = 10, source, minSimilarity = 0.4, useRerank = true } = options;
  
  let embedding = queryEmbedding;
  if (!embedding) {
    const embeddings = await generateEmbeddings([query]);
    embedding = embeddings[0];
  }
  
  let documents = await searchDocuments(embedding, { limit: limit * 2, source, minSimilarity });
  
  if (useRerank && documents.length > 1) {
    documents = await rerankDocuments(query, documents);
  }
  
  return {
    documents: documents.slice(0, limit),
    queryEmbedding: embedding,
  };
}

async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const openai = getOpenAI();
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: texts,
    dimensions: 1536,
  });
  return response.data.map(d => d.embedding);
}

async function rerankDocuments(
  query: string,
  documents: Array<Document & { similarity: number }>
): Promise<Array<Document & { similarity: number; rerankScore: number }>> {
  if (documents.length <= 1) {
    return documents.map(d => ({ ...d, rerankScore: d.similarity }));
  }
  
  const prompt = `You are a relevance ranker. Given a user query and a list of document excerpts, score each document from 0-100 on how relevant it is to answering the query.

Query: "${query}"

Documents:
${documents.map((d, i) => `${i + 1}. ${d.title}\n${d.content.slice(0, 500)}`).join('\n\n')}

Return ONLY a JSON array of scores in the same order, e.g., [85, 72, 90, 45]`;

  try {
    const openai = getOpenAI();
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0,
      max_tokens: 200,
    });
    
    const content = response.choices[0]?.message?.content?.trim();
    if (!content) throw new Error('Empty response');
    
    const json = content
      .replace(/^```(?:json)?/i, '')
      .replace(/```$/i, '')
      .trim();
    
    const scores = JSON.parse(json);
    
    return documents.map((doc, i) => ({
      ...doc,
      rerankScore: scores[i] ?? doc.similarity * 100,
    })).sort((a, b) => (b.rerankScore ?? 0) - (a.rerankScore ?? 0));
  } catch (error) {
    console.warn('[RAG] Reranking failed, falling back to similarity scores:', error);
    return documents.map(d => ({ ...d, rerankScore: d.similarity * 100 }));
  }
}

export function formatContext(documents: Array<Document & { similarity: number }>): string {
  if (documents.length === 0) return '';
  
  return documents
    .map((doc, i) => [
      `[${i + 1}] ${doc.title}`,
      `Source: ${doc.source}`,
      doc.url ? `URL: ${doc.url}` : '',
      `Relevance: ${(doc.similarity * 100).toFixed(0)}%`,
      `Content: ${doc.content.slice(0, 800)}`,
    ].filter(Boolean).join('\n'))
    .join('\n\n---\n\n');
}