import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { assignments, groups, users } from "../db/schema.js";
import { GroupAccess, type Group } from "../groups/group-access.js";
import { AppError } from "../http/app-error.js";
import type { Notifier } from "../notifications/notifier.js";
import type { WishlistService } from "../wishlist/wishlist-service.js";

export class ExchangeService {
  constructor(
    private readonly db: Database,
    private readonly access: GroupAccess,
    private readonly wishlist: WishlistService,
    private readonly notifier: Notifier,
  ) {}

  async recipient(groupId: string, userId: string) {
    const group = await this.drawnGroup(groupId, userId);
    const assignment = await this.asGiver(group.id, userId);
    const [receiver] = await this.db
      .select({ id: users.id, name: users.name, avatar: users.avatar })
      .from(users)
      .where(eq(users.id, assignment.receiverId));
    return {
      receiver: receiver!,
      wishlist: await this.wishlist.read(group.id, assignment.receiverId),
      boughtAt: assignment.boughtAt,
      receivedAt: assignment.receivedAt,
      thanks: assignment.thanks,
    };
  }

  async santa(groupId: string, userId: string) {
    const group = await this.drawnGroup(groupId, userId);
    const assignment = await this.asReceiver(group.id, userId);
    const [giver] = await this.db
      .select({ santaAvatar: users.santaAvatar })
      .from(users)
      .where(eq(users.id, assignment.giverId));
    return {
      santaAvatar: giver?.santaAvatar ?? "moroz",
      bought: assignment.boughtAt !== null,
      receivedAt: assignment.receivedAt,
      thanks: assignment.thanks,
    };
  }

  async setBought(groupId: string, userId: string, bought: boolean) {
    const group = await this.drawnGroup(groupId, userId);
    const assignment = await this.asGiver(group.id, userId);
    await this.db
      .update(assignments)
      .set({ boughtAt: bought ? new Date() : null })
      .where(eq(assignments.id, assignment.id));
    return { bought };
  }

  async setReceived(groupId: string, userId: string, received: boolean, thanks?: string | null) {
    const group = await this.drawnGroup(groupId, userId);
    const assignment = await this.asReceiver(group.id, userId);
    await this.db
      .update(assignments)
      .set({ receivedAt: received ? new Date() : null, ...(thanks !== undefined ? { thanks } : {}) })
      .where(eq(assignments.id, assignment.id));
    return { received };
  }

  async progress(groupId: string, userId: string) {
    const group = await this.access.owner(groupId, userId);
    const rows = await this.db
      .select({ boughtAt: assignments.boughtAt, receivedAt: assignments.receivedAt })
      .from(assignments)
      .where(eq(assignments.groupId, group.id));
    return {
      total: rows.length,
      bought: rows.filter((r) => r.boughtAt !== null).length,
      received: rows.filter((r) => r.receivedAt !== null).length,
    };
  }

  async remind(groupId: string, userId: string) {
    const group = await this.access.owner(groupId, userId);
    GroupAccess.expectStatus(group, "drawn");
    const pending = await this.db
      .select({ giverId: assignments.giverId })
      .from(assignments)
      .where(and(eq(assignments.groupId, group.id), isNull(assignments.boughtAt)));
    await this.notifier.notify(
      pending.map((p) => p.giverId),
      { kind: "reminder", groupId: group.id, groupName: group.name },
    );
    return { notified: pending.length };
  }

  async reveal(groupId: string, userId: string) {
    const group = await this.access.member(groupId, userId);
    if (!ExchangeService.isRevealed(group)) throw AppError.forbidden("NOT_REVEALED_YET");
    const rows = await this.db
      .select({ giverId: assignments.giverId, receiverId: assignments.receiverId, thanks: assignments.thanks })
      .from(assignments)
      .where(eq(assignments.groupId, group.id));
    const ids = [...new Set(rows.flatMap((r) => [r.giverId, r.receiverId]))];
    const people = new Map(
      ids.length === 0
        ? []
        : (await this.db
            .select({ id: users.id, name: users.name, avatar: users.avatar })
            .from(users)
            .where(inArray(users.id, ids))).map((u) => [u.id, u]),
    );
    return rows.map((r) => ({ giver: people.get(r.giverId), receiver: people.get(r.receiverId), thanks: r.thanks }));
  }

  async openPairs(groupId: string, userId: string) {
    const group = await this.access.owner(groupId, userId);
    GroupAccess.expectStatus(group, "drawn");
    if (group.reveal === "never") throw AppError.forbidden("REVEAL_OFF");
    await this.db.update(groups).set({ status: "revealed" }).where(eq(groups.id, group.id));
    return { status: "revealed" as const };
  }

  static isRevealed(group: Group, now = new Date()): boolean {
    return group.status === "revealed" || (group.status === "drawn" && group.reveal === "exchange" && now >= group.exchangeAt);
  }

  private async drawnGroup(groupId: string, userId: string): Promise<Group> {
    const group = await this.access.member(groupId, userId);
    GroupAccess.expectStatus(group, "drawn", "revealed");
    return group;
  }

  private async asGiver(groupId: string, userId: string) {
    const [row] = await this.db
      .select()
      .from(assignments)
      .where(and(eq(assignments.groupId, groupId), eq(assignments.giverId, userId)));
    if (!row) throw AppError.notFound("NO_ASSIGNMENT");
    return row;
  }

  private async asReceiver(groupId: string, userId: string) {
    const [row] = await this.db
      .select()
      .from(assignments)
      .where(and(eq(assignments.groupId, groupId), eq(assignments.receiverId, userId)));
    if (!row) throw AppError.notFound("NO_ASSIGNMENT");
    return row;
  }
}
