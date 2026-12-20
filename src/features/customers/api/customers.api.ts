import { apiFetch } from '@/shared/api/client';
import type { PosCustomersResponse } from '@/shared/types/customer.types';

export function fetchPosCustomers(page = 1, limit = 100, search?: string) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (search?.trim()) params.set('q', search.trim());

  return apiFetch<PosCustomersResponse>(`/api/pos/customers/get?${params}`);
}
