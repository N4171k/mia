import type { ShopifyProduct, ShopifyCollection, ShopifyPage, ShopifyArticle } from './client';
import type { Document, Product, Collection } from '@/lib/db/schema';

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatPrice(cents: number | null): string {
  if (cents === null || cents === undefined) return 'Price not available';
  return `₹${(cents / 100).toFixed(2)}`;
}

function productToDocument(product: ShopifyProduct): Document {
  const variants = product.variants.map(v => ({
    title: v.title,
    price: parseInt(v.price) * 100,
    available: v.available,
    options: v.selectedOptions,
  }));
  
  const prices = variants.map(v => v.price).filter(p => p > 0);
  const priceMin = prices.length > 0 ? Math.min(...prices) : null;
  const priceMax = prices.length > 0 ? Math.max(...prices) : null;
  
  const content = [
    `Product: ${product.title}`,
    `Description: ${stripHtml(product.description)}`,
    `Vendor: ${product.vendor}`,
    `Type: ${product.productType}`,
    `Tags: ${product.tags.join(', ')}`,
    `Price: ${formatPrice(priceMin)} - ${formatPrice(priceMax)}`,
    `Variants:`,
    ...variants.map(v => `  - ${v.title}: ${formatPrice(v.price)} ${v.available ? '(Available)' : '(Out of stock)'}`),
    `URL: ${product.url}`,
  ].join('\n');
  
  return {
    id: `product-${product.id.split('/').pop()}`,
    source: 'product',
    title: product.title,
    content,
    url: product.url,
    metadata: {
      shopifyId: product.id,
      productId: product.id,
      vendor: product.vendor,
      productType: product.productType,
      tags: product.tags,
      priceMin,
      priceMax,
      variants: variants.map(v => ({ title: v.title, price: v.price, available: v.available })),
    },
    shopifyId: product.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function productToProductRecord(product: ShopifyProduct): Product {
  const variants = product.variants.map(v => ({
    id: v.id,
    title: v.title,
    price: parseInt(v.price) * 100,
    available: v.available,
    selectedOptions: v.selectedOptions,
  }));
  
  const prices = variants.map(v => v.price).filter(p => p > 0);
  const priceMin = prices.length > 0 ? Math.min(...prices) : null;
  const priceMax = prices.length > 0 ? Math.max(...prices) : null;
  
  const metafields: Record<string, unknown> = {};
  for (const mf of product.metafields) {
    metafields[`${mf.namespace}.${mf.key}`] = mf.value;
  }
  
  return {
    id: product.id.split('/').pop() || product.id,
    shopifyId: product.id,
    title: product.title,
    handle: product.handle,
    description: stripHtml(product.description),
    vendor: product.vendor || null,
    productType: product.productType || null,
    tags: product.tags,
    priceMin,
    priceMax,
    available: variants.some(v => v.available),
    images: product.images.map(img => ({ url: img.url, altText: img.altText })),
    variants,
    metafields,
    url: product.url,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function collectionToDocument(collection: ShopifyCollection): Document {
  const content = [
    `Collection: ${collection.title}`,
    `Description: ${stripHtml(collection.description)}`,
    `Products: ${collection.productsCount}`,
    `URL: ${collection.url}`,
  ].join('\n');
  
  return {
    id: `collection-${collection.id.split('/').pop()}`,
    source: 'collection',
    title: collection.title,
    content,
    url: collection.url,
    metadata: {
      shopifyId: collection.id,
      collectionId: collection.id,
      productCount: collection.productsCount,
    },
    shopifyId: collection.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function collectionToCollectionRecord(collection: ShopifyCollection): Collection {
  return {
    id: collection.id.split('/').pop() || collection.id,
    shopifyId: collection.id,
    title: collection.title,
    handle: collection.handle,
    description: stripHtml(collection.description),
    imageUrl: collection.image?.url || null,
    productCount: collection.productsCount,
    url: collection.url,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function pageToDocument(page: ShopifyPage): Document {
  const content = [
    `Page: ${page.title}`,
    `Content: ${stripHtml(page.body)}`,
    `URL: ${page.url}`,
  ].join('\n');
  
  return {
    id: `page-${page.id.split('/').pop()}`,
    source: 'page',
    title: page.title,
    content,
    url: page.url,
    metadata: {
      shopifyId: page.id,
      handle: page.handle,
    },
    shopifyId: page.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function articleToDocument(article: ShopifyArticle): Document {
  const content = [
    `Article: ${article.title}`,
    `Blog: ${article.blog.title}`,
    `Content: ${stripHtml(article.body)}`,
    `URL: ${article.url}`,
  ].join('\n');
  
  return {
    id: `article-${article.id.split('/').pop()}`,
    source: 'article',
    title: article.title,
    content,
    url: article.url,
    metadata: {
      shopifyId: article.id,
      blogTitle: article.blog.title,
      blogHandle: article.blog.handle,
    },
    shopifyId: article.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export function normalizeShopifyData(
  products: ShopifyProduct[],
  collections: ShopifyCollection[],
  pages: ShopifyPage[],
  articles: ShopifyArticle[]
): { documents: Document[]; products: Product[]; collections: Collection[] } {
  const documents: Document[] = [];
  const productRecords: Product[] = [];
  const collectionRecords: Collection[] = [];
  
  for (const product of products) {
    documents.push(productToDocument(product));
    productRecords.push(productToProductRecord(product));
  }
  
  for (const collection of collections) {
    documents.push(collectionToDocument(collection));
    collectionRecords.push(collectionToCollectionRecord(collection));
  }
  
  for (const page of pages) {
    documents.push(pageToDocument(page));
  }
  
  for (const article of articles) {
    documents.push(articleToDocument(article));
  }
  
  return { documents, products: productRecords, collections: collectionRecords };
}