import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import Fastify, { type FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { ZodError } from "zod";
import type { Container } from "./container.js";
import type { Database } from "./db/client.js";
import { AppError } from "./http/app-error.js";
import { authRoutes } from "./routes/auth-routes.js";
import { exchangeRoutes } from "./routes/exchange-routes.js";
import { groupRoutes } from "./routes/group-routes.js";

export interface AppOptions {
  db: Database;
  container: Container;
  webOrigin: string;
  logger: boolean;
}

export async function buildApp({ db, container, webOrigin, logger }: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger, trustProxy: true });

  await app.register(cors, { origin: webOrigin.split(","), credentials: true, methods: ["GET", "POST", "PUT", "PATCH", "DELETE"] });
  await app.register(cookie);

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.status).send({ error: error.code, details: error.details });
    }
    if (error instanceof ZodError) {
      return reply.code(400).send({ error: "VALIDATION", details: error.issues.map((i) => ({ path: i.path, code: i.code })) });
    }
    const status = (error as { statusCode?: number }).statusCode ?? 500;
    if (status >= 400 && status < 500) return reply.code(status).send({ error: "BAD_REQUEST" });
    request.log.error(error);
    return reply.code(500).send({ error: "INTERNAL" });
  });

  app.get("/health", async () => {
    await db.execute(sql`select 1`);
    return { ok: true };
  });

  authRoutes(app, container);
  groupRoutes(app, container);
  exchangeRoutes(app, container);

  return app;
}
