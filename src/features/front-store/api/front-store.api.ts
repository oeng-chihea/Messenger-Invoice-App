import { apiFetch } from '@/shared/api/client';
import type {
    AdjustLiveStockInput,
    FrontStoreItem,
    SendBackStoreInput,
} from '@/shared/types/front-store.types';

export interface FrontStoreListResponse {
    success: boolean;
    data: FrontStoreItem[];
}

export interface SendBackStoreResponse {
    success: boolean;
    message: string;
    data: FrontStoreItem;
    addedQuantity: number;
    remainingQuantity: number;
}

export interface AdjustLiveStockResponse {
    success: boolean;
    data: FrontStoreItem;
}

// Get all products with Live Stock + Back Store (in_stock) quantity
export function fetchFrontStoreItems() {
    return apiFetch<FrontStoreListResponse>('/api/pos/front-store/get');
}

// Move Back Store (in_stock) quantity into Live POS stock (FIFO)
export function sendBackStoreStock(productId: number, payload: SendBackStoreInput = {}) {
    return apiFetch<SendBackStoreResponse>(`/api/pos/front-store/${productId}/send`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
}

// Quick adjust Live POS stock_quantity for a product
export function adjustLiveStock(productId: number, payload: AdjustLiveStockInput) {
    return apiFetch<AdjustLiveStockResponse>(`/api/pos/front-store/${productId}/stock`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
}