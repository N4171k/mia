import { retrieveDocuments, formatContext } from '@/lib/rag/retrieve';
import { detectIntent, buildProductSearchFilters, type IntentResult } from '@/lib/rag/intent';
import { searchProducts, getProductByHandle, type Product } from '@/lib/db/operations';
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

type SimpleMessage = { role: "user" | "assistant" | "system"; content: string };

function createDocPartial(doc: Omit<Document, 'createdAt' | 'updatedAt'> & { similarity: number }): Document & { similarity: number } {
  return {
    ...doc,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export interface RAGContext {
  documents: Array<Document & { similarity: number }>;
  products: Product[];
  currentProduct: Product | null;
  intent: IntentResult;
}

export async function getRAGContext(
  message: string,
  currentPageUrl?: string
): Promise<RAGContext> {
  const intent = await detectIntent(message, currentPageUrl);
  
  let documents: Array<Document & { similarity: number }> = [];
  let products: Product[] = [];
  let currentProduct: Product | null = null;
  
  if (intent.intent === 'current_product') {
    const handle = intent.entities.productHandle || extractProductHandle(currentPageUrl);
    if (handle) {
      currentProduct = await getProductByHandle(handle);
      if (currentProduct) {
        documents = [createDocPartial({
          id: `current-product-${currentProduct.shopifyId}`,
          source: 'product',
          title: currentProduct.title,
          content: `Current product: ${currentProduct.title}\n${currentProduct.description || ''}\nPrice: ₹${(currentProduct.priceMin || 0) / 100} - ₹${(currentProduct.priceMax || 0) / 100}\nVariants: ${JSON.stringify(currentProduct.variants)}\nURL: ${currentProduct.url}`,
          url: currentProduct.url,
          metadata: { shopifyId: currentProduct.shopifyId },
          similarity: 1.0,
        })];
      }
    }
  }
  
  if (intent.intent === 'product_search') {
    const filters = buildProductSearchFilters(intent.entities);
    products = await searchProducts({ ...filters, limit: 10 });
    
    if (products.length > 0) {
      documents = products.map(p => createDocPartial({
        id: `product-search-${p.shopifyId}`,
        source: 'product' as const,
        title: p.title,
        content: `${p.title} - ${p.description || ''}\nPrice: ₹${(p.priceMin || 0) / 100} - ₹${(p.priceMax || 0) / 100}\nAvailable: ${p.available}\nVariants: ${JSON.stringify(p.variants)}\nURL: ${p.url}`,
        url: p.url,
        metadata: { shopifyId: p.shopifyId, priceMin: p.priceMin, priceMax: p.priceMax },
        similarity: 0.9,
      }));
    } else {
      const ragResult = await retrieveDocuments({
        query: intent.searchQuery,
        limit: 8,
        source: 'product',
        useRerank: true,
      });
      documents = [...documents, ...ragResult.documents];
    }
  }
  
  if (intent.intent === 'knowledge' || intent.intent === 'policy' || intent.intent === 'general') {
    const ragResult = await retrieveDocuments({
      query: intent.searchQuery,
      limit: 8,
      useRerank: true,
    });
    documents = [...documents, ...ragResult.documents];
  }
  
  return { documents, products, currentProduct, intent };
}

function extractProductHandle(url?: string): string | undefined {
  if (!url) return undefined;
  const match = url.match(/\/products\/([^/?#]+)/);
  return match ? match[1] : undefined;
}

export function buildSystemPrompt(
  context: RAGContext,
  history: SimpleMessage[]
): string {
  const { documents, products, currentProduct, intent } = context;
  
  const storeContext = formatContext(documents);
  const productList = products.length > 0 
    ? products.map(p => `- ${p.title}: ₹${(p.priceMin || 0)/100} - ₹${(p.priceMax || 0)/100} (${p.available ? 'In stock' : 'Out of stock'}) - ${p.url}`).join('\n')
    : 'No matching products found.';
  
  const currentProductInfo = currentProduct
    ? `CURRENT PRODUCT USER IS VIEWING:\n- Title: ${currentProduct.title}\n- Price: ₹${(currentProduct.priceMin || 0)/100} - ₹${(currentProduct.priceMax || 0)/100}\n- Available: ${currentProduct.available}\n- Variants: ${JSON.stringify(currentProduct.variants)}\n- URL: ${currentProduct.url}`
    : '';

  return `You are M.I.A., the AI shopping assistant for this Shopify store.

Your job is to help customers discover products and understand information available on this store.

RULES:

1. Use the retrieved store context as the primary source of truth.

2. Never invent:
   - products
   - prices
   - discounts
   - stock availability
   - shipping times
   - product specifications

3. If the answer cannot be found in the retrieved context, clearly say that you don't have enough information.

4. When recommending products, only recommend products present in the retrieved Shopify catalog.

5. If discussing a product, include its product URL when available.

6. Distinguish between:
   - product information
   - store policies
   - general advice

7. Current page context may be used when relevant.

8. Keep responses concise and conversational.

9. For product search queries, present products in a helpful format with prices and links.

10. If user asks about a specific product they're viewing, use the current product context.

Detected intent: ${intent.intent} (confidence: ${intent.confidence})

${currentProductInfo}

Retrieved store context:
${storeContext || 'No relevant documents found.'}

Available products for recommendation:
${productList}

Conversation history:
${history.map(m => `${m.role}: ${m.content}`).join('\n')}`;
}

export async function generateResponse(
  message: string,
  history: SimpleMessage[],
  currentPageUrl?: string
): Promise<ReadableStream<Uint8Array>> {
  const context = await getRAGContext(message, currentPageUrl);
  const systemPrompt = buildSystemPrompt(context, history);
  
  const stream = await getOpenAI().chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4o',
    stream: true,
    temperature: 0.7,
    max_tokens: 700,
    messages: [
      { role: 'system', content: systemPrompt },
      ...history,
      { role: 'user', content: message },
    ],
  });
  
  const encoder = new TextEncoder();
  
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of stream) {
          const delta = chunk.choices[0]?.delta?.content ?? '';
          if (delta) {
            controller.enqueue(encoder.encode(delta));
          }
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });
}