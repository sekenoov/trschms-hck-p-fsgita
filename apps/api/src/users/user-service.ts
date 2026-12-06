import { and, asc, eq, isNotNull, ne } from "drizzle-orm";
import type { PasswordHasher } from "../auth/password-hasher.js";
import type { Database } from "../db/client.js";
import { assignments, groups, memberships, users } from "../db/schema.js";
import { AppError } from "../http/app-error.js";
import type { PeopleAvatar, SantaAvatar } from "./santa-avatars.js";

export interface PublicUser {
  id: string;
  name: string;
  email: string | null;
  avatar: string | null;
  santaAvatar: string;
  locale: "ru" | "kk" | "en";
  hasTelegram: boolean;
}

export interface ProfilePatch {
  name?: string;
  santaAvatar?: SantaAvatar;
  avatar?: PeopleAvatar;
  locale?: "ru" | "kk" | "en";
}

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export class UserService {
  constructor(
    private readonly db: Database,
    private readonly hasher: PasswordHasher,
  ) {}

  async register(email: string, password: string, name: string): Promise<PublicUser> {
    const normalized = email.trim().toLowerCase();
    const [existing] = await this.db.select({ id: users.id }).from(users).where(eq(users.email, normalized));
    if (existing) throw AppError.conflict("EMAIL_TAKEN");
    const [user] = await this.db
      .insert(users)
      .values({ email: normalized, passwordHash: await this.hasher.hash(password), name: name.trim() })
      .returning();
    return this.toPublic(user!);
  }

  async login(email: string, password: string): Promise<PublicUser> {
    const [user] = await this.db.select().from(users).where(eq(users.email, email.trim().toLowerCase()));
    const valid = user?.passwordHash ? await this.hasher.verify(password, user.passwordHash) : false;
    if (!user || !valid) throw AppError.unauthorized();
    return this.toPublic(user);
  }

  async upsertTelegram(telegramId: number, name: string, locale: PublicUser["locale"]): Promise<PublicUser> {
    const [existing] = await this.db.select().from(users).where(eq(users.telegramId, telegramId));
    if (existing) return this.toPublic(existing);
    const [user] = await this.db.insert(users).values({ telegramId, name, locale }).returning();
    return this.toPublic(user!);
  }

  async linkTelegram(userId: string, telegramId: number): Promise<PublicUser> {
    const [owner] = await this.db.select({ id: users.id }).from(users).where(eq(users.telegramId, telegramId));
    if (owner && owner.id !== userId) throw AppError.conflict("TELEGRAM_TAKEN");
    const [user] = await this.db.update(users).set({ telegramId }).where(eq(users.id, userId)).returning();
    if (!user) throw AppError.notFound("USER_NOT_FOUND");
    return this.toPublic(user);
  }

  async unlinkTelegram(userId: string): Promise<PublicUser> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId));
    if (!user) throw AppError.unauthorized();
    if (!user.email) throw AppError.conflict("TELEGRAM_ONLY_LOGIN");
    const [updated] = await this.db.update(users).set({ telegramId: null }).where(eq(users.id, userId)).returning();
    return this.toPublic(updated!);
  }

  async unlinkTelegramChat(telegramId: number): Promise<PublicUser["locale"] | null> {
    const [user] = await this.db
      .update(users)
      .set({ telegramId: null })
      .where(and(eq(users.telegramId, telegramId), isNotNull(users.email)))
      .returning({ locale: users.locale });
    return user?.locale ?? null;
  }

  async get(id: string): Promise<PublicUser> {
    const [user] = await this.db.select().from(users).where(eq(users.id, id));
    if (!user) throw AppError.unauthorized();
    return this.toPublic(user);
  }

  async update(id: string, patch: ProfilePatch): Promise<PublicUser> {
    if (Object.keys(patch).length === 0) return this.get(id);
    const [user] = await this.db
      .update(users)
      .set({ ...patch, ...(patch.name ? { name: patch.name.trim() } : {}) })
      .where(eq(users.id, id))
      .returning();
    if (!user) throw AppError.unauthorized();
    return this.toPublic(user);
  }

  async delete(id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await this.handOverOwnedGroups(tx, id);
      const relinks = await this.closeGaps(tx, id);
      await tx.delete(users).where(eq(users.id, id));
      if (relinks.length > 0) await tx.insert(assignments).values(relinks);
    });
  }

  private async handOverOwnedGroups(tx: Tx, userId: string): Promise<void> {
    const owned = await tx.select({ id: groups.id }).from(groups).where(eq(groups.ownerId, userId));
    for (const group of owned) {
      const [heir] = await tx
        .select({ userId: memberships.userId })
        .from(memberships)
        .where(and(eq(memberships.groupId, group.id), ne(memberships.userId, userId)))
        .orderBy(asc(memberships.joinedAt))
        .limit(1);
      if (heir) await tx.update(groups).set({ ownerId: heir.userId }).where(eq(groups.id, group.id));
    }
  }

  private async closeGaps(tx: Tx, userId: string) {
    const giving = await tx.select().from(assignments).where(eq(assignments.giverId, userId));
    const relinks: (typeof assignments.$inferInsert)[] = [];
    for (const outgoing of giving) {
      const [incoming] = await tx
        .select()
        .from(assignments)
        .where(and(eq(assignments.groupId, outgoing.groupId), eq(assignments.receiverId, userId)));
      if (incoming && incoming.giverId !== outgoing.receiverId) {
        relinks.push({ groupId: outgoing.groupId, giverId: incoming.giverId, receiverId: outgoing.receiverId });
      }
    }
    return relinks;
  }

  private toPublic(user: typeof users.$inferSelect): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      santaAvatar: user.santaAvatar,
      locale: user.locale,
      hasTelegram: user.telegramId !== null,
    };
  }
}
