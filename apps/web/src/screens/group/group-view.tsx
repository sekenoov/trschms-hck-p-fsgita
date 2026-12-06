import { createContext, useContext } from "react";
import type { GroupDetails, Member, User } from "../../api/types";
import { miniApp } from "../../lib/telegram";
import { PEOPLE_KEYS, personAvatar, type Person, type PersonAvatar } from "../../ui/Avatar";

export class GroupView {
  private readonly avatars: Map<string, PersonAvatar>;

  constructor(
    readonly details: GroupDetails,
    readonly me: User,
    private readonly now = Date.now(),
  ) {
    this.avatars = GroupView.spreadAvatars(details.memberList);
  }

  private static spreadAvatars(members: Member[]): Map<string, PersonAvatar> {
    const taken = new Set<PersonAvatar>();
    const result = new Map<string, PersonAvatar>();
    for (const m of members) {
      if (m.avatar && PEOPLE_KEYS.includes(m.avatar as PersonAvatar)) {
        result.set(m.id, m.avatar as PersonAvatar);
        taken.add(m.avatar as PersonAvatar);
      }
    }
    for (const m of members) {
      if (result.has(m.id)) continue;
      const start = PEOPLE_KEYS.indexOf(personAvatar(m.id));
      const free = PEOPLE_KEYS.map((_, i) => PEOPLE_KEYS[(start + i) % PEOPLE_KEYS.length]!).find((key) => !taken.has(key));
      const key = free ?? personAvatar(m.id);
      result.set(m.id, key);
      taken.add(key);
    }
    return result;
  }

  person<T extends Person>(p: T): T {
    return { ...p, avatar: this.avatars.get(p.id) ?? p.avatar };
  }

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
    return this.details.memberList.map((m) => this.person(m));
  }

  get firstName(): string {
    return this.me.name.trim().split(/\s+/)[0] ?? this.me.name;
  }

  get readyCount(): number {
    return this.members.filter((m) => m.wishlistReady).length;
  }

  get myWishlistReady(): boolean {
    return this.members.some((m) => m.id === this.me.id && m.wishlistReady);
  }

  get inviteLink(): string | null {
    const code = this.details.inviteCode;
    if (!code) return null;
    return miniApp ? miniApp.inviteLink(code) : `${window.location.origin}/join/${code}`;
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
