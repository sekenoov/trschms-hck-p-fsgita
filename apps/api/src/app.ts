import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import Fastify, { type FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { config } from "./config.js";
import { db } from "./db/client.js";

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: config.NODE_ENV !== "test" });

  await app.register(cors, { origin: config.WEB_ORIGIN, credentials: true });
  await app.register(cookie);

  app.get("/health", async () => {
    await db.execute(sql`select 1`);
    return { ok: true };
  });

  return app;
}
