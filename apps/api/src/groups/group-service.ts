import { randomInt } from "node:crypto";
import { and, asc, count, eq, inArray, or, sql } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { exclusions, groups, memberships, users } from "../db/schema.js";
import { AppError } from "../http/app-error.js";
import type { Notifier } from "../notifications/notifier.js";
import type { Nudges } from "../notifications/nudges.js";
import { wishlistReady } from "../wishlist/wishlist-ready.js";
import { GroupAccess, type Group } from "./group-access.js";

export interface GroupInput {
  name: string;
  budget: number;
  drawAt: Date;
  exchangeAt: Date;
  reveal: RevealMode;
}

export const REVEAL_MODES = ["exchange", "manual", "never"] as const;

export type RevealMode = (typeof REVEAL_MODES)[number];

export interface MemberView {
  id: string;
  name: string;
  avatar: string | null;
  wishlistReady: boolean;
}

export class GroupService {
  private static readonly CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

  constructor(
    private readonly db: Database,
    private readonly access: GroupAccess,
    private readonly notifier: Notifier,
    private readonly nudges: Nudges,
  ) {}

  async create(ownerId: string, input: GroupInput) {
    GroupService.checkDates(input.drawAt, input.exchangeAt);
    GroupService.checkFuture(input.drawAt);
    return this.db.transaction(async (tx) => {
      const [group] = await tx
        .insert(groups)
        .values({ ...input, name: input.name.trim(), ownerId, inviteCode: GroupService.newCode() })
        .returning();
      await tx.insert(memberships).values({ groupId: group!.id, userId: ownerId });
      return this.view(group!, ownerId);
    });
  }

  async update(groupId: string, userId: string, input: Partial<GroupInput>) {
    const group = await this.access.owner(groupId, userId);
    GroupAccess.expectStatus(group, "open");
    GroupService.checkDates(input.drawAt ?? group.drawAt, input.exchangeAt ?? group.exchangeAt);
    if (input.drawAt && input.drawAt.getTime() !== group.drawAt.getTime()) GroupService.checkFuture(input.drawAt);
    const [updated] = await this.db.update(groups).set(input).where(eq(groups.id, groupId)).returning();
    return this.view(updated!, userId);
  }

  async setReveal(groupId: string, userId: string, reveal: RevealMode) {
    const group = await this.access.owner(groupId, userId);
    GroupAccess.expectStatus(group, "open", "drawn");
    const [updated] = await this.db.update(groups).set({ reveal }).where(eq(groups.id, groupId)).returning();
    return this.view(updated!, userId);
  }

  async remove(groupId: string, userId: string): Promise<void> {
    await this.access.owner(groupId, userId);
    await this.db.delete(groups).where(eq(groups.id, groupId));
  }

  async remindWishlists(groupId: string, userId: string) {
    const group = await this.access.owner(groupId, userId);
    GroupAccess.expectStatus(group, "open");
    const missing = (await this.nudges.missingWishlists(groupId)).filter((m) => m.id !== userId);
    await this.notifier.notify(
      missing.map((m) => m.id),
      { kind: "wishlist_needed", groupId: group.id, groupName: group.name, budget: group.budget, drawAt: group.drawAt },
    );
    return { notified: missing.length };
  }

  async listMine(userId: string) {
    const rows = await this.db
      .select({ group: groups, members: sql<number>`(select count(*) from memberships m where m.group_id = ${groups.id})`.mapWith(Number) })
      .from(groups)
      .innerJoin(memberships, eq(memberships.groupId, groups.id))
      .where(eq(memberships.userId, userId))
      .orderBy(asc(groups.exchangeAt));
    return rows.map(({ group, members }) => ({ ...this.view(group, userId), members }));
  }

  async details(groupId: string, userId: string) {
    const group = await this.access.member(groupId, userId);
    return { ...this.view(group, userId), memberList: await this.members(groupId) };
  }

  async join(code: string, userId: string) {
    const [group] = await this.db.select().from(groups).where(eq(groups.inviteCode, code.trim().toUpperCase()));
    if (!group) throw AppError.notFound("INVITE_NOT_FOUND");
    const [member] = await this.db
      .select({ userId: memberships.userId })
      .from(memberships)
      .where(and(eq(memberships.groupId, group.id), eq(memberships.userId, userId)));
    if (member) return this.view(group, userId);
    GroupAccess.expectStatus(group, "open");
    const [joined] = await this.db.insert(memberships).values({ groupId: group.id, userId }).onConflictDoNothing().returning({ userId: memberships.userId });
    if (joined) {
      const [user] = await this.db.select({ name: users.name }).from(users).where(eq(users.id, userId));
      await this.notifier.notify([group.ownerId], { kind: "member_joined", groupId: group.id, groupName: group.name, memberName: user?.name ?? "" });
    }
    return this.view(group, userId);
  }

  async preview(code: string) {
    const [group] = await this.db
      .select({ name: groups.name, budget: groups.budget, exchangeAt: groups.exchangeAt, status: groups.status })
      .from(groups)
      .where(eq(groups.inviteCode, code.trim().toUpperCase()));
    if (!group) throw AppError.notFound("INVITE_NOT_FOUND");
    return group;
  }

  async removeMember(groupId: string, actorId: string, memberId: string): Promise<void> {
    const group = actorId === memberId ? await this.access.member(groupId, actorId) : await this.access.owner(groupId, actorId);
    GroupAccess.expectStatus(group, "open");
    if (group.ownerId === memberId) throw AppError.conflict("OWNER_CANNOT_LEAVE");
    await this.db.transaction(async (tx) => {
      await tx.delete(memberships).where(and(eq(memberships.groupId, groupId), eq(memberships.userId, memberId)));
      await tx
        .delete(exclusions)
        .where(and(eq(exclusions.groupId, groupId), or(eq(exclusions.userA, memberId), eq(exclusions.userB, memberId))));
    });
  }

  async listExclusions(groupId: string, userId: string) {
    await this.access.owner(groupId, userId);
    return this.db
      .select({ id: exclusions.id, a: exclusions.userA, b: exclusions.userB })
      .from(exclusions)
      .where(eq(exclusions.groupId, groupId));
  }

  async addExclusion(groupId: string, userId: string, a: string, b: string) {
    const group = await this.access.owner(groupId, userId);
    GroupAccess.expectStatus(group, "open");
    if (a === b) throw AppError.badRequest("SAME_PERSON");
    const [first, second] = [a, b].sort() as [string, string];
    const [{ value }] = (await this.db
      .select({ value: count() })
      .from(memberships)
      .where(and(eq(memberships.groupId, groupId), inArray(memberships.userId, [first, second])))) as [{ value: number }];
    if (value !== 2) throw AppError.badRequest("NOT_MEMBERS");
    const [row] = await this.db
      .insert(exclusions)
      .values({ groupId, userA: first, userB: second })
      .onConflictDoNothing()
      .returning({ id: exclusions.id, a: exclusions.userA, b: exclusions.userB });
    return row ?? { id: null, a: first, b: second };
  }

  async removeExclusion(groupId: string, userId: string, exclusionId: string): Promise<void> {
    const group = await this.access.owner(groupId, userId);
    GroupAccess.expectStatus(group, "open");
    await this.db.delete(exclusions).where(and(eq(exclusions.groupId, groupId), eq(exclusions.id, exclusionId)));
  }

  private async members(groupId: string): Promise<MemberView[]> {
    return this.db
      .select({
        id: users.id,
        name: users.name,
        avatar: users.avatar,
        wishlistReady: wishlistReady(groupId, users.id),
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(eq(memberships.groupId, groupId))
      .orderBy(asc(memberships.joinedAt));
  }

  private view(group: Group, userId: string) {
    return {
      id: group.id,
      name: group.name,
      budget: group.budget,
      drawAt: group.drawAt,
      exchangeAt: group.exchangeAt,
      status: group.status,
      reveal: group.reveal,
      isOwner: group.ownerId === userId,
      inviteCode: group.ownerId === userId ? group.inviteCode : undefined,
    };
  }

  private static checkDates(drawAt: Date, exchangeAt: Date): void {
    if (exchangeAt.getTime() <= drawAt.getTime()) throw AppError.badRequest("EXCHANGE_BEFORE_DRAW");
  }

  private static checkFuture(drawAt: Date): void {
    if (drawAt.getTime() <= Date.now()) throw AppError.badRequest("DRAW_IN_PAST");
  }

  private static newCode(): string {
    return Array.from({ length: 6 }, () => GroupService.CODE_ALPHABET[randomInt(GroupService.CODE_ALPHABET.length)]).join("");
  }
}
