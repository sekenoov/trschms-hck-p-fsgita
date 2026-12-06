import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { groups, notifications } from "../db/schema.js";
import type { NotificationEvent, Notifier } from "./notifier.js";

export class InAppNotifier implements Notifier {
  private static readonly SKIP: ReadonlySet<NotificationEvent["kind"]> = new Set(["new_message"]);
  private static readonly LIMIT = 40;

  constructor(private readonly db: Database) {}

  async notify(userIds: readonly string[], event: NotificationEvent): Promise<void> {
    if (userIds.length === 0 || InAppNotifier.SKIP.has(event.kind)) return;
    const { kind, groupId, groupName: _name, ...params } = event;
    await this.db.insert(notifications).values(userIds.map((userId) => ({ userId, groupId, kind, params })));
  }

  async list(userId: string) {
    const rows = await this.db
      .select({
        id: notifications.id,
        kind: notifications.kind,
        groupId: notifications.groupId,
        groupName: groups.name,
        params: notifications.params,
        read: sql<boolean>`${notifications.readAt} is not null`,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .leftJoin(groups, eq(groups.id, notifications.groupId))
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(InAppNotifier.LIMIT);
    return { items: rows, unread: rows.filter((row) => !row.read).length };
  }

  async markRead(userId: string): Promise<void> {
    await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  }
}
