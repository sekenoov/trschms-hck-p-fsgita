import { AppError } from "../http/app-error.js";

export type Store = "kaspi" | "wildberries" | "ozon";

export interface ProductPreview {
  url: string;
  store: Store;
  found: boolean;
  title: string | null;
  imageUrl: string | null;
  price: number | null;
}

interface Extracted {
  title?: string;
  image?: string;
  price?: number;
  currency?: string;
}

type Json = Record<string, unknown>;

const STORES: readonly (readonly [RegExp, Store])[] = [
  [/(^|\.)kaspi\.kz$/, "kaspi"],
  [/(^|\.)(wildberries\.(ru|kz|by|am|kg|uz)|wb\.ru)$/, "wildberries"],
  [/(^|\.)ozon\.(kz|ru)$/, "ozon"],
];

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export class ProductReader {
  private static readonly TIMEOUT_MS = 6000;
  private static readonly MAX_BYTES = 2_000_000;
  private static readonly MAX_REDIRECTS = 3;
  private static readonly USER_AGENT =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

  constructor(private readonly http: typeof fetch = fetch) {}

  static storeOf(url: URL): Store | null {
    if (url.protocol !== "https:" || url.port !== "") return null;
    return STORES.find(([pattern]) => pattern.test(url.hostname.toLowerCase()))?.[1] ?? null;
  }

  async read(raw: string): Promise<ProductPreview> {
    const url = ProductReader.parse(raw);
    const store = ProductReader.storeOf(url);
    if (!store) throw AppError.badRequest("STORE_UNSUPPORTED");
    const html = await this.download(url).catch(() => null);
    const data = html ? ProductReader.extract(html) : {};
    const title = data.title ? ProductReader.cleanTitle(data.title) : null;
    const price = data.price && (!data.currency || data.currency.toUpperCase() === "KZT") ? Math.round(data.price) : null;
    const imageUrl = data.image && /^https:\/\//.test(data.image) ? data.image.slice(0, 1000) : null;
    return { url: url.toString(), store, found: Boolean(title), title, imageUrl, price };
  }

  private static parse(raw: string): URL {
    try {
      return new URL(raw.trim());
    } catch {
      throw AppError.badRequest("STORE_UNSUPPORTED");
    }
  }

  private async download(start: URL): Promise<string | null> {
    let current = start;
    for (let hop = 0; hop <= ProductReader.MAX_REDIRECTS; hop++) {
      const response = await this.http(current, {
        redirect: "manual",
        headers: { "user-agent": ProductReader.USER_AGENT, accept: "text/html", "accept-language": "ru-RU,ru;q=0.9" },
        signal: AbortSignal.timeout(ProductReader.TIMEOUT_MS),
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        const next = location ? new URL(location, current) : null;
        if (!next || !ProductReader.storeOf(next)) return null;
        current = next;
        continue;
      }
      if (!response.ok || !(response.headers.get("content-type") ?? "").includes("text/html")) return null;
      return ProductReader.limited(response);
    }
    return null;
  }

  private static async limited(response: Response): Promise<string | null> {
    const reader = response.body?.getReader();
    if (!reader) return null;
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < ProductReader.MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.byteLength;
    }
    await reader.cancel().catch(() => undefined);
    return new TextDecoder().decode(Buffer.concat(chunks));
  }

  static extract(html: string): Extracted {
    const product = ProductReader.jsonLdProduct(html);
    const meta = ProductReader.metaTags(html);
    const offer = ProductReader.offer(product?.offers);
    return {
      title: ProductReader.text(product?.name) ?? meta.get("og:title"),
      image: ProductReader.image(product?.image) ?? meta.get("og:image"),
      price: ProductReader.number(offer?.price ?? offer?.lowPrice) ?? ProductReader.number(meta.get("product:price:amount")),
      currency: ProductReader.text(offer?.priceCurrency) ?? meta.get("product:price:currency"),
    };
  }

  private static jsonLdProduct(html: string): Json | null {
    const blocks = html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi);
    for (const [, body] of blocks) {
      const nodes = ProductReader.flatten(ProductReader.json(body ?? ""));
      const product = nodes.find((node) => node["@type"] === "Product" || (Array.isArray(node["@type"]) && node["@type"].includes("Product")));
      if (product) return product;
    }
    return null;
  }

  private static json(body: string): unknown {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }

  private static flatten(value: unknown): Json[] {
    if (Array.isArray(value)) return value.flatMap((item) => ProductReader.flatten(item));
    if (!value || typeof value !== "object") return [];
    const node = value as Json;
    return [node, ...ProductReader.flatten(node["@graph"])];
  }

  private static offer(value: unknown): Json | null {
    const offers = Array.isArray(value) ? value : value ? [value] : [];
    const list = offers.filter((item): item is Json => Boolean(item) && typeof item === "object");
    return list.find((item) => ProductReader.number(item.price) !== undefined) ?? list[0] ?? null;
  }

  private static metaTags(html: string): Map<string, string> {
    const tags = new Map<string, string>();
    for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
      const key = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
      const content = /content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i.exec(tag);
      const value = content?.[1] ?? content?.[2];
      if (key && value && !tags.has(key)) tags.set(key, ProductReader.decode(value));
    }
    return tags;
  }

  private static image(value: unknown): string | undefined {
    if (Array.isArray(value)) return ProductReader.image(value[0]);
    if (value && typeof value === "object") return ProductReader.text((value as Json).url);
    return ProductReader.text(value);
  }

  private static text(value: unknown): string | undefined {
    return typeof value === "string" && value.trim() ? ProductReader.decode(value.trim()) : undefined;
  }

  private static number(value: unknown): number | undefined {
    const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(/[\s ]/g, "").replace(",", ".")) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
  }

  private static decode(text: string): string {
    const once = (value: string) =>
      value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
        if (code[0] === "#") {
          const point = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
          return Number.isFinite(point) ? String.fromCodePoint(point) : whole;
        }
        return ENTITIES[code.toLowerCase()] ?? whole;
      });
    return once(once(text));
  }

  private static cleanTitle(title: string): string {
    return title
      .replace(/^купить\s+/i, "")
      .replace(/\s+в\s+[^–|-]+\s+[–|-]\s+.*$/i, "")
      .replace(/\s+[–|-]\s+(купить|магазин|kaspi|wildberries|ozon).*$/i, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 200);
  }
}
