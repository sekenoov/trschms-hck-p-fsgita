import { createContext, useContext } from "react";
import type { GroupDetails, Member, User } from "../../api/types";

export class GroupView {
  constructor(
    readonly details: GroupDetails,
    readonly me: User,
    private readonly now = Date.now(),
  ) {}

  get id(): string {
    return this.details.id;
  }

  get isOwner(): boolean {
    return this.details.isOwner;
  }

  get open(): boolean {
    return this.details.status === "open";
  }

  get revealed(): boolean {
    const { status, revealOnExchange, exchangeAt } = this.details;
    return status === "revealed" || (status === "drawn" && revealOnExchange && this.now >= new Date(exchangeAt).getTime());
  }

  get members(): Member[] {
    return this.details.memberList;
  }

  get readyCount(): number {
    return this.members.filter((m) => m.wishlistReady).length;
  }

  get myWishlistReady(): boolean {
    return this.members.some((m) => m.id === this.me.id && m.wishlistReady);
  }

  get inviteLink(): string | null {
    return this.details.inviteCode ? `${window.location.origin}/join/${this.details.inviteCode}` : null;
  }

  path(tab = ""): string {
    return `/g/${this.id}${tab ? `/${tab}` : ""}`;
  }

  name(userId: string): string {
    return this.members.find((m) => m.id === userId)?.name ?? "";
  }

  names(userIds: readonly string[]): string {
    return userIds.map((id) => this.name(id)).filter(Boolean).join(", ");
  }
}

const GroupContext = createContext<GroupView | null>(null);

export const GroupProvider = GroupContext.Provider;

export function useGroupView(): GroupView {
  const view = useContext(GroupContext);
  if (!view) throw new Error("GroupProvider is missing");
  return view;
}
