import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchPosProducts } from '@/features/products/api/products.api';
import type { PosProduct } from '@/shared/types/product.types';

const productRefreshListeners = new Set<() => void>();

export function notifyProductsUpdated() {
  productRefreshListeners.forEach((listener) => listener());
}

export function usePosProducts() {
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const res = await fetchPosProducts();
      setProducts(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load products');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    const handleRefresh = () => {
      void load(true);
    };
    productRefreshListeners.add(handleRefresh);
    return () => {
      productRefreshListeners.delete(handleRefresh);
    };
  }, [load]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return products;

    return products.filter((item) => {
      return (
        item.name.toLowerCase().includes(query) ||
        (item.name_kh ?? '').toLowerCase().includes(query) ||
        (item.barcode ?? '').toLowerCase().includes(query)
      );
    });
  }, [products, search]);

  const updateProduct = useCallback((updated: PosProduct) => {
    setProducts((prev) =>
      prev.map((item) =>
        item.id === updated.id
          ? { ...updated, back_store_quantity: item.back_store_quantity }
          : item
      )
    );
  }, []);

  const removeProduct = useCallback((id: number) => {
    setProducts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  return {
    products: filteredProducts,
    totalCount: products.length,
    search,
    setSearch,
    loading,
    refreshing,
    error,
    reload: () => load(false),
    refresh: () => load(true),
    updateProduct,
    removeProduct,
  };
}
