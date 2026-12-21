import type { PosProduct } from './product.types';

export type FrontStoreItem = PosProduct;

export interface SendBackStoreInput {
    quantity?: number;
}

export interface SendBackStoreResult {
    product: FrontStoreItem;
    addedQuantity: number;
    remainingQuantity: number;
    message: string;
}

export interface AdjustLiveStockInput {
    stock_quantity: number;
}