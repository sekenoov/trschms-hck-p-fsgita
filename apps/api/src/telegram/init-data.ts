import { createHmac, timingSafeEqual } from "node:crypto";

type Locale = "ru" | "kk" | "en";

export interface MiniAppUser {
  id: number;
  name: string;
  locale: Locale;
}

interface RawUser {
  id?: number;
  first_name?: string;
  last_name?: string;
  language_code?: string;
}

export class TelegramInitData {
  private static readonly MAX_AGE_S = 24 * 3600;
  private static readonly LOCALES: readonly Locale[] = ["ru", "kk", "en"];
  private readonly secret: Buffer;

  constructor(
    botToken: string,
    private readonly clock: () => number = Date.now,
  ) {
    this.secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  }

  sign(params: URLSearchParams): string {
    const check = [...params.entries()]
      .filter(([key]) => key !== "hash")
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, value]) => `${key}=${value}`)
      .join("\n");
    return createHmac("sha256", this.secret).update(check).digest("hex");
  }

  verify(raw: string): MiniAppUser | null {
    const params = new URLSearchParams(raw);
    const hash = params.get("hash") ?? "";
    const expected = this.sign(params);
    if (hash.length !== expected.length || !timingSafeEqual(Buffer.from(hash), Buffer.from(expected))) return null;
    const authDate = Number(params.get("auth_date"));
    if (!Number.isFinite(authDate) || this.clock() / 1000 - authDate > TelegramInitData.MAX_AGE_S) return null;
    const user = this.user(params.get("user"));
    if (!user?.id) return null;
    return { id: user.id, name: this.name(user), locale: this.locale(user.language_code) };
  }

  private user(json: string | null): RawUser | null {
    try {
      return json ? (JSON.parse(json) as RawUser) : null;
    } catch {
      return null;
    }
  }

  private name(user: RawUser): string {
    const full = [user.first_name, user.last_name].filter(Boolean).join(" ").trim();
    return (full || "Santa").slice(0, 60);
  }

  private locale(code?: string): Locale {
    const short = code?.slice(0, 2) as Locale | undefined;
    return short && TelegramInitData.LOCALES.includes(short) ? short : "ru";
  }
}
