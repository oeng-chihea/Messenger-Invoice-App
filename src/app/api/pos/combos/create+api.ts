import { requireLogin, requirePermission } from '@/server/middleware/auth.guard';
import { createCombo } from '@/server/modules/combos/combos.service';
import type { SaveComboInput } from '@/shared/types/combo.types';

export async function POST(request: Request) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    const forbidden = requirePermission(auth.user, 'add_combo');
    if (forbidden) return forbidden;

    const body = (await request.json()) as Partial<SaveComboInput>;

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const items = Array.isArray(body.items) ? body.items : [];

    if (!name) {
      return Response.json({ success: false, error: 'Combo name is required' }, { status: 400 });
    }
    if (items.length === 0) {
      return Response.json(
        { success: false, error: 'At least one product is required' },
        { status: 400 }
      );
    }

    const data = await createCombo({
      name,
      name_kh: body.name_kh ?? '',
      note: body.note ?? '',
      items,
    });

    return Response.json({ success: true, data });
  } catch (error) {
    console.error('Error creating combo:', error);
    return Response.json({ success: false, error: 'Failed to create combo' }, { status: 500 });
  }
}
