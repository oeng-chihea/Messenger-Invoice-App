import { requireLogin, requirePermission } from '@/server/middleware/auth.guard';
import {
  FrontStoreTransferError,
  sendStagedStockToPos,
} from '@/server/modules/front-store/front-store.service';

export async function POST(request: Request, { id }: { id: string }) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    const forbidden = requirePermission(auth.user, 'front_store', 'inventory');
    if (forbidden) return forbidden;

    const productId = Number.parseInt(id, 10);
    if (!Number.isInteger(productId) || productId <= 0) {
      return Response.json(
        { success: false, error: 'Valid product id is required' },
        { status: 400 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown> | null;
    const hasQuantity =
      body !== null &&
      typeof body === 'object' &&
      Object.prototype.hasOwnProperty.call(body, 'quantity');

    let requestedQuantity: number | undefined;
    if (hasQuantity) {
      const raw = body.quantity;
      const parsed = typeof raw === 'string' && raw.trim() === '' ? Number.NaN : Number(raw);
      if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0) {
        return Response.json(
          { success: false, error: 'Quantity must be a positive whole number' },
          { status: 400 }
        );
      }
      requestedQuantity = parsed;
    }

    const transfer = await sendStagedStockToPos(productId, requestedQuantity);
    return Response.json({
      success: true,
      message: transfer.message,
      data: transfer.product,
      addedQuantity: transfer.addedQuantity,
      remainingQuantity: transfer.remainingQuantity,
    });
  } catch (error) {
    if (error instanceof FrontStoreTransferError) {
      return Response.json(
        { success: false, error: error.message },
        { status: error.statusCode }
      );
    }
    console.error('Error sending Back Store stock to POS:', error);
    return Response.json(
      { success: false, error: 'Failed to send stock to POS' },
      { status: 500 }
    );
  }
}
