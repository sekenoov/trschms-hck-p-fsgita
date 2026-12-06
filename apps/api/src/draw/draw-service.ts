import { and, eq, lte } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { assignments, exclusions, groups, memberships } from "../db/schema.js";
import { GroupAccess } from "../groups/group-access.js";
import { AppError } from "../http/app-error.js";
import type { Notifier } from "../notifications/notifier.js";
import { DrawError } from "./draw-error.js";
import { SecretSantaDraw } from "./secret-santa-draw.js";

export class DrawService {
  constructor(
    private readonly db: Database,
    private readonly access: GroupAccess,
    private readonly draw: SecretSantaDraw,
    private readonly notifier: Notifier,
  ) {}

  async runByOwner(groupId: string, userId: string): Promise<{ participants: number }> {
    await this.access.owner(groupId, userId);
    return this.run(groupId);
  }

  async cancelByOwner(groupId: string, userId: string): Promise<{ status: "open" }> {
    await this.access.owner(groupId, userId);
    await this.db.transaction(async (tx) => {
      const [group] = await tx.select().from(groups).where(eq(groups.id, groupId)).for("update");
      if (!group) throw AppError.notFound("GROUP_NOT_FOUND");
      GroupAccess.expectStatus(group, "drawn");
      await tx.delete(assignments).where(eq(assignments.groupId, groupId));
      await tx
        .update(groups)
        .set({ status: "open", exchangeRemindedAt: null, buyRemindedAt: null, receiveRemindedAt: null })
        .where(eq(groups.id, groupId));
    });
    return { status: "open" };
  }

  async runDue(now = new Date()): Promise<number> {
    const due = await this.db
      .select({ id: groups.id })
      .from(groups)
      .where(and(eq(groups.status, "open"), lte(groups.drawAt, now)));
    let done = 0;
    for (const { id } of due) {
      try {
        await this.run(id);
        done++;
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
      }
    }
    return done;
  }

  private async run(groupId: string): Promise<{ participants: number }> {
    const result = await this.db.transaction(async (tx) => {
      const [group] = await tx.select().from(groups).where(eq(groups.id, groupId)).for("update");
      if (!group) throw AppError.notFound("GROUP_NOT_FOUND");
      GroupAccess.expectStatus(group, "open");
      const members = await tx.select({ id: memberships.userId }).from(memberships).where(eq(memberships.groupId, groupId));
      const banned = await tx
        .select({ a: exclusions.userA, b: exclusions.userB })
        .from(exclusions)
        .where(eq(exclusions.groupId, groupId));
      const pairs = this.solve(members.map((m) => m.id), banned);
      await tx.insert(assignments).values(pairs.map((p) => ({ groupId, giverId: p.giver, receiverId: p.receiver })));
      await tx.update(groups).set({ status: "drawn" }).where(eq(groups.id, groupId));
      return { group, participants: members.map((m) => m.id) };
    });
    await this.notifier.notify(result.participants, { kind: "draw_done", groupId, groupName: result.group.name });
    return { participants: result.participants.length };
  }

  private solve(ids: string[], banned: { a: string; b: string }[]) {
    try {
      return this.draw.run(ids, banned);
    } catch (error) {
      if (error instanceof DrawError) {
        throw AppError.unprocessable(`DRAW_${error.code}`, { givers: error.givers, receivers: error.receivers });
      }
      throw error;
    }
  }
}
