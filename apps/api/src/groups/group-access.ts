import { and, eq } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { groups, memberships } from "../db/schema.js";
import { AppError } from "../http/app-error.js";

export type Group = typeof groups.$inferSelect;
export type GroupStatus = Group["status"];

export class GroupAccess {
  constructor(private readonly db: Database) {}

  async member(groupId: string, userId: string): Promise<Group> {
    const [row] = await this.db
      .select({ group: groups })
      .from(groups)
      .innerJoin(memberships, eq(memberships.groupId, groups.id))
      .where(and(eq(groups.id, groupId), eq(memberships.userId, userId)));
    if (!row) throw AppError.notFound("GROUP_NOT_FOUND");
    return row.group;
  }

  async owner(groupId: string, userId: string): Promise<Group> {
    const group = await this.member(groupId, userId);
    if (group.ownerId !== userId) throw AppError.forbidden("OWNER_ONLY");
    return group;
  }

  static expectStatus(group: Group, ...allowed: GroupStatus[]): void {
    if (!allowed.includes(group.status)) throw AppError.conflict(`GROUP_${group.status.toUpperCase()}`);
  }
}
