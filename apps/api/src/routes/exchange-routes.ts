import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Container } from "../container.js";

const params = z.object({ id: z.string().uuid() });
const itemParams = params.extend({ itemId: z.string().uuid() });
const chatParams = params.extend({ with: z.enum(["santa", "recipient"]) });

const item = z.object({
  title: z.string().trim().min(1).max(200),
  note: z.string().trim().max(500).nullish(),
  url: z.string().trim().url().max(1000).nullish(),
  store: z.string().trim().max(60).nullish(),
  price: z.number().int().min(0).max(100_000_000).nullish(),
  imageUrl: z.string().trim().url().max(1000).nullish(),
});

const preferences = z.object({
  dontGive: z.string().trim().max(500).nullish(),
  sizes: z.string().trim().max(200).nullish(),
  letter: z.string().trim().max(600).nullish(),
});

const bought = z.object({ bought: z.boolean() });
const received = z.object({ received: z.boolean(), thanks: z.string().trim().max(500).nullish() });
const productLink = z.object({ url: z.string().trim().min(1).max(1000) });
const message = z.object({ body: z.string().max(2000) });

export function exchangeRoutes(app: FastifyInstance, c: Container): void {
  app.post("/wishlist/preview", async (request) => {
    await c.auth.userId(request);
    return { product: await c.products.read(productLink.parse(request.body).url) };
  });

  app.get("/groups/:id/wishlist", async (request) => {
    const userId = await c.auth.userId(request);
    return c.wishlist.list(params.parse(request.params).id, userId);
  });

  app.post("/groups/:id/wishlist", async (request, reply) => {
    const userId = await c.auth.userId(request);
    return reply.code(201).send({ item: await c.wishlist.add(params.parse(request.params).id, userId, item.parse(request.body)) });
  });

  app.patch("/groups/:id/wishlist/:itemId", async (request) => {
    const userId = await c.auth.userId(request);
    const { id, itemId } = itemParams.parse(request.params);
    return { item: await c.wishlist.update(id, userId, itemId, item.partial().parse(request.body)) };
  });

  app.delete("/groups/:id/wishlist/:itemId", async (request, reply) => {
    const userId = await c.auth.userId(request);
    const { id, itemId } = itemParams.parse(request.params);
    await c.wishlist.remove(id, userId, itemId);
    return reply.code(204).send();
  });

  app.put("/groups/:id/preferences", async (request) => {
    const userId = await c.auth.userId(request);
    return c.wishlist.setPreferences(params.parse(request.params).id, userId, preferences.parse(request.body));
  });

  app.get("/groups/:id/recipient", async (request) => {
    const userId = await c.auth.userId(request);
    return c.exchange.recipient(params.parse(request.params).id, userId);
  });

  app.get("/groups/:id/santa", async (request) => {
    const userId = await c.auth.userId(request);
    return c.exchange.santa(params.parse(request.params).id, userId);
  });

  app.put("/groups/:id/bought", async (request) => {
    const userId = await c.auth.userId(request);
    return c.exchange.setBought(params.parse(request.params).id, userId, bought.parse(request.body).bought);
  });

  app.put("/groups/:id/received", async (request) => {
    const userId = await c.auth.userId(request);
    const body = received.parse(request.body);
    return c.exchange.setReceived(params.parse(request.params).id, userId, body.received, body.thanks);
  });

  app.get("/groups/:id/progress", async (request) => {
    const userId = await c.auth.userId(request);
    return c.exchange.progress(params.parse(request.params).id, userId);
  });

  app.post("/groups/:id/remind", async (request) => {
    const userId = await c.auth.userId(request);
    return c.exchange.remind(params.parse(request.params).id, userId);
  });

  app.post("/groups/:id/reveal", async (request) => {
    const userId = await c.auth.userId(request);
    return c.exchange.openPairs(params.parse(request.params).id, userId);
  });

  app.get("/groups/:id/pairs", async (request) => {
    const userId = await c.auth.userId(request);
    return { pairs: await c.exchange.reveal(params.parse(request.params).id, userId) };
  });

  app.get("/groups/:id/chats", async (request) => {
    const userId = await c.auth.userId(request);
    return { chats: await c.chat.overview(params.parse(request.params).id, userId) };
  });

  app.get("/groups/:id/chat/:with", async (request) => {
    const userId = await c.auth.userId(request);
    const p = chatParams.parse(request.params);
    return { messages: await c.chat.list(p.id, userId, p.with) };
  });

  app.post("/groups/:id/chat/:with", async (request, reply) => {
    const userId = await c.auth.userId(request);
    const p = chatParams.parse(request.params);
    const { message: sent } = await c.chat.send(p.id, userId, p.with, message.parse(request.body).body);
    return reply.code(201).send({ message: sent });
  });
}
