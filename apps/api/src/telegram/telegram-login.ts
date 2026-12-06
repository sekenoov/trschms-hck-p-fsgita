import { createHash, randomBytes, randomInt } from "node:crypto";
import { and, eq, isNull, lt } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { telegramLogins } from "../db/schema.js";
import { AppError } from "../http/app-error.js";

type Locale = "ru" | "kk" | "en";

export interface TelegramPerson {
  id: number;
  first_name?: string;
  last_name?: string;
  language_code?: string;
}

export interface ConfirmedLogin {
  telegramId: number;
  name: string;
  locale: Locale;
}

export class TelegramLogin {
  static readonly TTL_MS = 10 * 60_000;
  static readonly PREFIX = "login_";

  constructor(
    private readonly db: Database,
    private readonly botUsername: () => Promise<string>,
    private readonly clock: () => number = Date.now,
  ) {}

  async start() {
    const token = randomBytes(18).toString("base64url");
    const code = String(randomInt(1000, 10000));
    await this.db.delete(telegramLogins).where(lt(telegramLogins.createdAt, new Date(this.clock() - 6 * TelegramLogin.TTL_MS)));
    await this.db.insert(telegramLogins).values({ id: TelegramLogin.hash(token), code, createdAt: new Date(this.clock()) });
    const url = `https://t.me/${await this.botUsername()}?start=${TelegramLogin.PREFIX}${token}`;
    return { token, code, url, expiresAt: new Date(this.clock() + TelegramLogin.TTL_MS) };
  }

  async pending(token: string): Promise<{ code: string } | null> {
    const row = await this.find(token);
    return row && !row.confirmedAt ? { code: row.code } : null;
  }

  async confirm(token: string, person: TelegramPerson): Promise<boolean> {
    const row = await this.find(token);
    if (!row || row.confirmedAt) return false;
    const name = [person.first_name, person.last_name].filter(Boolean).join(" ").trim().slice(0, 60) || "Santa";
    const [updated] = await this.db
      .update(telegramLogins)
      .set({ telegramId: person.id, name, locale: TelegramLogin.locale(person.language_code), confirmedAt: new Date(this.clock()) })
      .where(and(eq(telegramLogins.id, row.id), isNull(telegramLogins.confirmedAt)))
      .returning();
    return Boolean(updated);
  }

  async take(token: string): Promise<ConfirmedLogin | null> {
    const row = await this.find(token);
    if (!row) throw AppError.notFound("LOGIN_EXPIRED");
    if (!row.confirmedAt) return null;
    const [used] = await this.db
      .update(telegramLogins)
      .set({ usedAt: new Date(this.clock()) })
      .where(and(eq(telegramLogins.id, row.id), isNull(telegramLogins.usedAt)))
      .returning();
    if (!used) throw AppError.notFound("LOGIN_EXPIRED");
    return { telegramId: used.telegramId!, name: used.name ?? "Santa", locale: used.locale ?? "ru" };
  }

  private async find(token: string) {
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
    const [row] = await this.db.select().from(telegramLogins).where(eq(telegramLogins.id, TelegramLogin.hash(token)));
    if (!row || row.usedAt || this.clock() - row.createdAt.getTime() > TelegramLogin.TTL_MS) return null;
    return row;
  }

  private static hash(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private static locale(code?: string): Locale {
    const short = code?.slice(0, 2);
    return short === "kk" || short === "en" ? short : "ru";
  }
}
