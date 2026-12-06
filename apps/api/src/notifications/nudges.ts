import { and, eq, gt, inArray, isNotNull, isNull, lte, not } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { assignments, groups, memberships, users } from "../db/schema.js";
import { wishlistReady } from "../wishlist/wishlist-ready.js";
import type { Notifier } from "./notifier.js";

const HOUR = 60 * 60_000;

export class Nudges {
  static readonly WISHLIST_AHEAD_MS = 24 * HOUR;
  static readonly BUY_AHEAD_MS = 72 * HOUR;
  static readonly RECEIVE_AFTER_MS = 12 * HOUR;
  static readonly RECEIVE_WINDOW_MS = 7 * 24 * HOUR;

  constructor(
    private readonly db: Database,
    private readonly notifier: Notifier,
  ) {}

  async runDue(now = new Date()) {
    return { wishlists: await this.wishlists(now), purchases: await this.purchases(now), receipts: await this.receipts(now) };
  }

  async missingWishlists(groupId: string) {
    return this.db
      .select({ id: users.id, name: users.name })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(and(eq(memberships.groupId, groupId), not(wishlistReady(groupId, users.id))));
  }

  private async wishlists(now: Date): Promise<number> {
    const due = await this.db
      .update(groups)
      .set({ wishlistRemindedAt: now })
      .where(
        and(
          eq(groups.status, "open"),
          isNull(groups.wishlistRemindedAt),
          gt(groups.drawAt, now),
          lte(groups.drawAt, new Date(now.getTime() + Nudges.WISHLIST_AHEAD_MS)),
        ),
      )
      .returning();
    for (const group of due) {
      const missing = await this.missingWishlists(group.id);
      if (missing.length === 0) continue;
      const base = { groupId: group.id, groupName: group.name, drawAt: group.drawAt };
      await this.notifier.notify(
        missing.map((m) => m.id),
        { kind: "wishlist_needed", ...base, budget: group.budget },
      );
      await this.notifier.notify([group.ownerId], { kind: "wishlists_missing", ...base, names: missing.map((m) => m.name) });
    }
    return due.length;
  }

  private async purchases(now: Date): Promise<number> {
    const due = await this.db
      .update(groups)
      .set({ buyRemindedAt: now })
      .where(
        and(
          eq(groups.status, "drawn"),
          isNull(groups.buyRemindedAt),
          gt(groups.exchangeAt, now),
          lte(groups.exchangeAt, new Date(now.getTime() + Nudges.BUY_AHEAD_MS)),
        ),
      )
      .returning();
    for (const group of due) {
      const pending = await this.db
        .select({ id: assignments.giverId })
        .from(assignments)
        .where(and(eq(assignments.groupId, group.id), isNull(assignments.boughtAt)));
      await this.notifier.notify(
        pending.map((p) => p.id),
        { kind: "buy_soon", groupId: group.id, groupName: group.name, exchangeAt: group.exchangeAt },
      );
    }
    return due.length;
  }

  private async receipts(now: Date): Promise<number> {
    const due = await this.db
      .update(groups)
      .set({ receiveRemindedAt: now })
      .where(
        and(
          inArray(groups.status, ["drawn", "revealed"]),
          isNull(groups.receiveRemindedAt),
          lte(groups.exchangeAt, new Date(now.getTime() - Nudges.RECEIVE_AFTER_MS)),
          gt(groups.exchangeAt, new Date(now.getTime() - Nudges.RECEIVE_WINDOW_MS)),
        ),
      )
      .returning();
    for (const group of due) {
      const waiting = await this.db
        .select({ id: assignments.receiverId })
        .from(assignments)
        .where(and(eq(assignments.groupId, group.id), isNull(assignments.receivedAt), isNotNull(assignments.boughtAt)));
      await this.notifier.notify(
        waiting.map((w) => w.id),
        { kind: "receive_check", groupId: group.id, groupName: group.name },
      );
    }
    return due.length;
  }
}
