import {
  boolean,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  nameKh: varchar('name_kh', { length: 255 }),
  description: text('description'),
  barcode: varchar('barcode', { length: 64 }),
  price: numeric('price', { precision: 12, scale: 2 }).notNull(),
  imageUrl: text('image_url'),
  isAvailable: boolean('is_available').notNull().default(true),
  stockQuantity: integer('stock_quantity').notNull().default(0),
  discountPercent: numeric('discount_percent', { precision: 5, scale: 2 }).default('0'),
});

export const incomingShipments = pgTable('incoming_shipments', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  quantity: integer('quantity').notNull(),
  status: varchar('status', { length: 32 }).notNull().default('on_the_way'),
  expectedDate: timestamp('expected_date'),
  supplier: text('supplier'),
  note: text('note'),
  batchId: varchar('batch_id', { length: 64 }),
  source: varchar('source', { length: 32 }).notNull().default('incoming'),
  arrivalVersion: integer('arrival_version'),
  createdAt: timestamp('created_at').defaultNow(),
});

export type ProductRow = typeof products.$inferSelect;
export type IncomingShipmentRow = typeof incomingShipments.$inferSelect;
