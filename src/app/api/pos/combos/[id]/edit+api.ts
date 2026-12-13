import { requireLogin, requirePermission } from '@/server/middleware/auth.guard';
import { updateCombo } from '@/server/modules/combos/combos.service';
import type { ComboItemInput } from '@/shared/types/combo.types';

export async function POST(request: Request, { id }: { id: string }) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    const forbidden = requirePermission(auth.user, 'add_combo');
    if (forbidden) return forbidden;

    const comboId = Number.parseInt(id, 10);
    if (!Number.isInteger(comboId) || comboId <= 0) {
      return Response.json({ success: false, error: 'Invalid combo id' }, { status: 400 });
    }

    const body = (await request.json()) as {
      name?: string;
      name_kh?: string;
      items?: ComboItemInput[];
    };

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!name) {
      return Response.json({ success: false, error: 'Combo name is required' }, { status: 400 });
    }
    if (rawItems.length === 0) {
      return Response.json(
        { success: false, error: 'At least one product is required' },
        { status: 400 }
      );
    }

    const normalizedItems = rawItems
      .map((item) => ({
        product_id: Number(item.product_id),
        quantity: Math.trunc(Number(item.quantity)),
      }))
      .filter(
        (item) =>
          Number.isInteger(item.product_id) &&
          item.product_id > 0 &&
          Number.isInteger(item.quantity) &&
          item.quantity > 0
      );

    if (normalizedItems.length !== rawItems.length) {
      return Response.json({ success: false, error: 'Invalid combo items' }, { status: 400 });
    }

    const data = await updateCombo(comboId, {
      name,
      name_kh: body.name_kh ?? '',
      items: normalizedItems,
    });

    if (!data) {
      return Response.json({ success: false, error: 'Combo not found' }, { status: 404 });
    }

    return Response.json({ success: true, data });
  } catch (error) {
    console.error('Error updating combo:', error);
    return Response.json({ success: false, error: 'Failed to update combo' }, { status: 500 });
  }
}
