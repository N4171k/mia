/*
 * momshome.in scraper — uses the store's public Shopify JSON endpoints
 * (/products.json, /collections.json, /pages.json) served on the site
 * itself. Structured data, paginated, no browser needed.
 */

const BASE_URL = 'https://www.momshome.in';
const PAGE_SIZE = 250;

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'application/json',
};

export interface ScrapedProduct {
  id: string;
  title: string;
  handle: string;
  description: string;
  vendor: string;
  productType: string;
  tags: string[];
  variants: Array<{
    id: string;
    title: string;
    price: string;
    compareAtPrice: string | null;
    available: boolean;
    selectedOptions: Array<{ name: string; value: string }>;
    sku: string;
  }>;
  images: Array<{ url: string; altText: string }>;
  metafields: Array<{ namespace: string; key: string; value: string; type: string }>;
  url: string;
}

export interface ScrapedCollection {
  id: string;
  title: string;
  handle: string;
  description: string;
  image: { url: string } | null;
  productsCount: number;
  url: string;
}

export interface ScrapedPage {
  id: string;
  title: string;
  handle: string;
  body: string;
  url: string;
}

export interface ScrapedArticle {
  id: string;
  title: string;
  handle: string;
  body: string;
  blog: { title: string; handle: string };
  url: string;
}

interface RawProductJson {
  id: number;
  title: string;
  handle: string;
  body_html: string;
  vendor: string;
  product_type: string;
  tags: string[];
  variants: Array<{
    id: number;
    title: string;
    sku: string;
    price: string;
    compare_at_price: string | null;
    available: boolean;
    option1: string | null;
    option2: string | null;
    option3: string | null;
  }>;
  images: Array<{ src: string; alt: string | null }>;
  options: Array<{ name: string }>;
}

async function fetchJSON<T>(path: string): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, { headers: HEADERS });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`);
  return (await response.json()) as T;
}

function toScrapedProduct(raw: RawProductJson): ScrapedProduct {
  return {
    id: String(raw.id),
    title: raw.title,
    handle: raw.handle,
    description: raw.body_html || '',
    vendor: raw.vendor || '',
    productType: raw.product_type || '',
    tags: raw.tags || [],
    variants: (raw.variants || []).map((v, i) => ({
      id: String(v.id),
      title: v.title || `Variant ${i + 1}`,
      price: v.price || '0.00',
      compareAtPrice: v.compare_at_price || null,
      available: v.available,
      selectedOptions: [
        ...(v.option1 ? [{ name: raw.options?.[0]?.name || 'Option', value: v.option1 }] : []),
        ...(v.option2 ? [{ name: raw.options?.[1]?.name || 'Option 2', value: v.option2 }] : []),
        ...(v.option3 ? [{ name: raw.options?.[2]?.name || 'Option 3', value: v.option3 }] : []),
      ],
      sku: v.sku || '',
    })),
    images: (raw.images || []).map(img => ({ url: img.src, altText: img.alt || '' })),
    metafields: [],
    url: `${BASE_URL}/products/${raw.handle}`,
  };
}

export async function scrapeAllProducts(): Promise<ScrapedProduct[]> {
  const products: ScrapedProduct[] = [];
  let page = 1;

  while (true) {
    console.log(`[Scraper] Fetching products page ${page}...`);
    const data = await fetchJSON<{ products: RawProductJson[] }>(
      `/products.json?limit=${PAGE_SIZE}&page=${page}`
    );

    if (!data.products || data.products.length === 0) break;

    for (const raw of data.products) {
      products.push(toScrapedProduct(raw));
    }

    if (data.products.length < PAGE_SIZE) break;
    page++;
  }

  console.log(`[Scraper] Got ${products.length} products`);
  return products;
}

export async function scrapeProduct(url: string): Promise<ScrapedProduct | null> {
  const match = url.match(/\/products\/([^/?#]+)/);
  if (!match) return null;

  try {
    const data = await fetchJSON<{ product: RawProductJson }>(
      `/products/${match[1]}.json`
    );
    return toScrapedProduct(data.product);
  } catch {
    return null;
  }
}

export async function scrapeCollections(): Promise<ScrapedCollection[]> {
  const collections: ScrapedCollection[] = [];
  let page = 1;

  while (true) {
    console.log(`[Scraper] Fetching collections page ${page}...`);
    const data = await fetchJSON<{
      collections: Array<{
        id: number;
        title: string;
        handle: string;
        body_html: string;
        image: { src: string } | null;
        products_count: number;
      }>;
    }>(`/collections.json?limit=${PAGE_SIZE}&page=${page}`);

    if (!data.collections || data.collections.length === 0) break;

    for (const c of data.collections) {
      collections.push({
        id: String(c.id),
        title: c.title,
        handle: c.handle,
        description: c.body_html || '',
        image: c.image ? { url: c.image.src } : null,
        productsCount: c.products_count || 0,
        url: `${BASE_URL}/collections/${c.handle}`,
      });
    }

    if (data.collections.length < PAGE_SIZE) break;
    page++;
  }

  console.log(`[Scraper] Got ${collections.length} collections`);
  return collections;
}

export async function scrapePages(): Promise<ScrapedPage[]> {
  const data = await fetchJSON<{
    pages: Array<{ id: number; title: string; handle: string; body_html: string }>;
  }>(`/pages.json?limit=${PAGE_SIZE}`);

  const pages = (data.pages || []).map(p => ({
    id: String(p.id),
    title: p.title,
    handle: p.handle,
    body: p.body_html || '',
    url: `${BASE_URL}/pages/${p.handle}`,
  }));

  console.log(`[Scraper] Got ${pages.length} pages`);
  return pages;
}

export async function scrapeArticles(): Promise<ScrapedArticle[]> {
  console.log('[Scraper] No blogs on this store — 0 articles');
  return [];
}

export async function runFullScrape() {
  console.log('[Scraper] Starting full scrape of momshome.in...');

  const [products, collections, pages, articles] = await Promise.all([
    scrapeAllProducts(),
    scrapeCollections(),
    scrapePages(),
    scrapeArticles(),
  ]);

  console.log(
    `[Scraper] Scraped ${products.length} products, ${collections.length} collections, ${pages.length} pages, ${articles.length} articles`
  );

  return { products, collections, pages, articles };
}