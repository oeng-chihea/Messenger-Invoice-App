import { requireLogin, requirePermission } from '@/server/middleware/auth.guard';
import { deleteCombo } from '@/server/modules/combos/combos.service';

export async function DELETE(request: Request, { id }: { id: string }) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    const forbidden = requirePermission(auth.user, 'add_combo');
    if (forbidden) return forbidden;

    const comboId = Number.parseInt(id, 10);
    if (!Number.isInteger(comboId) || comboId <= 0) {
      return Response.json({ success: false, error: 'Invalid combo id' }, { status: 400 });
    }

    const deleted = await deleteCombo(comboId);
    if (!deleted) {
      return Response.json({ success: false, error: 'Combo not found' }, { status: 404 });
    }

    return Response.json({ success: true, message: 'Combo deleted' });
  } catch (error) {
    console.error('Error deleting combo:', error);
    return Response.json(
      { success: false, error: 'Failed to delete combo' },
      { status: 500 }
    );
  }
}
