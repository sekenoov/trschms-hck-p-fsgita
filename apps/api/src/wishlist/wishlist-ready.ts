import { sql, type AnyColumn, type SQL } from "drizzle-orm";

export const wishlistReady = (groupId: AnyColumn | SQL | string, userId: AnyColumn | SQL | string) =>
  sql<boolean>`exists (select 1 from wishlist_items w join groups g on g.id = w.group_id where w.group_id = ${groupId} and w.user_id = ${userId} and w.price is not null and w.price <= g.budget)`;
