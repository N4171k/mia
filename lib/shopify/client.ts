export interface ShopifyConfig {
  storeDomain: string;
  accessToken: string;
  apiVersion?: string;
}

export interface ShopifyProduct {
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

export interface ShopifyCollection {
  id: string;
  title: string;
  handle: string;
  description: string;
  image: { url: string } | null;
  productsCount: number;
  url: string;
}

export interface ShopifyPage {
  id: string;
  title: string;
  handle: string;
  body: string;
  url: string;
}

export interface ShopifyArticle {
  id: string;
  title: string;
  handle: string;
  body: string;
  blog: { title: string; handle: string };
  url: string;
}

function graphqlClient(config: ShopifyConfig) {
  const endpoint = `https://${config.storeDomain}/api/${config.apiVersion || '2024-01'}/graphql.json`;
  const headers = {
    'Content-Type': 'application/json',
    'X-Shopify-Access-Token': config.accessToken,
  };
  
  return async function query<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({ query, variables }),
    });
    
    const result = await response.json();
    
    if (result.errors) {
      throw new Error(`Shopify GraphQL error: ${JSON.stringify(result.errors)}`);
    }
    
    return result.data as T;
  };
}

export function createShopifyClient(config: ShopifyConfig) {
  const client = graphqlClient(config);
  
  return {
    async getProducts(first = 250, cursor?: string): Promise<{ products: ShopifyProduct[]; hasNextPage: boolean; endCursor: string | null }> {
      const query = `
        query GetProducts($first: Int!, $after: String) {
          products(first: $first, after: $after) {
            edges {
              node {
                id
                title
                handle
                description
                vendor
                productType
                tags
                variants(first: 50) {
                  edges {
                    node {
                      id
                      title
                      price
                      compareAtPrice
                      availableForSale
                      selectedOptions { name value }
                      sku
                    }
                  }
                }
                images(first: 10) {
                  edges {
                    node {
                      url
                      altText
                    }
                  }
                }
                metafields(first: 20, namespace: "custom") {
                  edges {
                    node {
                      namespace
                      key
                      value
                      type
                    }
                  }
                }
                onlineStoreUrl
              }
            }
            pageInfo {
              hasNextPage
              endCursor
            }
          }
        }
      `;
      
      const data = await client<{ products: { edges: Array<{ node: ShopifyProduct }>; pageInfo: { hasNextPage: boolean; endCursor: string } } }>(query, { first, after: cursor });
      
      return {
        products: data.products.edges.map(e => e.node),
        hasNextPage: data.products.pageInfo.hasNextPage,
        endCursor: data.products.pageInfo.endCursor,
      };
    },
    
    async getAllProducts(): Promise<ShopifyProduct[]> {
      const allProducts: ShopifyProduct[] = [];
      let hasNextPage = true;
      let cursor: string | null = null;
      
      while (hasNextPage) {
        const { products, hasNextPage: next, endCursor } = await this.getProducts(250, cursor || undefined);
        allProducts.push(...products);
        hasNextPage = next;
        cursor = endCursor;
      }
      
      return allProducts;
    },
    
    async getCollections(first = 100): Promise<ShopifyCollection[]> {
      const query = `
        query GetCollections($first: Int!) {
          collections(first: $first) {
            edges {
              node {
                id
                title
                handle
                description
                image { url }
                productsCount { count }
                onlineStoreUrl
              }
            }
          }
        }
      `;
      
      const data = await client<{ collections: { edges: Array<{ node: ShopifyCollection }> } }>(query, { first });
      return data.collections.edges.map(e => e.node);
    },
    
    async getPages(first = 100): Promise<ShopifyPage[]> {
      const query = `
        query GetPages($first: Int!) {
          pages(first: $first) {
            edges {
              node {
                id
                title
                handle
                body
                onlineStoreUrl
              }
            }
          }
        }
      `;
      
      const data = await client<{ pages: { edges: Array<{ node: ShopifyPage }> } }>(query, { first });
      return data.pages.edges.map(e => e.node);
    },
    
    async getArticles(first = 100): Promise<ShopifyArticle[]> {
      const query = `
        query GetArticles($first: Int!) {
          blogs(first: 10) {
            edges {
              node {
                articles(first: $first) {
                  edges {
                    node {
                      id
                      title
                      handle
                      body
                      blog { title handle }
                      onlineStoreUrl
                    }
                  }
                }
              }
            }
          }
        }
      `;
      
      const data = await client<{ blogs: { edges: Array<{ node: { articles: { edges: Array<{ node: ShopifyArticle }> } } }> } }>(query, { first });
      
      const articles: ShopifyArticle[] = [];
      for (const blogEdge of data.blogs.edges) {
        for (const articleEdge of blogEdge.node.articles.edges) {
          articles.push(articleEdge.node);
        }
      }
      return articles;
    },
    
    async getProductByHandle(handle: string): Promise<ShopifyProduct | null> {
      const query = `
        query GetProductByHandle($handle: String!) {
          productByHandle(handle: $handle) {
            id
            title
            handle
            description
            vendor
            productType
            tags
            variants(first: 50) {
              edges {
                node {
                  id
                  title
                  price
                  compareAtPrice
                  availableForSale
                  selectedOptions { name value }
                  sku
                }
              }
            }
            images(first: 10) {
              edges {
                node {
                  url
                  altText
                }
              }
            }
            metafields(first: 20, namespace: "custom") {
              edges {
                node {
                  namespace
                  key
                  value
                  type
                }
              }
            }
            onlineStoreUrl
          }
        }
      `;
      
      const data = await client<{ productByHandle: ShopifyProduct | null }>(query, { handle });
      return data.productByHandle;
    },
  };
}

export function getShopifyConfigFromEnv(): ShopifyConfig {
  const storeDomain = process.env.SHOPIFY_STORE_DOMAIN;
  const accessToken = process.env.SHOPIFY_ACCESS_TOKEN;
  
  if (!storeDomain || !accessToken) {
    throw new Error('SHOPIFY_STORE_DOMAIN and SHOPIFY_ACCESS_TOKEN must be set');
  }
  
  return {
    storeDomain,
    accessToken,
    apiVersion: process.env.SHOPIFY_API_VERSION || '2024-01',
  };
}