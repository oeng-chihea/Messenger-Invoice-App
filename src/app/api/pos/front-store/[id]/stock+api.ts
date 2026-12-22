import { requireLogin, requirePermission } from '@/server/middleware/auth.guard';
import { adjustProductLiveStock } from '@/server/modules/front-store/front-store.service';

export async function POST(request: Request, { id }: { id: string }) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    const forbidden = requirePermission(auth.user, 'front_store', 'add_product');
    if (forbidden) return forbidden;

    const productId = Number.parseInt(id, 10);
    if (!Number.isInteger(productId) || productId <= 0) {
      return Response.json(
        { success: false, error: 'Valid product id is required' },
        { status: 400 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown> | null;
    const rawQty = body && typeof body === 'object' ? body.stock_quantity : undefined;
    const qty = typeof rawQty === 'string' && rawQty.trim() === '' ? Number.NaN : Number(rawQty);

    if (!Number.isFinite(qty) || !Number.isInteger(qty) || qty < 0) {
      return Response.json(
        { success: false, error: 'Please enter a non-negative whole stock number' },
        { status: 400 }
      );
    }

    const data = await adjustProductLiveStock(productId, qty);
    if (!data) {
      return Response.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    return Response.json({ success: true, data });
  } catch (error) {
    console.error('Error adjusting live stock:', error);
    return Response.json(
      { success: false, error: 'Failed to adjust stock level' },
      { status: 500 }
    );
  }
}
