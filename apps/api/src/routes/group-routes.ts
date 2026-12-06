import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { REVEAL_MODES } from "../groups/group-service.js";
import type { Container } from "../container.js";

const groupInput = z.object({
  name: z.string().trim().min(1).max(80),
  budget: z.number().int().min(0).max(10_000_000),
  drawAt: z.coerce.date(),
  exchangeAt: z.coerce.date(),
  reveal: z.enum(REVEAL_MODES).default("exchange"),
});

const params = z.object({ id: z.string().uuid() });
const revealInput = z.object({ reveal: z.enum(REVEAL_MODES) });
const memberParams = params.extend({ userId: z.string().uuid() });
const exclusionParams = params.extend({ exclusionId: z.string().uuid() });
const code = z.object({ code: z.string().trim().min(4).max(12) });
const pair = z.object({ a: z.string().uuid(), b: z.string().uuid() });

export function groupRoutes(app: FastifyInstance, c: Container): void {
  app.post("/groups", async (request, reply) => {
    const userId = await c.auth.userId(request);
    return reply.code(201).send({ group: await c.groups.create(userId, groupInput.parse(request.body)) });
  });

  app.get("/groups", async (request) => ({ groups: await c.groups.listMine(await c.auth.userId(request)) }));

  app.get("/groups/:id", async (request) => {
    const userId = await c.auth.userId(request);
    return { group: await c.groups.details(params.parse(request.params).id, userId) };
  });

  app.patch("/groups/:id", async (request) => {
    const userId = await c.auth.userId(request);
    const { id } = params.parse(request.params);
    return { group: await c.groups.update(id, userId, groupInput.partial().parse(request.body)) };
  });

  app.post("/groups/:id/remind-wishlist", async (request) => {
    const userId = await c.auth.userId(request);
    return c.groups.remindWishlists(params.parse(request.params).id, userId);
  });

  app.get("/notifications", async (request) => c.inbox.list(await c.auth.userId(request)));

  app.post("/notifications/read", async (request, reply) => {
    await c.inbox.markRead(await c.auth.userId(request));
    return reply.code(204).send();
  });

  app.put("/groups/:id/reveal", async (request) => {
    const userId = await c.auth.userId(request);
    const { reveal } = revealInput.parse(request.body);
    return { group: await c.groups.setReveal(params.parse(request.params).id, userId, reveal) };
  });

  app.get("/invites/:code", async (request) => ({ group: await c.groups.preview(code.parse(request.params).code) }));

  app.post("/invites/:code/join", async (request) => {
    const userId = await c.auth.userId(request);
    return { group: await c.groups.join(code.parse(request.params).code, userId) };
  });

  app.delete("/groups/:id/members/:userId", async (request, reply) => {
    const actorId = await c.auth.userId(request);
    const { id, userId } = memberParams.parse(request.params);
    await c.groups.removeMember(id, actorId, userId);
    return reply.code(204).send();
  });

  app.get("/groups/:id/exclusions", async (request) => {
    const userId = await c.auth.userId(request);
    return { exclusions: await c.groups.listExclusions(params.parse(request.params).id, userId) };
  });

  app.post("/groups/:id/exclusions", async (request, reply) => {
    const userId = await c.auth.userId(request);
    const { a, b } = pair.parse(request.body);
    return reply.code(201).send({ exclusion: await c.groups.addExclusion(params.parse(request.params).id, userId, a, b) });
  });

  app.delete("/groups/:id/exclusions/:exclusionId", async (request, reply) => {
    const userId = await c.auth.userId(request);
    const { id, exclusionId } = exclusionParams.parse(request.params);
    await c.groups.removeExclusion(id, userId, exclusionId);
    return reply.code(204).send();
  });

  app.delete("/groups/:id", async (request, reply) => {
    const userId = await c.auth.userId(request);
    await c.groups.remove(params.parse(request.params).id, userId);
    return reply.code(204).send();
  });

  app.delete("/groups/:id/draw", async (request) => {
    const userId = await c.auth.userId(request);
    return c.draws.cancelByOwner(params.parse(request.params).id, userId);
  });

  app.post("/groups/:id/draw", async (request) => {
    const userId = await c.auth.userId(request);
    return c.draws.runByOwner(params.parse(request.params).id, userId);
  });
}
