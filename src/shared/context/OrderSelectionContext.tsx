import type { PosCustomer } from '@/shared/types/customer.types';
import type { PosProduct } from '@/shared/types/product.types';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

interface OrderSelectionContextValue {
  selectedProducts: PosProduct[];
  selectedCustomer: PosCustomer | null;
  quantities: Record<number, number>;
  toggleProduct: (product: PosProduct) => void;
  removeProduct: (productId: number) => void;
  updateSelectedProduct: (updated: PosProduct) => void;
  clearProducts: () => void;
  selectCustomer: (customer: PosCustomer) => void;
  clearCustomer: () => void;
}

const OrderSelectionContext = createContext<OrderSelectionContextValue | null>(null);

export function OrderSelectionProvider({ children }: { children: ReactNode }) {
  const [selectedProducts, setSelectedProducts] = useState<PosProduct[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<PosCustomer | null>(null);
  const [quantities, setQuantities] = useState<Record<number, number>>({});

  const toggleProduct = useCallback((product: PosProduct) => {
    if ((Number(product.stock_quantity) || 0) <= 0) return;
    setSelectedProducts((prev) =>
      prev.some((item) => item.id === product.id)
        ? prev.filter((item) => item.id !== product.id)
        : [...prev, product]
    );
  }, []);

  const removeProduct = useCallback((productId: number) => {
    setSelectedProducts((prev) => prev.filter((item) => item.id !== productId));
  }, []);

  const updateSelectedProduct = useCallback((updated: PosProduct) => {
    setSelectedProducts((prev) =>
      prev.map((item) =>
        item.id === updated.id
          ? { ...updated, back_store_quantity: item.back_store_quantity }
          : item
      )
    );
  }, []);

  const clearProducts = useCallback(() => {
    setSelectedProducts([]);
  }, []);

  const selectCustomer = useCallback((customer: PosCustomer) => {
    setSelectedCustomer((prev) => (prev?.psid === customer.psid ? null : customer));
  }, []);

  const clearCustomer = useCallback(() => {
    setSelectedCustomer(null);
  }, []);
  
  
  const setProductQuantity = useCallback((productId: number, qty: number) => {
    const safeQty = Math.max(1, Math.trunc(qty));
    setQuantities((prev) => ({ ...prev, [productId]: safeQty }));
  }, []);
  

  return (
    <OrderSelectionContext.Provider
      value={{
        selectedProducts,
        selectedCustomer,
        quantities,
        toggleProduct,
        removeProduct,
        updateSelectedProduct,
        clearProducts,
        selectCustomer,
        clearCustomer,
      }}>
      {children}
    </OrderSelectionContext.Provider>
  );
}

export function useOrderSelection() {
  const ctx = useContext(OrderSelectionContext);
  if (!ctx) {
    throw new Error('useOrderSelection must be used inside OrderSelectionProvider');
  }
  return ctx;
}
