import { sql } from "drizzle-orm";
import {
  bigint,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().default(sql`gen_random_uuid()`);
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const groupStatus = pgEnum("group_status", ["open", "drawn", "revealed"]);
export const chatSide = pgEnum("chat_side", ["giver", "receiver"]);
export const locale = pgEnum("locale", ["ru", "kk", "en"]);
export const revealMode = pgEnum("reveal_mode", ["exchange", "manual", "never"]);

export const users = pgTable("users", {
  id: id(),
  email: text("email").unique(),
  passwordHash: text("password_hash"),
  telegramId: bigint("telegram_id", { mode: "number" }).unique(),
  name: text("name").notNull(),
  avatar: text("avatar"),
  santaAvatar: text("santa_avatar").notNull().default("moroz"),
  locale: locale("locale").notNull().default("ru"),
  createdAt: createdAt(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

export const groups = pgTable("groups", {
  id: id(),
  name: text("name").notNull(),
  budget: integer("budget").notNull(),
  drawAt: timestamp("draw_at", { withTimezone: true }).notNull(),
  exchangeAt: timestamp("exchange_at", { withTimezone: true }).notNull(),
  inviteCode: text("invite_code").notNull().unique(),
  ownerId: uuid("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: groupStatus("status").notNull().default("open"),
  reveal: revealMode("reveal").notNull().default("exchange"),
  exchangeRemindedAt: timestamp("exchange_reminded_at", { withTimezone: true }),
  wishlistRemindedAt: timestamp("wishlist_reminded_at", { withTimezone: true }),
  buyRemindedAt: timestamp("buy_reminded_at", { withTimezone: true }),
  receiveRemindedAt: timestamp("receive_reminded_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const memberships = pgTable(
  "memberships",
  {
    groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    dontGive: text("dont_give"),
    sizes: text("sizes"),
    letter: text("letter"),
    joinedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.userId] })],
);

export const exclusions = pgTable(
  "exclusions",
  {
    id: id(),
    groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
    userA: uuid("user_a").notNull().references(() => users.id, { onDelete: "cascade" }),
    userB: uuid("user_b").notNull().references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("exclusions_pair").on(t.groupId, t.userA, t.userB)],
);

export const assignments = pgTable(
  "assignments",
  {
    id: id(),
    groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
    giverId: uuid("giver_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    receiverId: uuid("receiver_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    boughtAt: timestamp("bought_at", { withTimezone: true }),
    receivedAt: timestamp("received_at", { withTimezone: true }),
    thanks: text("thanks"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("assignments_giver").on(t.groupId, t.giverId),
    uniqueIndex("assignments_receiver").on(t.groupId, t.receiverId),
  ],
);

export const wishlistItems = pgTable(
  "wishlist_items",
  {
    id: id(),
    groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    note: text("note"),
    url: text("url"),
    store: text("store"),
    price: integer("price"),
    imageUrl: text("image_url"),
    createdAt: createdAt(),
  },
  (t) => [index("wishlist_owner").on(t.groupId, t.userId)],
);

export const messages = pgTable(
  "messages",
  {
    id: id(),
    assignmentId: uuid("assignment_id").notNull().references(() => assignments.id, { onDelete: "cascade" }),
    side: chatSide("side").notNull(),
    body: text("body").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("messages_thread").on(t.assignmentId, t.createdAt)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    groupId: uuid("group_id").references(() => groups.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    params: jsonb("params").$type<Record<string, unknown>>().notNull().default({}),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user").on(t.userId, t.createdAt)],
);

export const telegramLogins = pgTable("telegram_logins", {
  id: text("id").primaryKey(),
  code: text("code").notNull(),
  telegramId: bigint("telegram_id", { mode: "number" }),
  name: text("name"),
  locale: locale("locale"),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
});
