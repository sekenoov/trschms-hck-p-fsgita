import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { sessions } from "../db/schema.js";

export class SessionStore {
  static readonly TTL_DAYS = 30;

  constructor(private readonly db: Database) {}

  async create(userId: string): Promise<string> {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SessionStore.TTL_DAYS * 86_400_000);
    await this.db.insert(sessions).values({ id: this.digest(token), userId, expiresAt });
    return token;
  }

  async resolve(token: string): Promise<string | null> {
    const [row] = await this.db
      .select({ userId: sessions.userId })
      .from(sessions)
      .where(and(eq(sessions.id, this.digest(token)), gt(sessions.expiresAt, new Date())));
    return row?.userId ?? null;
  }

  async revoke(token: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.id, this.digest(token)));
  }

  private digest(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}
