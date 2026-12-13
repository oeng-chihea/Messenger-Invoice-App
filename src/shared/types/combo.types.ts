export interface ComboItemInput {
  product_id: number;
  quantity: number;
}

export interface SaveComboInput {
  name: string;
  name_kh?: string;
  note?: string;
  items: ComboItemInput[];
}

export interface ComboItem {
  product_id: number;
  quantity: number;
  product_name?: string;
  product_name_kh?: string;
  price?: string | number;
  stock_quantity?: number;
}

export interface PosCombo {
  id: number;
  name: string;
  name_kh: string;
  note?: string;
  items: ComboItem[];
  created_at: string | null;
}
