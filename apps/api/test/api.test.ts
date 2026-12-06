import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { groups } from "../src/db/schema.js";
import { ExchangeService } from "../src/exchange/exchange-service.js";
import { ApiClient } from "./support/client.js";
import { createTestApp, createTestDatabase, type TestApp } from "./support/test-app.js";

let t: TestApp;

beforeAll(async () => {
  t = await createTestApp(await createTestDatabase());
});

afterAll(async () => {
  await t.close();
});

beforeEach(async () => {
  await t.reset();
});

const client = () => new ApiClient(t.app);

const day = 86_400_000;

async function groupOf(names: string[]) {
  const [owner, ...rest] = await Promise.all(names.map((n) => client().register(n)));
  const { body } = await owner!.call("POST", "/groups", {
    name: "Отдел продаж",
    budget: 15000,
    drawAt: new Date(Date.now() + day).toISOString(),
    exchangeAt: new Date(Date.now() + 20 * day).toISOString(),
  });
  const group = body.group;
  for (const member of rest) {
    const joined = await member.call("POST", `/invites/${group.inviteCode}/join`);
    expect(joined.status).toBe(200);
  }
  return { owner: owner!, members: [owner!, ...rest], group };
}

describe("auth", () => {
  it("registers, signs in and reads the profile", async () => {
    const reg = await client().call("POST", "/auth/register", { email: "Aigerim@Test.kz", password: "snowflake-2026", name: "Айгерім" });
    expect(reg.status).toBe(201);
    expect(reg.raw).not.toContain("password");
    const login = await client().call("POST", "/auth/login", { email: "aigerim@test.kz", password: "snowflake-2026" });
    expect(login.status).toBe(200);
    const me = client();
    me.token = login.body.token;
    const profile = await me.call("GET", "/me");
    expect(profile.body.user.name).toBe("Айгерім");
  });

  it("rejects a wrong password and a taken email", async () => {
    await client().call("POST", "/auth/register", { email: "a@test.kz", password: "snowflake-2026", name: "A" });
    expect((await client().call("POST", "/auth/login", { email: "a@test.kz", password: "wrong-password" })).status).toBe(401);
    expect((await client().call("POST", "/auth/register", { email: "a@test.kz", password: "snowflake-2026", name: "A" })).status).toBe(409);
  });

  it("lets the web app call every method across origins", async () => {
    for (const method of ["PUT", "PATCH", "DELETE"]) {
      const preflight = await t.app.inject({
        method: "OPTIONS",
        url: "/me",
        headers: { origin: "http://localhost:5173", "access-control-request-method": method },
      });
      expect(preflight.headers["access-control-allow-methods"]).toContain(method);
    }
  });

  it("answers a broken request with 400, not 500", async () => {
    const res = await t.app.inject({ method: "POST", url: "/auth/login", headers: { "content-type": "application/json" }, payload: "{oops" });
    expect(res.statusCode).toBe(400);
  });

  it("needs a session for private routes", async () => {
    expect((await client().call("GET", "/me")).status).toBe(401);
    expect((await client().call("GET", "/groups")).status).toBe(401);
  });

  it("lets the user pick a preset santa avatar only", async () => {
    const me = await client().register("Даурен");
    const patched = await me.call("PATCH", "/me", { santaAvatar: "mitten" });
    expect(patched.raw).toContain("mitten");
    expect((await me.call("PATCH", "/me", { santaAvatar: "https://evil.example/me.jpg" })).status).toBe(400);
    expect((await me.call("PATCH", "/me", { avatar: "irbis" })).body.user.avatar).toBe("irbis");
    expect((await me.call("PATCH", "/me", { avatar: "https://evil.example/me.jpg" })).status).toBe(400);
    expect((await me.call("PATCH", "/me", {})).status).toBe(200);
  });
});

describe("groups", () => {
  it("shows the invite code only to the organizer and hides groups from strangers", async () => {
    const { owner, members, group } = await groupOf(["Owner", "Bota", "Erlan"]);
    expect(group.inviteCode).toHaveLength(6);
    const seen = await members[1]!.call("GET", `/groups/${group.id}`);
    expect(seen.body.group.inviteCode).toBeUndefined();
    expect(seen.body.group.memberList).toHaveLength(3);
    const stranger = await client().register("Stranger");
    expect((await stranger.call("GET", `/groups/${group.id}`)).status).toBe(404);
    expect((await owner.call("GET", "/groups")).body.groups[0].members).toBe(3);
  });

  it("explains an impossible draw instead of failing silently", async () => {
    const { owner, members, group } = await groupOf(["Owner", "Bota", "Erlan"]);
    await owner.call("POST", `/groups/${group.id}/exclusions`, { a: members[0]!.id, b: members[1]!.id });
    const draw = await owner.call("POST", `/groups/${group.id}/draw`);
    expect(draw.status).toBe(422);
    expect(draw.body.error).toBe("DRAW_BLOCKED");
    expect(draw.body.details.receivers).toEqual([members[2]!.id]);
  });

  it("rejects a draw date in the past and lets members reopen their invite after the draw", async () => {
    const owner = await client().register("Owner");
    const past = await owner.call("POST", "/groups", { name: "Old", budget: 1, drawAt: new Date(Date.now() - day).toISOString(), exchangeAt: new Date(Date.now() + day).toISOString() });
    expect(past.body.error).toBe("DRAW_IN_PAST");
    const { members, group } = await groupOf(["A", "B", "C"]);
    await members[0]!.call("POST", `/groups/${group.id}/draw`);
    expect((await members[1]!.call("POST", `/invites/${group.inviteCode}/join`)).status).toBe(200);
  });

  it("closes the group to new members after the draw", async () => {
    const { owner, group } = await groupOf(["Owner", "Bota", "Erlan"]);
    expect((await owner.call("POST", `/groups/${group.id}/draw`)).status).toBe(200);
    const late = await client().register("Late");
    expect((await late.call("POST", `/invites/${group.inviteCode}/join`)).status).toBe(409);
  });

  it("lets only the organizer run the draw", async () => {
    const { members, group } = await groupOf(["Owner", "Bota", "Erlan"]);
    expect((await members[1]!.call("POST", `/groups/${group.id}/draw`)).status).toBe(403);
  });
});

describe("exchange", () => {
  it("runs the whole scenario and keeps pairs secret", async () => {
    const { owner, members, group } = await groupOf(["Owner", "Aigerim", "Bota", "Erlan", "Dana"]);
    for (const m of members) {
      await m.call("POST", `/groups/${group.id}/wishlist`, { title: `Подарок для ${m.user!.name}`, url: "https://kaspi.kz/shop/p/1", price: 7490 });
      await m.call("PUT", `/groups/${group.id}/preferences`, { dontGive: "свечи", sizes: "M", letter: "Дорогой Санта, люблю чай" });
    }
    expect((await owner.call("POST", `/groups/${group.id}/draw`)).body.participants).toBe(5);
    expect(t.notifier.sent.at(-1)?.event.kind).toBe("draw_done");

    const pairs = new Map<string, string>();
    for (const m of members) {
      const r = await m.call("GET", `/groups/${group.id}/recipient`);
      expect(r.status).toBe(200);
      expect(r.body.receiver.id).not.toBe(m.id);
      expect(r.body.wishlist.items[0].title).toBe(`Подарок для ${r.body.receiver.name}`);
      expect(r.body.wishlist.dontGive).toBe("свечи");
      expect(r.body.wishlist.letter).toBe("Дорогой Санта, люблю чай");
      pairs.set(m.id, r.body.receiver.id);
    }
    expect(new Set(pairs.values()).size).toBe(5);

    const giverOf = new Map([...pairs].map(([g, r]) => [r, g]));
    for (const m of members) {
      const santa = await m.call("GET", `/groups/${group.id}/santa`);
      expect(santa.status).toBe(200);
      const giverId = giverOf.get(m.id)!;
      const giverName = members.find((x) => x.id === giverId)!.user!.name;
      expect(santa.raw).not.toContain(giverId);
      expect(santa.raw).not.toContain(giverName);
    }

    for (const viewer of members) {
      for (const url of [`/groups/${group.id}`, "/groups", `/groups/${group.id}/exclusions`]) {
        const { raw } = await viewer.call("GET", url);
        expect(raw).not.toMatch(/giver|receiver|assignment/i);
      }
    }
    const ownerRecipient = await owner.call("GET", `/groups/${group.id}/recipient`);
    expect(Object.keys(ownerRecipient.body)).toEqual(["receiver", "wishlist", "boughtAt", "receivedAt", "thanks"]);
    expect(ownerRecipient.body.receiver.id).toBe(pairs.get(owner.id));

    const giver = members[1]!;
    const receiverId = pairs.get(giver.id)!;
    const receiver = members.find((m) => m.id === receiverId)!;
    await giver.call("POST", `/groups/${group.id}/chat/recipient`, { body: "Какой объём кружки?" });
    const unread = await receiver.call("GET", `/groups/${group.id}/chats`);
    expect(unread.body.chats.santa).toMatchObject({ unread: 1, last: { mine: false, body: "Какой объём кружки?" } });
    expect(unread.raw).not.toContain(giver.id);
    const inbox = await receiver.call("GET", `/groups/${group.id}/chat/santa`);
    expect(inbox.body.messages).toHaveLength(1);
    expect(inbox.body.messages[0]).toMatchObject({ mine: false, body: "Какой объём кружки?" });
    expect(inbox.raw).not.toContain(giver.id);
    expect(t.notifier.sent.at(-1)).toMatchObject({ userIds: [receiverId], event: { kind: "new_message" } });
    await receiver.call("POST", `/groups/${group.id}/chat/santa`, { body: "350 мл" });
    const outbox = await giver.call("GET", `/groups/${group.id}/chat/recipient`);
    expect(outbox.body.messages.map((m: { mine: boolean }) => m.mine)).toEqual([true, false]);
    expect((await receiver.call("GET", `/groups/${group.id}/chats`)).body.chats.santa.unread).toBe(0);

    await giver.call("PUT", `/groups/${group.id}/bought`, { bought: true });
    await receiver.call("PUT", `/groups/${group.id}/received`, { received: true, thanks: "Спасибо, Санта" });
    const progress = await owner.call("GET", `/groups/${group.id}/progress`);
    expect(progress.body).toEqual({ total: 5, bought: 1, received: 1 });
    expect(progress.raw).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
    expect((await giver.call("GET", `/groups/${group.id}/progress`)).status).toBe(403);

    const remind = await owner.call("POST", `/groups/${group.id}/remind`);
    expect(remind.body.notified).toBe(4);
    expect(t.notifier.sent.at(-1)?.userIds).not.toContain(giver.id);

    expect((await giver.call("GET", `/groups/${group.id}/pairs`)).status).toBe(403);
    expect((await owner.call("POST", `/groups/${group.id}/reveal`)).status).toBe(200);
    const revealed = await giver.call("GET", `/groups/${group.id}/pairs`);
    expect(revealed.body.pairs).toHaveLength(5);
    expect(revealed.body.pairs.find((p: { thanks: string | null }) => p.thanks === "Спасибо, Санта")).toBeTruthy();
  });

  it("lets the organizer decide whether pairs are ever revealed", async () => {
    const { owner, members, group } = await groupOf(["Owner", "Aigerim", "Bota"]);
    expect(group.reveal).toBe("exchange");
    const member = members[1]!;
    expect((await member.call("PUT", `/groups/${group.id}/reveal`, { reveal: "never" })).status).toBe(403);
    expect((await owner.call("PUT", `/groups/${group.id}/reveal`, { reveal: "sometimes" })).status).toBe(400);
    expect((await owner.call("PUT", `/groups/${group.id}/reveal`, { reveal: "never" })).body.group.reveal).toBe("never");
    await owner.call("POST", `/groups/${group.id}/draw`);

    const refused = await owner.call("POST", `/groups/${group.id}/reveal`);
    expect(refused).toMatchObject({ status: 403, body: { error: "REVEAL_OFF" } });
    expect((await member.call("GET", `/groups/${group.id}/pairs`)).status).toBe(403);
    const [row] = await t.db.select().from(groups).where(eq(groups.id, group.id));
    expect(ExchangeService.isRevealed(row!, new Date(Date.now() + 30 * day))).toBe(false);
    expect(ExchangeService.isRevealed({ ...row!, reveal: "exchange" }, new Date(Date.now() + 30 * day))).toBe(true);
    expect(ExchangeService.isRevealed({ ...row!, reveal: "manual" }, new Date(Date.now() + 30 * day))).toBe(false);

    expect((await owner.call("PUT", `/groups/${group.id}/reveal`, { reveal: "manual" })).status).toBe(200);
    expect((await owner.call("POST", `/groups/${group.id}/reveal`)).status).toBe(200);
    expect((await member.call("GET", `/groups/${group.id}/pairs`)).body.pairs).toHaveLength(3);
    expect((await owner.call("PUT", `/groups/${group.id}/reveal`, { reveal: "never" })).status).toBe(409);
  });

  it("lets only the organizer delete the group with everything in it", async () => {
    const { owner, members, group } = await groupOf(["Owner", "Aigerim", "Bota"]);
    const member = members[1]!;
    await member.call("POST", `/groups/${group.id}/wishlist`, { title: "Кружка", price: 5000 });
    await owner.call("POST", `/groups/${group.id}/draw`);
    await owner.call("POST", `/groups/${group.id}/reveal`);
    expect((await member.call("DELETE", `/groups/${group.id}`)).status).toBe(403);
    expect((await owner.call("DELETE", `/groups/${group.id}`)).status).toBe(204);
    expect((await member.call("GET", `/groups/${group.id}`)).status).toBe(404);
    expect((await member.call("GET", "/groups")).body.groups).toHaveLength(0);
    expect((await owner.call("GET", "/notifications")).body.items.every((n: { groupId: string }) => n.groupId !== group.id)).toBe(true);
  });

  it("lets the organizer cancel a draw and run it again", async () => {
    const { owner, members, group } = await groupOf(["Owner", "Aigerim", "Bota"]);
    const member = members[1]!;
    await owner.call("POST", `/groups/${group.id}/draw`);
    await member.call("POST", `/groups/${group.id}/chat/recipient`, { body: "Привет" });
    expect((await member.call("DELETE", `/groups/${group.id}/draw`)).status).toBe(403);
    expect((await owner.call("DELETE", `/groups/${group.id}/draw`)).body).toEqual({ status: "open" });
    expect((await owner.call("GET", `/groups/${group.id}`)).body.group.status).toBe("open");
    expect((await member.call("GET", `/groups/${group.id}/recipient`)).status).toBe(409);
    expect((await owner.call("DELETE", `/groups/${group.id}/draw`)).status).toBe(409);
    expect((await owner.call("POST", `/groups/${group.id}/draw`)).body.participants).toBe(3);
    expect((await member.call("GET", `/groups/${group.id}/chat/recipient`)).body.messages).toHaveLength(0);
  });

  it("keeps the circle closed when someone deletes their account after the draw", async () => {
    const { owner, members, group } = await groupOf(["Owner", "Aigerim", "Bota", "Erlan"]);
    await owner.call("POST", `/groups/${group.id}/draw`);
    const leaving = members[2]!;
    expect((await leaving.call("DELETE", "/me")).status).toBe(204);
    const remaining = members.filter((m) => m !== leaving);
    const receivers = new Set<string>();
    for (const m of remaining) {
      const r = await m.call("GET", `/groups/${group.id}/recipient`);
      if (r.status === 200) {
        expect(r.body.receiver.id).not.toBe(m.id);
        expect(r.body.receiver.id).not.toBe(leaving.id);
        receivers.add(r.body.receiver.id);
      }
    }
    expect(receivers.size).toBeGreaterThanOrEqual(2);
    expect((await leaving.call("GET", "/me")).status).toBe(401);
  });

  it("hands the group to the next member when the organizer deletes the account", async () => {
    const { owner, members, group } = await groupOf(["Owner", "Aigerim", "Bota"]);
    await owner.call("DELETE", "/me");
    const next = await members[1]!.call("GET", `/groups/${group.id}`);
    expect(next.body.group.isOwner).toBe(true);
  });
});
