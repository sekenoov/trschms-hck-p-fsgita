import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Nudges } from "../src/notifications/nudges.js";
import { RecordingNotifier } from "../src/notifications/notifier.js";
import { ApiClient } from "./support/client.js";
import { createTestApp, createTestDatabase, type TestApp } from "./support/test-app.js";

let t: TestApp;
const hour = 3_600_000;

beforeAll(async () => {
  t = await createTestApp(await createTestDatabase());
});

afterAll(async () => {
  await t.close();
});

beforeEach(async () => {
  await t.reset();
});

async function groupOf(names: string[], drawIn = 48 * hour, exchangeIn = 20 * 24 * hour) {
  const [owner, ...rest] = await Promise.all(names.map((n) => new ApiClient(t.app).register(n)));
  const { body } = await owner!.call("POST", "/groups", {
    name: "Офис",
    budget: 15000,
    drawAt: new Date(Date.now() + drawIn).toISOString(),
    exchangeAt: new Date(Date.now() + exchangeIn).toISOString(),
  });
  for (const member of rest) await member.call("POST", `/invites/${body.group.inviteCode}/join`);
  return { owner: owner!, members: rest, group: body.group };
}

const readiness = async (viewer: ApiClient, groupId: string) =>
  Object.fromEntries(((await viewer.call("GET", `/groups/${groupId}`)).body.group.memberList as { name: string; wishlistReady: boolean }[]).map((m) => [m.name, m.wishlistReady]));

describe("wishlist budget", () => {
  it("counts a wishlist as ready only with a priced gift within the budget", async () => {
    const { owner, members, group } = await groupOf(["Owner", "NoPrice", "Pricey", "Fits"]);
    const [noPrice, pricey, fits] = members as [ApiClient, ApiClient, ApiClient];
    await noPrice.call("POST", `/groups/${group.id}/wishlist`, { title: "Книга" });
    const over = await pricey.call("POST", `/groups/${group.id}/wishlist`, { title: "Наушники", price: 89000 });
    expect(over.status).toBe(201);
    await fits.call("POST", `/groups/${group.id}/wishlist`, { title: "Кружка", price: 15000 });
    expect(await readiness(owner, group.id)).toEqual({ Owner: false, NoPrice: false, Pricey: false, Fits: true });

    await owner.call("PATCH", `/groups/${group.id}`, { budget: 100000 });
    expect((await readiness(owner, group.id)).Pricey).toBe(true);
  });
});

describe("in-app notifications", () => {
  it("tells the organizer who joined and keeps an unread counter", async () => {
    const { owner } = await groupOf(["Owner", "Aigerim", "Erlan"]);
    const inbox = await owner.call("GET", "/notifications");
    expect(inbox.body.unread).toBe(2);
    expect(inbox.body.items.map((n: { kind: string; params: { memberName: string } }) => [n.kind, n.params.memberName])).toEqual([
      ["member_joined", "Erlan"],
      ["member_joined", "Aigerim"],
    ]);
    expect(inbox.body.items[0].groupName).toBe("Офис");
    expect((await owner.call("POST", "/notifications/read")).status).toBe(204);
    expect((await owner.call("GET", "/notifications")).body.unread).toBe(0);
    expect((await new ApiClient(t.app).call("GET", "/notifications")).status).toBe(401);
  });

  it("lets only the organizer nudge people with an unready wishlist", async () => {
    const { owner, members, group } = await groupOf(["Owner", "Ready", "Empty"]);
    const [ready, empty] = members as [ApiClient, ApiClient];
    await ready.call("POST", `/groups/${group.id}/wishlist`, { title: "Кружка", price: 9000 });
    expect((await empty.call("POST", `/groups/${group.id}/remind-wishlist`)).status).toBe(403);
    expect((await owner.call("POST", `/groups/${group.id}/remind-wishlist`)).body).toEqual({ notified: 1 });
    expect(t.notifier.sent.at(-1)).toMatchObject({ userIds: [empty.id], event: { kind: "wishlist_needed", budget: 15000 } });
    const inbox = await empty.call("GET", "/notifications");
    expect(inbox.body.items[0]).toMatchObject({ kind: "wishlist_needed", read: false, params: { budget: 15000 } });
  });
});

describe("scheduled nudges", () => {
  it("reminds about wishlists a day before the draw, once, and tells the organizer who is missing", async () => {
    const { owner, members, group } = await groupOf(["Owner", "Ready", "Empty"], 20 * hour);
    await members[0]!.call("POST", `/groups/${group.id}/wishlist`, { title: "Кружка", price: 9000 });
    const notifier = new RecordingNotifier();
    const nudges = new Nudges(t.db, notifier);

    expect((await nudges.runDue(new Date(Date.now() - 10 * hour))).wishlists).toBe(0);
    expect((await nudges.runDue()).wishlists).toBe(1);
    expect((await nudges.runDue()).wishlists).toBe(0);
    const [toMembers, toOwner] = notifier.sent;
    expect(toMembers).toMatchObject({ event: { kind: "wishlist_needed" } });
    expect([...toMembers!.userIds].sort()).toEqual([owner.id, members[1]!.id].sort());
    expect(toOwner).toMatchObject({ userIds: [owner.id], event: { kind: "wishlists_missing" } });
    expect(toOwner!.event.kind === "wishlists_missing" && [...toOwner!.event.names].sort()).toEqual(["Empty", "Owner"]);
  });

  it("nudges santas three days before the exchange and receivers after it", async () => {
    const { owner, members, group } = await groupOf(["Owner", "A", "B"], 1 * hour, 50 * hour);
    await owner.call("POST", `/groups/${group.id}/draw`);
    const everyone = [owner, ...members];
    const buyer = everyone[0]!;
    await buyer.call("PUT", `/groups/${group.id}/bought`, { bought: true });
    const notifier = new RecordingNotifier();
    const nudges = new Nudges(t.db, notifier);

    expect(await nudges.runDue()).toMatchObject({ purchases: 1, receipts: 0 });
    expect(notifier.sent[0]).toMatchObject({ event: { kind: "buy_soon" } });
    expect(notifier.sent[0]!.userIds).toHaveLength(2);
    expect(notifier.sent[0]!.userIds).not.toContain(buyer.id);

    const after = new Date(Date.now() + 63 * hour);
    expect((await nudges.runDue(after)).receipts).toBe(1);
    const receivers = notifier.sent.at(-1)!;
    expect(receivers.event.kind).toBe("receive_check");
    expect(receivers.userIds).toHaveLength(1);
    const { body } = await buyer.call("GET", `/groups/${group.id}/recipient`);
    expect(receivers.userIds).toEqual([body.receiver.id]);
    expect((await nudges.runDue(after)).receipts).toBe(0);
  });
});
