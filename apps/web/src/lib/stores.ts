export type Store = "kaspi" | "wildberries" | "ozon";

const HOSTS: Record<Store, RegExp> = {
  kaspi: /(^|\.)kaspi\.kz$/,
  wildberries: /(^|\.)(wildberries\.(ru|kz)|wb\.ru)$/,
  ozon: /(^|\.)ozon\.(ru|kz)$/,
};

export const STORE_NAMES: Record<Store, string> = { kaspi: "Kaspi", wildberries: "Wildberries", ozon: "Ozon" };

export function parseUrl(value: string): URL | null {
  const text = value.trim();
  if (!/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(text)) return null;
  try {
    return new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
}

export function storeOf(url: string | null): Store | null {
  const parsed = url ? parseUrl(url) : null;
  if (!parsed) return null;
  const host = parsed.hostname.replace(/^www\./, "");
  return (Object.keys(HOSTS) as Store[]).find((store) => HOSTS[store].test(host)) ?? null;
}

export function hostOf(url: string | null): string | null {
  return url ? (parseUrl(url)?.hostname.replace(/^www\./, "") ?? null) : null;
}
