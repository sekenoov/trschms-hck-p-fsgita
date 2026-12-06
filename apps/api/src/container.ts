import { Authenticator } from "./auth/authenticator.js";
import { PasswordHasher } from "./auth/password-hasher.js";
import { SessionStore } from "./auth/session-store.js";
import { ChatService } from "./chat/chat-service.js";
import type { Database } from "./db/client.js";
import { DrawService } from "./draw/draw-service.js";
import { SecretSantaDraw } from "./draw/secret-santa-draw.js";
import { ExchangeReminders } from "./exchange/exchange-reminders.js";
import { ExchangeService } from "./exchange/exchange-service.js";
import { GroupAccess } from "./groups/group-access.js";
import { GroupService } from "./groups/group-service.js";
import type { Notifier } from "./notifications/notifier.js";
import type { TelegramInitData } from "./telegram/init-data.js";
import type { TelegramLinks } from "./telegram/telegram-links.js";
import { UserService } from "./users/user-service.js";
import { ProductReader } from "./wishlist/product-reader.js";
import { WishlistService } from "./wishlist/wishlist-service.js";

export interface ContainerOptions {
  db: Database;
  notifier: Notifier;
  secureCookies: boolean;
  draw?: SecretSantaDraw;
  telegramLinks?: TelegramLinks;
  telegramAuth?: TelegramInitData;
  products?: ProductReader;
}

export class Container {
  readonly auth: Authenticator;
  readonly users: UserService;
  readonly groups: GroupService;
  readonly wishlist: WishlistService;
  readonly draws: DrawService;
  readonly exchange: ExchangeService;
  readonly chat: ChatService;
  readonly reminders: ExchangeReminders;
  readonly telegramLinks: TelegramLinks | null;
  readonly telegramAuth: TelegramInitData | null;
  readonly products: ProductReader;

  constructor({ db, notifier, secureCookies, draw = new SecretSantaDraw(), telegramLinks, telegramAuth, products = new ProductReader() }: ContainerOptions) {
    const access = new GroupAccess(db);
    this.auth = new Authenticator(new SessionStore(db), secureCookies);
    this.users = new UserService(db, new PasswordHasher());
    this.groups = new GroupService(db, access);
    this.wishlist = new WishlistService(db, access);
    this.draws = new DrawService(db, access, draw, notifier);
    this.exchange = new ExchangeService(db, access, this.wishlist, notifier);
    this.chat = new ChatService(db, access, notifier);
    this.reminders = new ExchangeReminders(db, notifier);
    this.telegramLinks = telegramLinks ?? null;
    this.telegramAuth = telegramAuth ?? null;
    this.products = products;
  }
}
