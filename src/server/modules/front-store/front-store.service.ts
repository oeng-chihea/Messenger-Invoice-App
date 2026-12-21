import { db } from '@/server/db';
import { incomingShipments, products } from '@/server/db/schema';
import type { FrontStoreItem, SendBackStoreResult } from '@/shared/types/front-store.types';
import { and, asc, eq, gt, sql } from 'drizzle-orm';


const STAGED_STATUS = 'in_stock';

export class FrontStoreTransferError extends Error {
    constructor(
        message: string,
        public readonly statusCode: number = 400
    ) {
        super(message);
        this.name = 'FrontStoreTransferError';
    }
}

interface StagedShipmentRow {
    id: number;
    quantity: number;
}

interface TransferAllocation {
    id: number;
    sentQuantity: number;
    remainingQuantity: number;
}

// Compute FIFO allocations across staged (in_stock) incoming_shipments rows
export function planStagedStockTransfer(
    stagedRows: StagedShipmentRow[],
    requestedQuantity?: number
) {
    const validRows = stagedRows.filter(
        (row) => Number.isFinite(row.quantity) && row.quantity > 0
    );

    const availableQuantity = validRows.reduce((sum, row) => sum + row.quantity, 0);

    if (availableQuantity <= 0) {
        throw new FrontStoreTransferError('No staged in-stock items found in Back Store', 400);
    }

    const transferQuantity =
        requestedQuantity === undefined ? availableQuantity : Number(requestedQuantity);

    if (
        !Number.isFinite(transferQuantity) ||
        !Number.isInteger(transferQuantity) ||
        transferQuantity <= 0
    ) {
        throw new FrontStoreTransferError('Quantity must be a positive whole number', 400);
    }

    if (transferQuantity > availableQuantity) {
        throw new FrontStoreTransferError(
            `Cannot send more than ${availableQuantity} units currently in Back Store`,
            400
        );
    }
    
    let remainingToAllocate = transferQuantity;
    const allocations: TransferAllocation[] = [];

    for (const row of validRows) {
        if (remainingToAllocate <= 0) break;

        const sentQuantity = Math.min(row.quantity, remainingToAllocate);
        allocations.push({
            id: row.id,
            sentQuantity,
            remainingQuantity: row.quantity - sentQuantity,
        });
        remainingToAllocate -= sentQuantity;
    }

    return {
        requestedQuantity: transferQuantity,
        availableQuantity,
        remainingQuantity: availableQuantity - transferQuantity,
        allocations,
    };
}


// Get all products with Live Stock + Back Store (in_stock incoming_shipments) quantity


export async function getFrontStoreItems(): Promise<FrontStoreItem[]> {
    const backStoreSubquery = db
        .select({
            productId: incomingShipments.productId,
            backStoreQuantity: sql<number>`COALESCE(SUM(${incomingShipments.quantity}), 0)`.as(
                'back_store_quantity'
            ),
        })
        .from(incomingShipments)
        .where(
            and(
                sql`LOWER(BTRIM(${incomingShipments.status})) = ${STAGED_STATUS}`,
                gt(incomingShipments.quantity, 0)
            )
        )
        .groupBy(incomingShipments.productId)
        .as('bs');

    const rows = await db
        .select({
            id: products.id,
            name: products.name,
            name_kh: products.nameKh,
            description: products.description,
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
        .orderBy(asc(products.stockQuantity), asc(products.name));

    return rows.map((row) => ({
        ...row,
        name_kh: row.name_kh ?? '',
        discount_percent: row.discount_percent ?? '0.00',
        stock_quantity: Number(row.stock_quantity) || 0,
        back_store_quantity: Number(row.back_store_quantity) || 0,
        image_url: row.image_url?.trim() ?? '',
    }));
}

// Atomically move staged Back Store stock (in_stock) into Live POS product stock (FIFO)
export async function sendStagedStockToPos(
    productId: number,
    requestedQuantity?: number
): Promise<SendBackStoreResult> {
    return db.transaction(async (tx) => {
        const stagedRows = await tx
            .select({
                id: incomingShipments.id,
                quantity: incomingShipments.quantity,
            })
            .from(incomingShipments)
            .where(
                and(
                    eq(incomingShipments.productId, productId),
                    sql`LOWER(BTRIM(${incomingShipments.status})) = ${STAGED_STATUS}`,
                    gt(incomingShipments.quantity, 0)
                )
            )
            .orderBy(sql`${incomingShipments.createdAt} ASC NULLS LAST`, asc(incomingShipments.id))
            .for('update');

       const plan = planStagedStockTransfer(stagedRows, requestedQuantity);
       
        const [updatedProduct] = await tx
            .update(products)
            .set({
                stockQuantity: sql`${products.stockQuantity} + ${plan.requestedQuantity}`,
            })
            .where(eq(products.id, productId))
            .returning();
        
        
        if (!updatedProduct) {
            throw new FrontStoreTransferError('Product not found', 404);
        }

        for (const allocation of plan.allocations) {
            if (allocation.remainingQuantity > 0) {
                await tx
                    .update(incomingShipments)
                    .set({ quantity: allocation.remainingQuantity })
                    .where(eq(incomingShipments.id, allocation.id));
            } else {
                await tx
                    .delete(incomingShipments)
                    .where(eq(incomingShipments.id, allocation.id));
            }
        }

        const product: FrontStoreItem = {
            id: updatedProduct.id,
            name: updatedProduct.name,
            name_kh: updatedProduct.nameKh ?? '',
            description: updatedProduct.description,
            barcode: updatedProduct.barcode,
            price: updatedProduct.price,
            image_url: updatedProduct.imageUrl?.trim() ?? '',
            is_available: updatedProduct.isAvailable,
            stock_quantity: Number(updatedProduct.stockQuantity) || 0,
            discount_percent: updatedProduct.discountPercent ?? '0.00',
            back_store_quantity: plan.remainingQuantity,
        };

        const message =
            plan.remainingQuantity > 0
                ? `Added ${plan.requestedQuantity} units to product stock. ${plan.remainingQuantity} units remain in Back Store.`
                : `Added ${plan.requestedQuantity} units to product stock. Back Store is now empty for this product.`;

        return {
            product,
            addedQuantity: plan.requestedQuantity,
            remainingQuantity: plan.remainingQuantity,  
            message,
        };
    });
}

export async function adjustProductLiveStock(
    productId: number,
    stockQuantity: number
): Promise<FrontStoreItem | null> {
    const [updated] = await db
        .update(products)
        .set({ stockQuantity })
        .where(eq(products.id, productId))
        .returning();

    if (!updated) return null;

    const [backStoreRow] = await db
        .select({
            backStoreQuantity: sql<number>`COALESCE(SUM(${incomingShipments.quantity}), 0)`,
        })
        .from(incomingShipments)
        .where(
            and(
                eq(incomingShipments.productId, productId),
                sql`LOWER(BTRIM(${incomingShipments.status})) = ${STAGED_STATUS}`,
                gt(incomingShipments.quantity, 0)
            )
        );

    return {
        id: updated.id,
        name: updated.name,
        name_kh: updated.nameKh ?? '',
        description: updated.description,
        barcode: updated.barcode,
        price: updated.price,
        image_url: updated.imageUrl?.trim() ?? '',
        is_available: updated.isAvailable,
        stock_quantity: Number(updated.stockQuantity) || 0,
        discount_percent: updated.discountPercent ?? '0.00',
        back_store_quantity: Number(backStoreRow?.backStoreQuantity) || 0,
    };
}



        
        
       
       
        
        





    
    
    
    
    
    
    



    
    
     
    
    