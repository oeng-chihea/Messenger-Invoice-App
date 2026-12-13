import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';
import { products } from './product.schema';

export const comboPackages = pgTable('combo_packages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  nameKh: text('name_kh'),
  note: text('note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

export const comboPackageItems = pgTable('combo_package_items', {
  id: serial('id').primaryKey(),
  comboPackageId: integer('combo_id')
    .notNull()
    .references(() => comboPackages.id, { onDelete: 'cascade' }),
  productId: integer('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  quantity: integer('quantity').notNull().default(1),
});
