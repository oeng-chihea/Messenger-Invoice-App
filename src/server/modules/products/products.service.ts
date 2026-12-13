import { db } from '@/server/db';
import { incomingShipments, products } from '@/server/db/schema';
import type {
  CreateProductInput,
  PosProduct,
  UpdateProductInput,
} from '@/shared/types/product.types';
import { asc, eq, sql } from 'drizzle-orm';

const STAGED_STATUS = 'in_stock';


// get products for POS 
export async function getPosProducts(): Promise<PosProduct[]> {
  const backStoreSubquery = db
    .select({
      productId: incomingShipments.productId,
      backStoreQuantity: sql<number>`COALESCE(SUM(${incomingShipments.quantity}), 0)`.as(
        'back_store_quantity'
      ),
    })
    .from(incomingShipments)
    .where(sql`LOWER(BTRIM(${incomingShipments.status})) = ${STAGED_STATUS}`)
    .groupBy(incomingShipments.productId)
    .as('bs');

  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      name_kh: products.nameKh,
      barcode: products.barcode,
      price: products.price,
      is_available: products.isAvailable,
      stock_quantity: products.stockQuantity,
      discount_percent: products.discountPercent,
      back_store_quantity: sql<number>`COALESCE(${backStoreSubquery.backStoreQuantity}, 0)`,
      image_url: products.imageUrl,
    })
    .from(products)
    .leftJoin(backStoreSubquery, eq(backStoreSubquery.productId, products.id))
    .orderBy(asc(products.name));

  return rows.map((row) => ({
    ...row,
    name_kh: row.name_kh ?? '',
    discount_percent: row.discount_percent ?? '0.00',
    stock_quantity: Number(row.stock_quantity) || 0,
    back_store_quantity: Number(row.back_store_quantity) || 0,
    image_url: row.image_url?.trim() ?? '',
  }));
}
//end



// get product image by id
export async function getProductImage(id: number): Promise<string | null> {
  const [row] = await db
    .select({ imageUrl: products.imageUrl })
    .from(products)
    .where(eq(products.id, id))
    .limit(1);

  return row ? (row.imageUrl ?? '') : null;
}
//end 




// create product
export async function createProduct(input: CreateProductInput): Promise<PosProduct> {
  const stockQuantity =
    typeof input.stock_quantity === 'number' && Number.isFinite(input.stock_quantity)
      ? Math.trunc(input.stock_quantity)
      : 0;

  const discountPercent =
    typeof input.discount_percent === 'number' && Number.isFinite(input.discount_percent)
      ? input.discount_percent
      : 0;

  const [row] = await db
    .insert(products)
    .values({
      name: input.name.trim(),
      nameKh: input.name_kh?.trim() ?? '',
      description: input.description?.trim() ?? '',
      barcode: input.barcode?.trim() || null,
      price: String(input.price),
      imageUrl: input.image_url?.trim() ?? '',
      isAvailable: input.is_available ?? true,
      stockQuantity,
      discountPercent: String(discountPercent),
    })
    .returning();

  return {
    id: row.id,
    name: row.name,
    name_kh: row.nameKh ?? '',
    description: row.description,
    barcode: row.barcode,
    price: row.price,
    image_url: row.imageUrl?.trim() ?? '',
    is_available: row.isAvailable,
    stock_quantity: Number(row.stockQuantity) || 0,
    discount_percent: row.discountPercent ?? '0.00',
    back_store_quantity: 0,
  };
}
//end



// update product by id
export async function updateProduct(
  id: number,
  input: UpdateProductInput
): Promise<PosProduct | null> {
  const stockQuantity =
    typeof input.stock_quantity === 'number' && Number.isFinite(input.stock_quantity)
      ? Math.trunc(input.stock_quantity)
      : 0;

  const discountPercent =
    typeof input.discount_percent === 'number' && Number.isFinite(input.discount_percent)
      ? input.discount_percent
      : 0;

  const [row] = await db
    .update(products)
    .set({
      name: input.name.trim(),
      nameKh: input.name_kh?.trim() ?? '',
      description: input.description?.trim() ?? '',
      barcode: input.barcode?.trim() || null,
      price: String(input.price),
      imageUrl: input.image_url?.trim() ?? '',
      isAvailable: input.is_available ?? true,
      stockQuantity,
      discountPercent: String(discountPercent),
    })
    .where(eq(products.id, id))
    .returning();

  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    name_kh: row.nameKh ?? '',
    description: row.description,
    barcode: row.barcode,
    price: row.price,
    image_url: row.imageUrl?.trim() ?? '',
    is_available: row.isAvailable,
    stock_quantity: Number(row.stockQuantity) || 0,
    discount_percent: row.discountPercent ?? '0.00',
    back_store_quantity: 0,
  };
}
//end

// delete product by id
export async function deleteProduct(id: number): Promise<void> {
  await db.delete(products).where(eq(products.id, id));
}
//end

