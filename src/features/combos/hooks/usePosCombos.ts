import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchPosCombos } from '@/features/combos/api/combos.api';
import type { PosCombo } from '@/shared/types/combo.types';

export function usePosCombos() {
  const [combos, setCombos] = useState<PosCombo[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const res = await fetchPosCombos();
      setCombos(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load combos');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const filteredCombos = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return combos;

    return combos.filter((combo) => {
      return (
        combo.name.toLowerCase().includes(query) ||
        combo.name_kh.toLowerCase().includes(query) ||
        combo.items.some((item) => (item.product_name ?? '').toLowerCase().includes(query))
      );
    });
  }, [combos, search]);

  const updateCombo = useCallback((updated: PosCombo) => {
    setCombos((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  }, []);

  const removeCombo = useCallback((id: number) => {
    setCombos((prev) => prev.filter((item) => item.id !== id));
  }, []);

  return {
    combos: filteredCombos,
    totalCount: combos.length,
    search,
    setSearch,
    loading,
    refreshing,
    error,
    reload: () => load(false),
    refresh: () => load(true),
    updateCombo,
    removeCombo,
  };
}
