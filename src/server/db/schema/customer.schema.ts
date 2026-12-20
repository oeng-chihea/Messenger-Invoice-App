import { pgTable, timestamp, varchar } from 'drizzle-orm/pg-core';

export const customers = pgTable('customers', {
  psid: varchar('psid', { length: 100 }).primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  pageId: varchar('page_id', { length: 50 }),
  createdAt: timestamp('created_at').defaultNow(),
  lastMessageAt: timestamp('last_message_at'),
});

export type CustomerRow = typeof customers.$inferSelect;
