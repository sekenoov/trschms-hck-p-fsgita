export type NotificationEvent =
  | { kind: "draw_done"; groupId: string; groupName: string }
  | { kind: "new_message"; groupId: string; groupName: string }
  | { kind: "reminder"; groupId: string; groupName: string }
  | { kind: "exchange_soon"; groupId: string; groupName: string; exchangeAt: Date };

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
