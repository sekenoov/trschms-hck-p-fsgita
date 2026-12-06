export interface TelegramUser {
  id: number;
  language_code?: string;
}

export interface TelegramUpdate {
  update_id: number;
  message?: {
    text?: string;
    from?: TelegramUser;
    chat: { id: number; type: string };
  };
}

export type Button = { text: string; url: string } | { text: string; web_app: { url: string } };

type Fetch = typeof fetch;

export class TelegramError extends Error {
  constructor(
    readonly method: string,
    readonly code: number,
    description: string,
  ) {
    super(`${method}: ${description}`);
    this.name = "TelegramError";
  }
}

export class TelegramApi {
  private username?: Promise<string>;

  constructor(
    private readonly token: string,
    private readonly http: Fetch = fetch,
  ) {}

  botUsername(): Promise<string> {
    this.username ??= this.call<{ username: string }>("getMe").then((me) => me.username);
    return this.username;
  }

  getUpdates(offset: number, timeout: number, signal?: AbortSignal): Promise<TelegramUpdate[]> {
    return this.call("getUpdates", { offset, timeout, allowed_updates: ["message"] }, signal);
  }

  async setMenuButton(text: string, url: string): Promise<void> {
    await this.call("setChatMenuButton", { menu_button: { type: "web_app", text, web_app: { url } } });
  }

  async sendMessage(chatId: number, text: string, button?: Button): Promise<void> {
    await this.call("sendMessage", {
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      ...(button ? { reply_markup: { inline_keyboard: [[button]] } } : {}),
    });
  }

  private async call<T>(method: string, body: object = {}, signal?: AbortSignal): Promise<T> {
    const response = await this.http(`https://api.telegram.org/bot${this.token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    const data = (await response.json()) as { ok: boolean; result: T; error_code?: number; description?: string };
    if (!data.ok) throw new TelegramError(method, data.error_code ?? response.status, data.description ?? "failed");
    return data.result;
  }
}
