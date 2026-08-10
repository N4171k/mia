import { OpenAI } from 'openai';

const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

export const GROQ_DEFAULT_MODEL = 'llama-3.3-70b-versatile';

let groqClient: OpenAI | null = null;

export function getGroq(): OpenAI {
  if (!groqClient) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error('GROQ_API_KEY environment variable is not set');
    }
    groqClient = new OpenAI({ apiKey, baseURL: GROQ_BASE_URL });
  }
  return groqClient;
}
