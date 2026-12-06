export type NotificationEvent =
  | { kind: "draw_done"; groupId: string; groupName: string }
  | { kind: "new_message"; groupId: string; groupName: string }
  | { kind: "reminder"; groupId: string; groupName: string }
  | { kind: "exchange_soon"; groupId: string; groupName: string; exchangeAt: Date }
  | { kind: "member_joined"; groupId: string; groupName: string; memberName: string }
  | { kind: "wishlist_needed"; groupId: string; groupName: string; budget: number; drawAt: Date }
  | { kind: "wishlists_missing"; groupId: string; groupName: string; names: string[]; drawAt: Date }
  | { kind: "buy_soon"; groupId: string; groupName: string; exchangeAt: Date }
  | { kind: "receive_check"; groupId: string; groupName: string };

const PATHS: Record<NotificationEvent["kind"], string> = {
  draw_done: "",
  new_message: "/chat",
  reminder: "/recipient",
  exchange_soon: "",
  member_joined: "/group",
  wishlist_needed: "/wishlist",
  wishlists_missing: "/group",
  buy_soon: "/recipient",
  receive_check: "/chat/santa",
};

export const notificationPath = (event: Pick<NotificationEvent, "kind" | "groupId">) => `/g/${event.groupId}${PATHS[event.kind]}`;

export interface Notifier {
  notify(userIds: readonly string[], event: NotificationEvent): Promise<void>;
}

export class CompositeNotifier implements Notifier {
  constructor(private readonly channels: readonly Notifier[]) {}

  async notify(userIds: readonly string[], event: NotificationEvent): Promise<void> {
    await Promise.allSettled(this.channels.map((channel) => channel.notify(userIds, event)));
  }
}

export class RecordingNotifier implements Notifier {
  readonly sent: { userIds: readonly string[]; event: NotificationEvent }[] = [];

  async notify(userIds: readonly string[], event: NotificationEvent): Promise<void> {
    this.sent.push({ userIds, event });
  }
}
