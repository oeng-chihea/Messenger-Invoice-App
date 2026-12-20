import { db } from '@/server/db';
import { comboPackageItems, comboPackages, products } from '@/server/db/schema';
import type { ComboItem, PosCombo, SaveComboInput } from '@/shared/types/combo.types';
import { asc, desc, eq } from 'drizzle-orm';

// get all combos with their products
export async function getPosCombos(): Promise<PosCombo[]> {
  const comboRows = await db
    .select()
    .from(comboPackages)
    .orderBy(desc(comboPackages.createdAt));

  if (comboRows.length === 0) return [];

  const itemRows = await db
    .select({
      combo_id: comboPackageItems.comboPackageId,
      product_id: comboPackageItems.productId,
      quantity: comboPackageItems.quantity,
      product_name: products.name,
      product_name_kh: products.nameKh,
      price: products.price,
      stock_quantity: products.stockQuantity,
    })
    .from(comboPackageItems)
    .innerJoin(products, eq(products.id, comboPackageItems.productId))
    .orderBy(asc(comboPackageItems.id));

  const itemsByCombo = new Map<number, ComboItem[]>();
  for (const row of itemRows) {
    const list = itemsByCombo.get(row.combo_id) ?? [];
    list.push({
      product_id: row.product_id,
      quantity: row.quantity,
      product_name: row.product_name,
      product_name_kh: row.product_name_kh ?? '',
      price: row.price,
      stock_quantity: Number(row.stock_quantity) || 0,
    });
    itemsByCombo.set(row.combo_id, list);
  }

  return comboRows.map((c) => ({
    id: c.id,
    name: c.name,
    name_kh: c.nameKh ?? '',
    note: c.note ?? '',
    items: itemsByCombo.get(c.id) ?? [],
    created_at: c.createdAt ? c.createdAt.toISOString() : null,
  }));
}
//end

// create combo + its items
export async function createCombo(input: SaveComboInput): Promise<{ id: number }> {
  return db.transaction(async (tx) => {
    const [combo] = await tx
      .insert(comboPackages)
      .values({
        name: input.name.trim(),
        nameKh: input.name_kh?.trim() || null,
        note: input.note?.trim() || null,
      })
      .returning({ id: comboPackages.id });

    await tx.insert(comboPackageItems).values(
      input.items.map((item) => ({
        comboPackageId: combo.id,
        productId: Number(item.product_id),
        quantity: Math.max(1, Math.trunc(Number(item.quantity) || 1)),
      }))
    );

    return { id: combo.id };
  });
}
//end

// update combo + replace its items by combo_id
export async function updateCombo(
  id: number,
  input: SaveComboInput
): Promise<PosCombo | null> {
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(comboPackages)
      .set({
        name: input.name.trim(),
        nameKh: input.name_kh?.trim() || null,
        updatedAt: new Date(),
      })
      .where(eq(comboPackages.id, id))
      .returning({
        id: comboPackages.id,
        name: comboPackages.name,
        nameKh: comboPackages.nameKh,
        createdAt: comboPackages.createdAt,
      });

    if (!updated) return null;

    await tx
      .delete(comboPackageItems)
      .where(eq(comboPackageItems.comboPackageId, id));

    await tx.insert(comboPackageItems).values(
      input.items.map((item) => ({
        comboPackageId: id,
        productId: Number(item.product_id),
        quantity: Math.max(1, Math.trunc(Number(item.quantity) || 1)),
      }))
    );

    const itemRows = await tx
      .select({
        product_id: comboPackageItems.productId,
        quantity: comboPackageItems.quantity,
        product_name: products.name,
        product_name_kh: products.nameKh,
        price: products.price,
        stock_quantity: products.stockQuantity,
      })
      .from(comboPackageItems)
      .innerJoin(products, eq(products.id, comboPackageItems.productId))
      .where(eq(comboPackageItems.comboPackageId, id))
      .orderBy(asc(comboPackageItems.id));

    return {
      id: updated.id,
      name: updated.name,
      name_kh: updated.nameKh ?? '',
      items: itemRows.map((row) => ({
        product_id: row.product_id,
        quantity: row.quantity,
        product_name: row.product_name,
        product_name_kh: row.product_name_kh ?? '',
        price: row.price,
        stock_quantity: Number(row.stock_quantity) || 0,
      })),
      created_at: updated.createdAt ? updated.createdAt.toISOString() : null,
    };
  });
}
//end

// delete combo + its items
export async function deleteCombo(id: number): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.delete(comboPackageItems).where(eq(comboPackageItems.comboPackageId, id));

    const deleted = await tx
      .delete(comboPackages)
      .where(eq(comboPackages.id, id))
      .returning({ id: comboPackages.id });

    return deleted.length > 0;
  });
}
//end

