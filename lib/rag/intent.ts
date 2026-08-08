import { OpenAI } from 'openai';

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

export type IntentType = 'product_search' | 'knowledge' | 'policy' | 'current_product' | 'general';

export interface IntentResult {
  intent: IntentType;
  confidence: number;
  entities: {
    productHandle?: string;
    productTitle?: string;
    maxPrice?: number;
    minPrice?: number;
    tags?: string[];
    ageGroup?: string;
    category?: string;
  };
  searchQuery: string;
}

const INTENT_SYSTEM_PROMPT = `You are an intent classifier for a Shopify store chatbot. Classify the user's message into one of these intents:

1. **product_search** - User wants to find/browse products (e.g., "show me baby clothes under 1000", "what do you have for newborns", "find blue shirts")
2. **knowledge** - User wants information from store content (e.g., "what is your return policy", "shipping times", "what material is this made of")
3. **policy** - Specific policy questions (returns, shipping, refunds, privacy, terms)
4. **current_product** - User is asking about the product they're currently viewing (e.g., "is this available in medium", "does this come in blue")
5. **general** - General parenting advice, not store-specific

Extract relevant entities:
- productHandle: if mentioned specifically
- productTitle: if mentioned
- maxPrice/minPrice: in INR (cents)
- tags: relevant product tags
- ageGroup: newborn, infant, toddler, etc.
- category: sleep, nutrition, clothing, etc.

Return ONLY valid JSON.`;

export async function detectIntent(message: string, currentPageUrl?: string): Promise<IntentResult> {
  const currentProductHandle = extractProductHandle(currentPageUrl);
  
  const prompt = `${INTENT_SYSTEM_PROMPT}

Current page URL: ${currentPageUrl || 'unknown'}
${currentProductHandle ? `Current product handle: ${currentProductHandle}` : ''}

User message: "${message}"

Return JSON with: intent, confidence (0-1), entities, searchQuery (optimized for search)`;

  try {
    const openai = getOpenAI();
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0,
      max_tokens: 300,
      response_format: { type: 'json_object' },
    });
    
    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error('Empty response');
    
    const result = JSON.parse(content);
    return {
      intent: result.intent || 'general',
      confidence: result.confidence ?? 0.5,
      entities: result.entities || {},
      searchQuery: result.searchQuery || message,
    };
  } catch (error) {
    console.warn('[Intent] Detection failed, defaulting to general:', error);
    return {
      intent: 'general',
      confidence: 0.3,
      entities: {},
      searchQuery: message,
    };
  }
}

function extractProductHandle(url?: string): string | undefined {
  if (!url) return undefined;
  const match = url.match(/\/products\/([^/?#]+)/);
  return match ? match[1] : undefined;
}

export function buildProductSearchFilters(entities: IntentResult['entities']): {
  query?: string;
  minPrice?: number;
  maxPrice?: number;
  tags?: string[];
  available?: boolean;
} {
  const filters: {
    query?: string;
    minPrice?: number;
    maxPrice?: number;
    tags?: string[];
    available?: boolean;
  } = { available: true };
  
  if (entities.maxPrice) filters.maxPrice = entities.maxPrice;
  if (entities.minPrice) filters.minPrice = entities.minPrice;
  if (entities.tags && entities.tags.length > 0) filters.tags = entities.tags;
  
  const queryParts: string[] = [];
  if (entities.productTitle) queryParts.push(entities.productTitle);
  if (entities.ageGroup) queryParts.push(entities.ageGroup);
  if (entities.category) queryParts.push(entities.category);
  
  if (queryParts.length > 0) {
    filters.query = queryParts.join(' ');
  }
  
  return filters;
}