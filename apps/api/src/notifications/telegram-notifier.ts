import { and, inArray, isNotNull } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { users } from "../db/schema.js";
import type { TelegramApi } from "../telegram/telegram-api.js";
import { NotificationTexts } from "./notification-texts.js";
import { notificationPath, type NotificationEvent, type Notifier } from "./notifier.js";

export class TelegramNotifier implements Notifier {
  private static readonly CHAT_QUIET_MS = 2 * 60_000;
  private readonly lastChatPing = new Map<string, number>();

  constructor(
    private readonly db: Database,
    private readonly api: TelegramApi,
    private readonly texts: NotificationTexts,
    private readonly webOrigin: string,
    private readonly clock: () => number = Date.now,
  ) {}

  async notify(userIds: readonly string[], event: NotificationEvent): Promise<void> {
    const targets = userIds.filter((id) => this.shouldSend(id, event));
    if (targets.length === 0) return;
    const recipients = await this.db
      .select({ chatId: users.telegramId, locale: users.locale })
      .from(users)
      .where(and(inArray(users.id, targets), isNotNull(users.telegramId)));
    await Promise.allSettled(
      recipients.map(({ chatId, locale }) => this.api.sendMessage(chatId!, this.texts.event(event, locale), this.button(event, locale))),
    );
  }

  private shouldSend(userId: string, event: NotificationEvent): boolean {
    if (event.kind !== "new_message") return true;
    const key = `${userId}:${event.groupId}`;
    const now = this.clock();
    const last = this.lastChatPing.get(key);
    if (last !== undefined && now - last < TelegramNotifier.CHAT_QUIET_MS) return false;
    this.lastChatPing.set(key, now);
    return true;
  }

  private button(event: NotificationEvent, locale: "ru" | "kk" | "en") {
    const origin = this.webOrigin.split(",")[0]!;
    if (!origin.startsWith("https://")) return undefined;
    return { text: this.texts.reply("open", locale), web_app: { url: `${origin}${notificationPath(event)}` } };
  }
}
