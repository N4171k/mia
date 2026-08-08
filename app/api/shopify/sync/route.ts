import { corsPreflight, withCors } from "@/lib/cors";
import { runFullIngestion, runIncrementalProductSync } from "@/lib/rag/ingest";
import { getRecentSyncLogs } from "@/lib/db/operations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return corsPreflight();
}

export async function POST(req: Request) {
  let body: { type?: 'full' | 'products' | 'incremental' };
  try {
    body = (await req.json()) as { type?: 'full' | 'products' | 'incremental' };
  } catch {
    return withCors(
      Response.json({ error: "Invalid JSON body." }, { status: 400 })
    );
  }

  const syncType = body.type || 'full';

  try {
    let result;
    if (syncType === 'products' || syncType === 'incremental') {
      result = await runIncrementalProductSync();
    } else {
      result = await runFullIngestion();
    }

    return withCors(Response.json({
      success: true,
      syncType,
      ...result,
    }));
  } catch (error) {
    console.error("[mia] Sync error:", error);
    return withCors(
      Response.json(
        { error: error instanceof Error ? error.message : "Sync failed" },
        { status: 500 }
      )
    );
  }
}

export async function GET() {
  const logs = await getRecentSyncLogs(20);
  return withCors(Response.json({ logs }));
}