import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { buildApp } from "./app.js";
import { config } from "./config.js";
import { Container } from "./container.js";
import { db } from "./db/client.js";
import { NotificationTexts } from "./notifications/notification-texts.js";
import { CompositeNotifier, type Notifier } from "./notifications/notifier.js";
import { TelegramNotifier } from "./notifications/telegram-notifier.js";
import { LinkTokens } from "./telegram/link-tokens.js";
import { TelegramApi } from "./telegram/telegram-api.js";
import { TelegramBot } from "./telegram/telegram-bot.js";
import { TelegramInitData } from "./telegram/init-data.js";
import { TelegramLinks } from "./telegram/telegram-links.js";
import { TelegramLogin } from "./telegram/telegram-login.js";

await migrate(db, { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });

const texts = new NotificationTexts();
const telegram = config.TELEGRAM_BOT_TOKEN ? new TelegramApi(config.TELEGRAM_BOT_TOKEN) : null;
const linkTokens = config.TELEGRAM_BOT_TOKEN
  ? new LinkTokens(createHash("sha256").update(`link:${config.TELEGRAM_BOT_TOKEN}`).digest("hex"))
  : null;

const channels: Notifier[] = telegram ? [new TelegramNotifier(db, telegram, texts, config.WEB_ORIGIN)] : [];

const container = new Container({
  db,
  notifier: new CompositeNotifier(channels),
  secureCookies: config.NODE_ENV === "production",
  telegramLinks: telegram && linkTokens ? new TelegramLinks(telegram, linkTokens) : undefined,
  telegramAuth: config.TELEGRAM_BOT_TOKEN ? new TelegramInitData(config.TELEGRAM_BOT_TOKEN) : undefined,
  telegramLogin: telegram ? new TelegramLogin(db, () => telegram.botUsername()) : undefined,
});

const app = await buildApp({ db, container, webOrigin: config.WEB_ORIGIN, logger: config.NODE_ENV !== "test" });

if (telegram && linkTokens) {
  const webApp = config.WEB_ORIGIN.split(",")[0]!;
  const bot = new TelegramBot(telegram, container.users, linkTokens, texts, app.log, webApp.startsWith("https://") ? webApp : null, container.telegramLogin);
  bot.start();
  app.addHook("onClose", async () => bot.stop());
}

setInterval(() => {
  container.draws.runDue().catch((error) => app.log.error(error));
  container.reminders.runDue().catch((error) => app.log.error(error));
  container.nudges.runDue().catch((error) => app.log.error(error));
}, 60_000);

await app.listen({ port: config.PORT, host: "0.0.0.0" });
