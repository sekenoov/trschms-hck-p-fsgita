import { and, asc, eq } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { memberships, wishlistItems } from "../db/schema.js";
import type { GroupAccess } from "../groups/group-access.js";
import { AppError } from "../http/app-error.js";

export interface ItemInput {
  title: string;
  note?: string | null;
  url?: string | null;
  store?: string | null;
  price?: number | null;
  imageUrl?: string | null;
}

export interface Preferences {
  dontGive?: string | null;
  sizes?: string | null;
  letter?: string | null;
}

export class WishlistService {
  constructor(
    private readonly db: Database,
    private readonly access: GroupAccess,
  ) {}

  async list(groupId: string, userId: string) {
    await this.access.member(groupId, userId);
    return this.read(groupId, userId);
  }

  async read(groupId: string, ownerId: string) {
    const items = await this.db
      .select()
      .from(wishlistItems)
      .where(and(eq(wishlistItems.groupId, groupId), eq(wishlistItems.userId, ownerId)))
      .orderBy(asc(wishlistItems.createdAt));
    const [prefs] = await this.db
      .select({ dontGive: memberships.dontGive, sizes: memberships.sizes, letter: memberships.letter })
      .from(memberships)
      .where(and(eq(memberships.groupId, groupId), eq(memberships.userId, ownerId)));
    return {
      items: items.map(({ groupId: _g, userId: _u, ...item }) => item),
      dontGive: prefs?.dontGive ?? null,
      sizes: prefs?.sizes ?? null,
      letter: prefs?.letter ?? null,
    };
  }

  async add(groupId: string, userId: string, input: ItemInput) {
    await this.access.member(groupId, userId);
    const [item] = await this.db.insert(wishlistItems).values({ ...input, groupId, userId }).returning();
    return item!;
  }

  async update(groupId: string, userId: string, itemId: string, input: Partial<ItemInput>) {
    await this.access.member(groupId, userId);
    const [item] = await this.db
      .update(wishlistItems)
      .set(input)
      .where(and(eq(wishlistItems.id, itemId), eq(wishlistItems.groupId, groupId), eq(wishlistItems.userId, userId)))
      .returning();
    if (!item) throw AppError.notFound("ITEM_NOT_FOUND");
    return item;
  }

  async remove(groupId: string, userId: string, itemId: string): Promise<void> {
    await this.access.member(groupId, userId);
    await this.db
      .delete(wishlistItems)
      .where(and(eq(wishlistItems.id, itemId), eq(wishlistItems.groupId, groupId), eq(wishlistItems.userId, userId)));
  }

  async setPreferences(groupId: string, userId: string, prefs: Preferences) {
    await this.access.member(groupId, userId);
    await this.db
      .update(memberships)
      .set(prefs)
      .where(and(eq(memberships.groupId, groupId), eq(memberships.userId, userId)));
    return this.read(groupId, userId);
  }
}
