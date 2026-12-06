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
import { TelegramInitData } from "../src/telegram/init-data.js";
import { TelegramLinks } from "../src/telegram/telegram-links.js";
import { TelegramLogin } from "../src/telegram/telegram-login.js";
import { ApiClient } from "./support/client.js";
import { createTestApp, createTestDatabase, TEST_BOT_TOKEN, type TestApp } from "./support/test-app.js";

class FakeTelegram {
  readonly sent: { chatId: number; text: string; button?: { text: string; url?: string; web_app?: { url: string }; callback_data?: string } }[] = [];
  readonly edits: { chatId: number; text: string }[] = [];
  readonly calls: string[] = [];

  readonly fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const method = String(url).split("/").pop()!;
    this.calls.push(method);
    const body = JSON.parse(String(init?.body ?? "{}"));
    if (method === "editMessageText") this.edits.push({ chatId: body.chat_id, text: body.text });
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
    expect(telegram.sent[0]).toMatchObject({ chatId: 101, button: { web_app: { url: "https://santa.example/g/g1" } } });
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

describe("notification texts", () => {
  it("fills names, budget and date and escapes html", () => {
    const drawAt = new Date("2026-12-20T13:00:00Z");
    const missing = texts.event({ kind: "wishlists_missing", groupId: "g", groupName: "Офис <1>", names: ["Ерлан", "Асель"], drawAt }, "ru");
    expect(missing).toBe("<b>Офис &lt;1&gt;</b>: вишлист не готов у Ерлан, Асель. Жеребьёвка 20 декабря в 18:00");
    const needed = texts.event({ kind: "wishlist_needed", groupId: "g", groupName: "Офис", budget: 15000, drawAt }, "en");
    expect(needed).toContain("up to 15 000 ₸");
    expect(texts.event({ kind: "member_joined", groupId: "g", groupName: "Офис", memberName: "Тимур" }, "kk")).toBe("<b>Офис</b>: жаңа қатысушы, Тимур");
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

function initData(signer: TelegramInitData, user: object, authDate = Math.floor(Date.now() / 1000)): string {
  const params = new URLSearchParams({ auth_date: String(authDate), query_id: "AAE", user: JSON.stringify(user) });
  params.set("hash", signer.sign(params));
  return params.toString();
}

describe("mini app init data", () => {
  const signer = new TelegramInitData(TEST_BOT_TOKEN);

  it("accepts data signed with the bot token and reads name and language", () => {
    const raw = initData(signer, { id: 42, first_name: "Айгерім", last_name: "Сапарова", language_code: "kk" });
    expect(signer.verify(raw)).toEqual({ id: 42, name: "Айгерім Сапарова", locale: "kk" });
  });

  it("rejects tampered, foreign and stale data", () => {
    const raw = initData(signer, { id: 42, first_name: "A" });
    expect(signer.verify(raw.replace("42", "43"))).toBeNull();
    expect(new TelegramInitData("999:other").verify(raw)).toBeNull();
    expect(signer.verify(initData(signer, { id: 42 }, Math.floor(Date.now() / 1000) - 2 * 86400))).toBeNull();
    expect(signer.verify("user=%7B%7D")).toBeNull();
  });
});

describe("mini app sign in", () => {
  const signer = new TelegramInitData(TEST_BOT_TOKEN);
  const signIn = (data: string) => new ApiClient(t.app).call("POST", "/auth/telegram", { initData: data });

  it("creates the account once and signs the same person in again", async () => {
    const first = await signIn(initData(signer, { id: 9001, first_name: "Ерлан", language_code: "en" }));
    expect(first.status).toBe(200);
    expect(first.body.user).toMatchObject({ name: "Ерлан", locale: "en", hasTelegram: true });
    expect(first.body.token).toBeTruthy();
    const again = await signIn(initData(signer, { id: 9001, first_name: "Erlan" }));
    expect(again.body.user.id).toBe(first.body.user.id);
  });

  it("opens the email account that already linked this Telegram", async () => {
    const user = await new ApiClient(t.app).register("Bota");
    await t.container.users.linkTelegram(user.id, 9002);
    const { body } = await signIn(initData(signer, { id: 9002, first_name: "Bota" }));
    expect(body.user.id).toBe(user.id);
  });

  it("refuses forged data", async () => {
    const forged = initData(new TelegramInitData("1:fake"), { id: 9003, first_name: "X" });
    expect((await signIn(forged)).status).toBe(401);
  });
});

describe("mini app bot", () => {
  it("sets the menu button and answers with a button that opens the app", async () => {
    const webBot = new TelegramBot(new TelegramApi("token", telegram.fetch), t.container.users, tokens, texts, { error: () => undefined }, "https://santa.example");
    webBot.start();
    webBot.stop();
    expect(telegram.calls).toContain("setChatMenuButton");
    const say = (text: string) => webBot.handle({ update_id: 1, message: { text, from: { id: 5, language_code: "ru" }, chat: { id: 5, type: "private" } } });

    await say("/start");
    expect(telegram.sent.at(-1)).toMatchObject({ text: texts.reply("welcome", "ru"), button: { web_app: { url: "https://santa.example/" } } });
    await say("/start join_ab12cd");
    expect(telegram.sent.at(-1)).toMatchObject({ text: texts.reply("invited", "ru"), button: { web_app: { url: "https://santa.example/join/AB12CD" } } });
  });
});

describe("telegram sign in on the web", () => {
  const person = { id: 4242, first_name: "Асель", last_name: "Ким", language_code: "kk" };
  const loginBot = () => new TelegramBot(new TelegramApi("token", telegram.fetch), t.container.users, tokens, texts, { error: () => undefined }, null, t.container.telegramLogin);
  const press = (bot: TelegramBot, data: string, from = person) =>
    bot.handle({ update_id: 2, callback_query: { id: "cb1", from, data, message: { message_id: 7, chat: { id: from.id } } } });
  const poll = (token: string) => new ApiClient(t.app).call("POST", "/auth/telegram/poll", { token });

  it("signs in after the person confirms the code in the bot", async () => {
    const started = await new ApiClient(t.app).call("POST", "/auth/telegram/start");
    expect(started.status).toBe(200);
    const { token, code, url } = started.body;
    expect(url).toBe(`https://t.me/santa_test_bot?start=login_${token}`);
    expect(code).toMatch(/^\d{4}$/);
    expect((await poll(token)).body).toEqual({ status: "pending" });

    const bot = loginBot();
    await bot.handle({ update_id: 1, message: { text: `/start login_${token}`, from: person, chat: { id: person.id, type: "private" } } });
    const ask = telegram.sent.at(-1)!;
    expect(ask.text).toContain(`<b>${code}</b>`);
    expect(ask.button).toEqual({ text: texts.reply("loginButton", "kk"), callback_data: `login_${token}` });
    expect((await poll(token)).body).toEqual({ status: "pending" });

    await press(bot, `login_${token}`);
    expect(telegram.edits.at(-1)).toEqual({ chatId: person.id, text: texts.reply("loginDone", "kk") });
    const done = await poll(token);
    expect(done.body).toMatchObject({ status: "done", user: { name: "Асель Ким", locale: "kk", hasTelegram: true } });
    const me = new ApiClient(t.app);
    me.token = done.body.token;
    expect((await me.call("GET", "/me")).body.user.id).toBe(done.body.user.id);

    expect((await poll(token)).status).toBe(404);
    await press(bot, `login_${token}`);
    expect(telegram.edits.at(-1)?.text).toBe(texts.reply("loginExpired", "kk"));
  });

  it("opens the email account that linked the same Telegram", async () => {
    const user = await new ApiClient(t.app).register("Asel");
    await t.container.users.linkTelegram(user.id, person.id);
    const { token } = (await new ApiClient(t.app).call("POST", "/auth/telegram/start")).body;
    await press(loginBot(), `login_${token}`);
    expect((await poll(token)).body.user.id).toBe(user.id);
  });

  it("refuses unknown and old login links", async () => {
    let now = Date.now();
    const login = new TelegramLogin(t.db, async () => "santa_test_bot", () => now);
    const { token } = await login.start();
    now += TelegramLogin.TTL_MS + 1000;
    expect(await login.pending(token)).toBeNull();
    expect(await login.confirm(token, person)).toBe(false);
    expect((await poll("not-a-real-login-token")).body.error).toBe("LOGIN_EXPIRED");
    const bot = loginBot();
    await bot.handle({ update_id: 3, message: { text: "/start login_forgedforgedforged", from: person, chat: { id: person.id, type: "private" } } });
    expect(telegram.sent.at(-1)?.text).toBe(texts.reply("loginExpired", "kk"));
  });
});
