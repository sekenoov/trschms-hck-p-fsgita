import { AppError } from "../http/app-error.js";
import { NotificationTexts, type Locale } from "../notifications/notification-texts.js";
import type { UserService } from "../users/user-service.js";
import type { LinkTokens } from "./link-tokens.js";
import { TelegramLogin } from "./telegram-login.js";
import type { CallbackQuery, TelegramApi, TelegramUpdate } from "./telegram-api.js";

interface Logger {
  error(error: unknown): void;
}

export class TelegramBot {
  private static readonly POLL_SECONDS = 25;
  private static readonly RETRY_MS = 5000;
  private offset = 0;
  private running = false;
  private abort = new AbortController();

  constructor(
    private readonly api: TelegramApi,
    private readonly users: UserService,
    private readonly tokens: LinkTokens,
    private readonly texts: NotificationTexts,
    private readonly log: Logger,
    private readonly webApp: string | null = null,
    private readonly login: TelegramLogin | null = null,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    if (this.webApp) this.api.setMenuButton(this.texts.reply("openApp", "ru"), this.webApp).catch((error) => this.log.error(error));
    void this.poll();
  }

  stop(): void {
    this.running = false;
    this.abort.abort();
  }

  async handle(update: TelegramUpdate): Promise<void> {
    if (update.callback_query) return this.callback(update.callback_query);
    const message = update.message;
    if (!message?.text || !message.from || message.chat.type !== "private") return;
    const [command, payload] = message.text.trim().split(/\s+/);
    const chatId = message.chat.id;
    const fallback = NotificationTexts.locale(message.from.language_code?.slice(0, 2));
    if (command === "/start" && payload?.startsWith(TelegramLogin.PREFIX)) return this.askLogin(chatId, payload.slice(TelegramLogin.PREFIX.length), fallback);
    const invite = payload?.match(/^join_([A-Za-z0-9]{4,12})$/)?.[1];
    if (command === "/start" && invite) return this.open(chatId, "invited", fallback, `/join/${invite.toUpperCase()}`);
    if (command === "/start" && payload) return this.link(chatId, payload, fallback);
    if (command === "/stop") return this.unlink(chatId, fallback);
    if (this.webApp) return this.open(chatId, "welcome", fallback, "/");
    await this.say(chatId, "howToLink", fallback);
  }

  private async askLogin(chatId: number, token: string, locale: Locale): Promise<void> {
    const pending = await this.login?.pending(token);
    if (!pending) return this.say(chatId, "loginExpired", locale);
    await this.api.sendMessage(chatId, this.texts.reply("loginAsk", locale).replace("{code}", pending.code), {
      text: this.texts.reply("loginButton", locale),
      callback_data: `${TelegramLogin.PREFIX}${token}`,
    });
  }

  private async callback(query: CallbackQuery): Promise<void> {
    const locale = NotificationTexts.locale(query.from.language_code?.slice(0, 2));
    const token = query.data?.startsWith(TelegramLogin.PREFIX) ? query.data.slice(TelegramLogin.PREFIX.length) : null;
    const confirmed = token && this.login ? await this.login.confirm(token, query.from) : false;
    const text = this.texts.reply(confirmed ? "loginDone" : "loginExpired", locale);
    await this.api.answerCallback(query.id, text);
    if (query.message) await this.api.editMessage(query.message.chat.id, query.message.message_id, text);
  }

  private open(chatId: number, key: "welcome" | "invited", locale: Locale, path: string): Promise<void> {
    const button = this.webApp ? { text: this.texts.reply("openApp", locale), web_app: { url: `${this.webApp}${path}` } } : undefined;
    return this.api.sendMessage(chatId, this.texts.reply(key, locale), button);
  }

  private async link(chatId: number, token: string, fallback: Locale): Promise<void> {
    const userId = this.tokens.verify(token);
    if (!userId) return this.say(chatId, "howToLink", fallback);
    try {
      const user = await this.users.linkTelegram(userId, chatId);
      await this.say(chatId, "linked", user.locale);
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      await this.say(chatId, error.code === "TELEGRAM_TAKEN" ? "taken" : "howToLink", fallback);
    }
  }

  private async unlink(chatId: number, fallback: Locale): Promise<void> {
    const locale = await this.users.unlinkTelegramChat(chatId);
    await this.say(chatId, locale ? "stopped" : "howToLink", locale ?? fallback);
  }

  private say(chatId: number, key: "linked" | "howToLink" | "taken" | "stopped" | "loginExpired", locale: Locale): Promise<void> {
    return this.api.sendMessage(chatId, this.texts.reply(key, locale));
  }

  private async poll(): Promise<void> {
    while (this.running) {
      try {
        const updates = await this.api.getUpdates(this.offset, TelegramBot.POLL_SECONDS, this.abort.signal);
        for (const update of updates) {
          this.offset = update.update_id + 1;
          await this.handle(update).catch((error) => this.log.error(error));
        }
      } catch (error) {
        if (!this.running) return;
        this.log.error(error);
        await new Promise((resolve) => setTimeout(resolve, TelegramBot.RETRY_MS));
      }
    }
  }
}
