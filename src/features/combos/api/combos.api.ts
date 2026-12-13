import { apiFetch } from '@/shared/api/client';
import type { PosCombo, SaveComboInput } from '@/shared/types/combo.types';

export function fetchPosCombos() {
  return apiFetch<{ success: boolean; data: PosCombo[] }>('/api/pos/combos/get');
}

export function createPosCombo(payload: SaveComboInput) {
  return apiFetch<{ success: boolean; data: { id: number } }>('/api/pos/combos/create', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function editPosCombo(id: number, payload: SaveComboInput) {
  return apiFetch<{ success: boolean; data: PosCombo }>(`/api/pos/combos/${id}/edit`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deletePosCombo(id: number) {
  return apiFetch<{ success: boolean; message: string }>(`/api/pos/combos/${id}/delete`, {
    method: 'DELETE',
  });
}
