import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  adjustLiveStock,
  fetchFrontStoreItems,
  sendBackStoreStock,
} from '@/features/front-store/api/front-store.api';
import { notifyProductsUpdated } from '@/features/products/hooks/usePosProducts';
import type { FrontStoreItem } from '@/shared/types/front-store.types';

export type FrontStoreFilter = 'all' | 'out' | 'low' | 'back-store';
export type FrontStoreSort = 'stock-asc' | 'stock-desc' | 'name-asc';

export function useFrontStoreOverview() {
  const [rawProducts, setRawProducts] = useState<FrontStoreItem[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FrontStoreFilter>('all');
  const [sortBy, setSortBy] = useState<FrontStoreSort>('stock-asc');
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
      const res = await fetchFrontStoreItems();
      setRawProducts(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load stock overview');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const updateProductInState = useCallback((updated: FrontStoreItem) => {
    setRawProducts((prev) =>
      prev.map((product) => (product.id === updated.id ? updated : product))
    );
  }, []);

  const sendToPos = useCallback(
    async (productId: number, quantity: number) => {
      const res = await sendBackStoreStock(productId, { quantity });
      updateProductInState(res.data);
      notifyProductsUpdated();
      return res;
    },
    [updateProductInState]
  );

  const updateLiveStock = useCallback(
    async (productId: number, stockQuantity: number) => {
      const res = await adjustLiveStock(productId, { stock_quantity: stockQuantity });
      updateProductInState(res.data);
      notifyProductsUpdated();
      return res;
    },
    [updateProductInState]
  );

  const counts = useMemo(() => {
    let outCount = 0;
    let lowCount = 0;
    let readyToSendCount = 0;

    for (const product of rawProducts) {
      if (product.stock_quantity <= 0) outCount += 1;
      else if (product.stock_quantity <= 5) lowCount += 1;
      if (product.back_store_quantity > 0) readyToSendCount += 1;
    }

    return {
      totalCount: rawProducts.length,
      outCount,
      lowCount,
      readyToSendCount,
    };
  }, [rawProducts]);

  const products = useMemo(() => {
    const q = search.trim().toLowerCase();

    let list = rawProducts;

    if (filter === 'out') {
      list = list.filter((product) => product.stock_quantity <= 0);
    } else if (filter === 'low') {
      list = list.filter((product) => product.stock_quantity > 0 && product.stock_quantity <= 5);
    } else if (filter === 'back-store') {
      list = list.filter((product) => product.back_store_quantity > 0);
    }

    if (q) {
      list = list.filter(
        (product) =>
          product.name.toLowerCase().includes(q) ||
          (product.name_kh ?? '').toLowerCase().includes(q) ||
          (product.barcode ?? '').toLowerCase().includes(q)
      );
    }

    const sorted = [...list];
    if (sortBy === 'stock-asc') {
      sorted.sort((a, b) => a.stock_quantity - b.stock_quantity || a.name.localeCompare(b.name));
    } else if (sortBy === 'stock-desc') {
      sorted.sort((a, b) => b.stock_quantity - a.stock_quantity || a.name.localeCompare(b.name));
    } else {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    }

    return sorted;
  }, [rawProducts, search, filter, sortBy]);

  return {
    products,
    ...counts,
    search,
    setSearch,
    filter,
    setFilter,
    sortBy,
    setSortBy,
    loading,
    refreshing,
    error,
    reload: () => load(false),
    refresh: () => load(true),
    sendToPos,
    updateLiveStock,
  };
}
