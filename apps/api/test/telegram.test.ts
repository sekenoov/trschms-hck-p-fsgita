import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { groups } from "../src/db/schema.js";
import { NotificationTexts } from "../src/notifications/notification-texts.js";
import { RecordingNotifier } from "../src/notifications/notifier.js";
import { TelegramNotifier } from "../src/notifications/telegram-notifier.js";
import { ExchangeReminders } from "../src/exchange/exchange-reminders.js";
import { LinkTokens } from "../src/telegram/link-tokens.js";
import { TelegramApi } from "../src/telegram/telegram-api.js";
import { TelegramBot } from "../src/telegram/telegram-bot.js";
import { TelegramLinks } from "../src/telegram/telegram-links.js";
import { ApiClient } from "./support/client.js";
import { createTestApp, createTestDatabase, type TestApp } from "./support/test-app.js";

class FakeTelegram {
  readonly sent: { chatId: number; text: string; button?: { text: string; url: string } }[] = [];

  readonly fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const method = String(url).split("/").pop();
    const body = JSON.parse(String(init?.body ?? "{}"));
    if (method === "sendMessage") this.sent.push({ chatId: body.chat_id, text: body.text, button: body.reply_markup?.inline_keyboard[0][0] });
    const result = method === "getMe" ? { username: "santa_test_bot" } : true;
    return new Response(JSON.stringify({ ok: true, result }));
  }) as typeof fetch;
}

let t: TestApp;
let telegram: FakeTelegram;
let tokens: LinkTokens;
let bot: TelegramBot;
const texts = new NotificationTexts();

beforeAll(async () => {
  t = await createTestApp(await createTestDatabase());
});

afterAll(async () => {
  await t.close();
});

beforeEach(async () => {
  await t.reset();
  telegram = new FakeTelegram();
  tokens = new LinkTokens("secret");
  bot = new TelegramBot(new TelegramApi("token", telegram.fetch), t.container.users, tokens, texts, { error: () => undefined });
});

const start = (chatId: number, text: string, language = "ru") =>
  bot.handle({ update_id: 1, message: { text, from: { id: chatId, language_code: language }, chat: { id: chatId, type: "private" } } });

describe("link tokens", () => {
  it("round-trips a user id and rejects tampering and old links", () => {
    let now = 1_000_000;
    const clock = new LinkTokens("secret", () => now);
    const id = "1b4e28ba-2fa1-11d2-883f-0016d3cca427";
    const token = clock.issue(id);
    expect(token).toMatch(/^[0-9a-z]{40,64}$/);
    expect(clock.verify(token)).toBe(id);
    expect(clock.verify(`${token.slice(0, -1)}x`)).toBeNull();
    expect(new LinkTokens("other", () => now).verify(token)).toBeNull();
    now += 31 * 60_000;
    expect(clock.verify(token)).toBeNull();
  });

  it("builds a deep link to the bot", async () => {
    const links = new TelegramLinks(new TelegramApi("token", new FakeTelegram().fetch), tokens);
    expect(await links.url("1b4e28ba-2fa1-11d2-883f-0016d3cca427")).toMatch(/^https:\/\/t\.me\/santa_test_bot\?start=[0-9a-z]+$/);
  });
});

describe("telegram bot", () => {
  it("links the chat from a deep link and answers in the user's language", async () => {
    const user = await new ApiClient(t.app).register("Aigerim");
    await user.call("PATCH", "/me", { locale: "kk" });
    await start(555, `/start ${tokens.issue(user.id)}`);
    expect((await user.call("GET", "/me")).body.user.hasTelegram).toBe(true);
    expect(telegram.sent.at(-1)).toMatchObject({ chatId: 555, text: texts.reply("linked", "kk") });

    await start(555, "/stop");
    expect((await user.call("GET", "/me")).body.user.hasTelegram).toBe(false);
  });

  it("ignores forged links and refuses a chat that belongs to someone else", async () => {
    const first = await new ApiClient(t.app).register("First");
    const second = await new ApiClient(t.app).register("Second");
    await start(777, "/start 0123456789abcdef0123456789abcdefzzzzzzzzzzzzzzzz", "en");
    expect(telegram.sent.at(-1)?.text).toBe(texts.reply("howToLink", "en"));
    await start(777, `/start ${tokens.issue(first.id)}`);
    await start(777, `/start ${tokens.issue(second.id)}`);
    expect(telegram.sent.at(-1)?.text).toBe(texts.reply("taken", "ru"));
    expect((await second.call("GET", "/me")).body.user.hasTelegram).toBe(false);
  });

  it("says the bot is off when no token is configured", async () => {
    const user = await new ApiClient(t.app).register("A");
    expect((await user.call("GET", "/me/telegram")).body.error).toBe("TELEGRAM_OFF");
  });
});

describe("telegram notifier", () => {
  it("sends only to linked users and keeps chat pings quiet for a while", async () => {
    let now = 0;
    const notifier = new TelegramNotifier(t.db, new TelegramApi("token", telegram.fetch), texts, "https://santa.example", () => now);
    const linked = await new ApiClient(t.app).register("Linked");
    const silent = await new ApiClient(t.app).register("Silent");
    await t.container.users.linkTelegram(linked.id, 101);

    await notifier.notify([linked.id, silent.id], { kind: "draw_done", groupId: "g1", groupName: "Отдел <продаж>" });
    expect(telegram.sent).toHaveLength(1);
    expect(telegram.sent[0]).toMatchObject({ chatId: 101, button: { url: "https://santa.example/g/g1" } });
    expect(telegram.sent[0]!.text).toContain("Отдел &lt;продаж&gt;");

    const ping = { kind: "new_message", groupId: "g1", groupName: "Отдел" } as const;
    await notifier.notify([linked.id], ping);
    await notifier.notify([linked.id], ping);
    expect(telegram.sent).toHaveLength(2);
    now += 3 * 60_000;
    await notifier.notify([linked.id], ping);
    expect(telegram.sent).toHaveLength(3);
  });
});

describe("exchange reminders", () => {
  it("reminds every member once, a day before the exchange", async () => {
    const owner = await new ApiClient(t.app).register("Owner");
    const others = await Promise.all(["A", "B"].map((n) => new ApiClient(t.app).register(n)));
    const now = Date.now();
    const { body } = await owner.call("POST", "/groups", {
      name: "Офис",
      budget: 5000,
      drawAt: new Date(now + 60_000).toISOString(),
      exchangeAt: new Date(now + 10 * 3_600_000).toISOString(),
    });
    for (const o of others) await o.call("POST", `/invites/${body.group.inviteCode}/join`);
    const notifier = new RecordingNotifier();
    const reminders = new ExchangeReminders(t.db, notifier);

    expect(await reminders.runDue()).toBe(0);
    await owner.call("POST", `/groups/${body.group.id}/draw`);
    expect(await reminders.runDue(new Date(now - 20 * 3_600_000))).toBe(0);
    expect(await reminders.runDue()).toBe(1);
    expect(await reminders.runDue()).toBe(0);
    expect(notifier.sent).toHaveLength(1);
    expect([...notifier.sent[0]!.userIds].sort()).toEqual([owner.id, ...others.map((o) => o.id)].sort());
    expect(notifier.sent[0]!.event.kind).toBe("exchange_soon");
    const [group] = await t.db.select().from(groups).where(eq(groups.id, body.group.id));
    expect(group?.exchangeRemindedAt).not.toBeNull();
  });
});
