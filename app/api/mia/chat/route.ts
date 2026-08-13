import { corsPreflight, withCors } from "@/lib/cors";
import { detectMedicalQuery } from "@/lib/medical";
import { moderateInput, MODERATION_REFUSAL } from "@/lib/moderation";
import { generateResponse } from "@/lib/rag/pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_MESSAGES = 12;

type SimpleMessage = { role: "user" | "assistant"; content: string };

interface ChatRequest {
  message?: string;
  history?: SimpleMessage[];
  store?: {
    url?: string;
    pageUrl?: string;
    pageTitle?: string;
  };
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

  const message = (body.message ?? "").trim().slice(0, 2000);

  if (!message) {
    return withCors(
      Response.json({ error: "Message is required." }, { status: 400 })
    );
  }

  const medical = await detectMedicalQuery(message);
  if (medical.flagged) {
    return withCors(
      Response.json(
        {
          refusal: medical.refusal,
          flagged: true,
          refusalType: "medical",
          medical: { type: medical.type },
        },
        { status: 200 }
      )
    );
  }

  const moderation = await moderateInput(message);
  if (moderation.flagged) {
    return withCors(
      Response.json(
        { refusal: MODERATION_REFUSAL, flagged: true, refusalType: "moderation" },
        { status: 200 }
      )
    );
  }

  const history: SimpleMessage[] = Array.isArray(body.history)
    ? body.history
        .filter(
          (m): m is SimpleMessage =>
            !!m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
        )
        .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }))
        .slice(-MAX_MESSAGES)
    : [];

  const currentPageUrl = body.store?.pageUrl;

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

  try {
    const stream = await generateResponse(message, history, currentPageUrl);

    return withCors(
      new Response(stream, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "X-Content-Type-Options": "nosniff",
        },
      })
    );
  } catch (error) {
    console.error("[mia] Chat error:", error);
    return withCors(
      Response.json(
        { error: "Something went wrong. Please try again." },
        { status: 500 }
      )
    );
  }
}