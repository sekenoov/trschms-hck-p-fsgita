import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Container } from "../container.js";
import { AppError } from "../http/app-error.js";
import { PEOPLE_AVATARS, SANTA_AVATARS } from "../users/santa-avatars.js";

const credentials = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(200),
});

const loginPoll = z.object({ token: z.string().min(1).max(100) });
const miniApp = z.object({ initData: z.string().min(1).max(4096) });

const registration = credentials.extend({ name: z.string().trim().min(1).max(60) });

const profilePatch = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  santaAvatar: z.enum(SANTA_AVATARS).optional(),
  avatar: z.enum(PEOPLE_AVATARS).optional(),
  locale: z.enum(["ru", "kk", "en"]).optional(),
});

export function authRoutes(app: FastifyInstance, c: Container): void {
  app.post("/auth/register", async (request, reply) => {
    const { email, password, name } = registration.parse(request.body);
    const user = await c.users.register(email, password, name);
    const token = await c.auth.signIn(reply, user.id);
    return reply.code(201).send({ user, token });
  });

  app.post("/auth/login", async (request, reply) => {
    const { email, password } = credentials.parse(request.body);
    const user = await c.users.login(email, password);
    const token = await c.auth.signIn(reply, user.id);
    return { user, token };
  });

  app.post("/auth/telegram", async (request, reply) => {
    if (!c.telegramAuth) throw AppError.notFound("TELEGRAM_OFF");
    const telegramUser = c.telegramAuth.verify(miniApp.parse(request.body).initData);
    if (!telegramUser) throw AppError.unauthorized();
    const user = await c.users.upsertTelegram(telegramUser.id, telegramUser.name, telegramUser.locale);
    const token = await c.auth.signIn(reply, user.id);
    return { user, token };
  });

  app.post("/auth/telegram/start", async () => {
    if (!c.telegramLogin) throw AppError.notFound("TELEGRAM_OFF");
    return c.telegramLogin.start();
  });

  app.post("/auth/telegram/poll", async (request, reply) => {
    if (!c.telegramLogin) throw AppError.notFound("TELEGRAM_OFF");
    const confirmed = await c.telegramLogin.take(loginPoll.parse(request.body).token);
    if (!confirmed) return { status: "pending" };
    const user = await c.users.upsertTelegram(confirmed.telegramId, confirmed.name, confirmed.locale);
    const token = await c.auth.signIn(reply, user.id);
    return { status: "done", user, token };
  });

  app.post("/auth/logout", async (request, reply) => {
    await c.auth.signOut(request, reply);
    return reply.code(204).send();
  });

  app.get("/me", async (request) => ({ user: await c.users.get(await c.auth.userId(request)) }));

  app.patch("/me", async (request) => {
    const userId = await c.auth.userId(request);
    return { user: await c.users.update(userId, profilePatch.parse(request.body)) };
  });

  app.get("/me/telegram", async (request) => {
    const userId = await c.auth.userId(request);
    if (!c.telegramLinks) throw AppError.notFound("TELEGRAM_OFF");
    return { url: await c.telegramLinks.url(userId) };
  });

  app.delete("/me/telegram", async (request) => ({ user: await c.users.unlinkTelegram(await c.auth.userId(request)) }));

  app.delete("/me", async (request, reply) => {
    const userId = await c.auth.userId(request);
    await c.users.delete(userId);
    await c.auth.signOut(request, reply);
    return reply.code(204).send();
  });
}
