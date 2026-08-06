import type { SearchResult } from "./types";

export const DEFAULT_TRUSTED_DOMAINS = [
  "who.int",
  "cdc.gov",
  "mayoclinic.org",
  "aap.org",
  "healthychildren.org",
  "nhs.uk",
];

function parseTrustedDomains(): string[] {
  const raw = process.env.TRUSTED_SEARCH_DOMAINS;
  if (!raw) return DEFAULT_TRUSTED_DOMAINS;
  const domains = raw
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  return domains.length > 0 ? domains : DEFAULT_TRUSTED_DOMAINS;
}

function isTrustedUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return parseTrustedDomains().some(
      (d) => host === d || host.endsWith(`.${d}`)
    );
  } catch {
    return false;
  }
}

export async function scopedWebSearch(query: string): Promise<SearchResult[] | null> {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        query: `parenting child ${query}`,
        search_depth: "basic",
        max_results: 5,
        include_domains: parseTrustedDomains(),
        include_answer: false,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return null;

    const data = (await res.json()) as {
      results?: Array<{ title?: string; url?: string; content?: string }>;
    };

    const results = (data.results ?? [])
      .filter((r) => r.url && isTrustedUrl(r.url))
      .map((r) => ({
        title: r.title ?? "",
        url: r.url ?? "",
        content: r.content ?? "",
      }));

    return results.length > 0 ? results : null;
  } catch {
    return null;
  }
}
