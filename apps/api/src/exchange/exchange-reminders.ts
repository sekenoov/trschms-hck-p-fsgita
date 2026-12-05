import { and, eq, gt, isNull, lte } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { groups, memberships } from "../db/schema.js";
import type { Notifier } from "../notifications/notifier.js";

export class ExchangeReminders {
  static readonly AHEAD_MS = 24 * 60 * 60_000;

  constructor(
    private readonly db: Database,
    private readonly notifier: Notifier,
  ) {}

  async runDue(now = new Date()): Promise<number> {
    const due = await this.db
      .update(groups)
      .set({ exchangeRemindedAt: now })
      .where(
        and(
          eq(groups.status, "drawn"),
          isNull(groups.exchangeRemindedAt),
          gt(groups.exchangeAt, now),
          lte(groups.exchangeAt, new Date(now.getTime() + ExchangeReminders.AHEAD_MS)),
        ),
      )
      .returning({ id: groups.id, name: groups.name, exchangeAt: groups.exchangeAt });
    for (const group of due) {
      const members = await this.db.select({ id: memberships.userId }).from(memberships).where(eq(memberships.groupId, group.id));
      await this.notifier.notify(
        members.map((m) => m.id),
        { kind: "exchange_soon", groupId: group.id, groupName: group.name, exchangeAt: group.exchangeAt },
      );
    }
    return due.length;
  }
}
