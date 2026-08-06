import { getCategory } from "@/lib/categories";
import { corsPreflight, withCors } from "@/lib/cors";

export const runtime = "nodejs";

const counters: Record<"up" | "down", number> = { up: 0, down: 0 };

export async function OPTIONS() {
  return corsPreflight();
}

export async function POST(req: Request) {
  let body: { rating?: string; category?: string };
  try {
    body = (await req.json()) as { rating?: string; category?: string };
  } catch {
    return withCors(
      Response.json({ error: "Invalid JSON body." }, { status: 400 })
    );
  }

  if (body.rating !== "up" && body.rating !== "down") {
    return withCors(
      Response.json({ error: "Rating must be 'up' or 'down'." }, { status: 400 })
    );
  }

  counters[body.rating] += 1;

  const category = getCategory(body.category);
  console.log(
    `[mia] feedback rating=${body.rating} category=${category.id} up=${counters.up} down=${counters.down}`
  );

  return withCors(Response.json({ ok: true }));
}

export async function GET() {
  return withCors(Response.json(counters));
}
