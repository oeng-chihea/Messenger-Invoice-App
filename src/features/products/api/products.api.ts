import { apiFetch } from '@/shared/api/client';
import type {
  CreateProductInput,
  PosProduct,
  UpdateProductInput,
} from '@/shared/types/product.types';

interface PosProductsResponse {
  success: boolean;
  data: PosProduct[];
}

interface CreateProductResponse {
  success: boolean;
  data: PosProduct;
}

interface UpdateProductResponse {
  success: boolean;
  data: PosProduct;
}

interface DeleteProductResponse {
  success: boolean;
  message: string;
}

// Get all products from POS API
export function fetchPosProducts() {
  return apiFetch<PosProductsResponse>('/api/pos/products/get');
}

// Create a new product via POS API
export function createPosProduct(payload: CreateProductInput) {
  return apiFetch<CreateProductResponse>('/api/pos/products/create', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Update a product by ID
export function updatePosProduct(id: number, payload: UpdateProductInput) {
  return apiFetch<UpdateProductResponse>(`/api/pos/products/${id}/update`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Delete a product by ID
export function deletePosProduct(id: number) {
  return apiFetch<DeleteProductResponse>(`/api/pos/products/${id}/delete`, {
    method: 'DELETE',
  });
}
