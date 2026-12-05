import type { LinkTokens } from "./link-tokens.js";
import type { TelegramApi } from "./telegram-api.js";

export class TelegramLinks {
  constructor(
    private readonly api: TelegramApi,
    private readonly tokens: LinkTokens,
  ) {}

  async url(userId: string): Promise<string> {
    return `https://t.me/${await this.api.botUsername()}?start=${this.tokens.issue(userId)}`;
  }
}
