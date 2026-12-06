import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { FastifyInstance } from "fastify";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { buildApp } from "../../src/app.js";
import { Container } from "../../src/container.js";
import type { Database } from "../../src/db/client.js";
import * as schema from "../../src/db/schema.js";
import { RecordingNotifier } from "../../src/notifications/notifier.js";
import { TelegramInitData } from "../../src/telegram/init-data.js";
import { TelegramLogin } from "../../src/telegram/telegram-login.js";

export const TEST_BOT_TOKEN = "123456:test-token";

const ADMIN_URL = process.env.TEST_ADMIN_URL ?? "postgres://santa:santa@localhost:5433/santa";
const TEST_DB = "santa_test";

export async function createTestDatabase(): Promise<string> {
  const admin = new pg.Client({ connectionString: ADMIN_URL });
  await admin.connect();
  const { rowCount } = await admin.query("select 1 from pg_database where datname = $1", [TEST_DB]);
  if (rowCount === 0) await admin.query(`create database ${TEST_DB}`);
  await admin.end();
  const url = ADMIN_URL.replace(/\/[^/]+$/, `/${TEST_DB}`);
  const pool = new pg.Pool({ connectionString: url });
  await migrate(drizzle(pool), { migrationsFolder: fileURLToPath(new URL("../../drizzle", import.meta.url)) });
  await pool.end();
  return url;
}

export interface TestApp {
  app: FastifyInstance;
  db: Database;
  container: Container;
  notifier: RecordingNotifier;
  reset(): Promise<void>;
  close(): Promise<void>;
}

export async function createTestApp(url: string): Promise<TestApp> {
  const pool = new pg.Pool({ connectionString: url });
  const db = drizzle(pool, { schema });
  const notifier = new RecordingNotifier();
  const container = new Container({ db, notifier, secureCookies: false, telegramAuth: new TelegramInitData(TEST_BOT_TOKEN), telegramLogin: new TelegramLogin(db, async () => "santa_test_bot") });
  const app = await buildApp({ db, container, webOrigin: "http://localhost:5173", logger: false });
  return {
    app,
    db,
    container,
    notifier,
    async reset() {
      await db.execute(sql`truncate users, groups, sessions cascade`);
      notifier.sent.length = 0;
    },
    async close() {
      await app.close();
      await pool.end();
    },
  };
}
