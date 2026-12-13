export interface PosProduct {
  id: number;
  name: string;
  name_kh: string;
  description?: string | null;
  barcode: string | null;
  price: string | number;
  is_available: boolean;
  stock_quantity: number;
  discount_percent: string | number;
  back_store_quantity: number;
  image_url: string;
}

export interface CreateProductInput {
  name: string;
  name_kh?: string;
  description?: string;
  barcode?: string | null;
  price: number;
  image_url?: string;
  is_available?: boolean;
  stock_quantity?: number;
  discount_percent?: number;
}

export type UpdateProductInput = CreateProductInput;


