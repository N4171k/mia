import { getCategory, isTrustedSearchCategory } from "@/lib/categories";
import { corsPreflight, withCors } from "@/lib/cors";
import { moderateInput, moderateOutput, MODERATION_REFUSAL } from "@/lib/moderation";
import { buildSystemPrompt } from "@/lib/prompts";
import { scopedWebSearch } from "@/lib/web-search";
import type { ChatMessage } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_MESSAGES = 12;

interface ChatRequest {
  category?: string;
  message?: string;
  history?: Array<{ role: string; content: string }>;
}

function isLowConfidenceQuery(message: string): boolean {
  const words = message.trim().split(/\s+/);
  return words.length < 4;
}

export async function OPTIONS() {
  return corsPreflight();
}

export async function POST(req: Request) {
  let body: ChatRequest;
  try {
    body = (await req.json()) as ChatRequest;
  } catch {
    return withCors(
      Response.json({ error: "Invalid JSON body." }, { status: 400 })
    );
  }

  const category = getCategory(body.category);
  const message = (body.message ?? "").trim().slice(0, 2000);

  if (!message) {
    return withCors(
      Response.json({ error: "Message is required." }, { status: 400 })
    );
  }

  const moderation = await moderateInput(message);
  if (moderation.flagged) {
    return withCors(
      Response.json(
        { refusal: MODERATION_REFUSAL, flagged: true },
        { status: 200 }
      )
    );
  }

  const history: ChatMessage[] = Array.isArray(body.history)
    ? body.history
        .filter(
          (m): m is { role: "user" | "assistant"; content: string } =>
            !!m && (m.role === "user" || m.role === "assistant")
        )
        .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }))
        .slice(-MAX_MESSAGES)
    : [];

  const useSearch = isTrustedSearchCategory(category.id) || isLowConfidenceQuery(message);
  const searchResults = useSearch ? await scopedWebSearch(message) : null;

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return withCors(
      Response.json(
        {
          refusal:
            "M.I.A.'s brain isn't connected yet — the OPENAI_API_KEY environment variable is missing. Add it and try again.",
        },
        { status: 503 }
      )
    );
  }

  const { OpenAI } = await import("openai");
  const client = new OpenAI({ apiKey });

  const stream = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL ?? "gpt-4o",
    stream: true,
    temperature: 0.7,
    max_tokens: 700,
    messages: [
      { role: "system", content: buildSystemPrompt(category, searchResults) },
      ...history,
      { role: "user", content: message },
    ],
  });

  const encoder = new TextEncoder();

  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      try {
        for await (const chunk of stream) {
          const delta = chunk.choices[0]?.delta?.content ?? "";
          if (delta) {
            full += delta;
            controller.enqueue(encoder.encode(delta));
          }
        }
        controller.close();
      } catch (err) {
        controller.error(err);
        return;
      }

      const output = moderateOutput(full);
      if (output.flagged) {
        console.warn("[mia] output flagged by basic moderation (anonymized, not stored)");
      }
    },
  });

  return withCors(
    new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Content-Type-Options": "nosniff",
      },
    })
  );
}
