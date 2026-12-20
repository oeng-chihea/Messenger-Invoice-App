import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchPosCustomers } from '@/features/customers/api/customers.api';
import type { PosCustomer } from '@/shared/types/customer.types';

const PAGE_LIMIT = 100;
const SEARCH_DEBOUNCE_MS = 300;

function mergeUniqueCustomers(prev: PosCustomer[], next: PosCustomer[]): PosCustomer[] {
  const seen = new Set(prev.map((customer) => customer.psid));
  const merged = [...prev];
  for (const customer of next) {
    if (!seen.has(customer.psid)) { // ! = Is this customer id not in seen yet ? 
      seen.add(customer.psid);
      merged.push(customer);
    }
  }
  return merged;
}

export function usePosCustomers() {
  const [customers, setCustomers] = useState<PosCustomer[]>([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);


  // fetch customer
  const loadFirstPage = useCallback(
    async (mode: 'initial' | 'refresh' | 'search', query: string) => {
      const requestId = ++requestIdRef.current;

      if (mode === 'refresh') setRefreshing(true);
      else if (mode === 'search') setSearching(true);
      else setLoading(true);

      setError(null);
      setLoadMoreError(null);

      try {
        const res = await fetchPosCustomers(1, PAGE_LIMIT, query);
        if (requestId !== requestIdRef.current) return;

        setCustomers(Array.isArray(res.data) ? res.data : []);
        setPage(res.pagination?.page ?? 1);
        setTotalCount(res.pagination?.total ?? 0);
        setHasMore(Boolean(res.pagination?.has_more));
        hasLoadedOnceRef.current = true;
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : 'Unable to load customers');
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setSearching(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    const mode = hasLoadedOnceRef.current ? 'search' : 'initial';
    void loadFirstPage(mode, debouncedSearch);
  }, [debouncedSearch, loadFirstPage]);

  const loadMore = useCallback(async () => {
    if (loading || refreshing || searching || loadingMore || !hasMore) return;

    const requestId = requestIdRef.current;
    const nextPage = page + 1;
    setLoadingMore(true);
    setLoadMoreError(null);

    try {
      const res = await fetchPosCustomers(nextPage, PAGE_LIMIT, debouncedSearch);
      if (requestId !== requestIdRef.current) return;

      const incoming = Array.isArray(res.data) ? res.data : [];
      setCustomers((prev) => mergeUniqueCustomers(prev, incoming));
      setPage(res.pagination?.page ?? nextPage);
      setTotalCount(res.pagination?.total ?? totalCount);
      setHasMore(Boolean(res.pagination?.has_more));
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setLoadMoreError(err instanceof Error ? err.message : 'Failed to load more');
    } finally {
      if (requestId === requestIdRef.current) {
        setLoadingMore(false);
      }
    }
  }, [debouncedSearch, hasMore, loading, loadingMore, page, refreshing, searching, totalCount]);

  return {
    customers,
    totalCount,
    hasMore,
    search,
    setSearch,
    loading,
    searching,
    refreshing,
    loadingMore,
    error,
    loadMoreError,
    reload: () => loadFirstPage('initial', debouncedSearch),
    refresh: () => loadFirstPage('refresh', debouncedSearch),
    loadMore,
  };
}
