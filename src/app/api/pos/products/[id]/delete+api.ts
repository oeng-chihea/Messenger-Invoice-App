import { requireLogin, requirePermission } from '@/server/middleware/auth.guard';
import { deleteProduct } from '@/server/modules/products/products.service';

export async function DELETE(request: Request, { id }: { id: string }) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    const forbidden = requirePermission(auth.user, 'add_product');
    if (forbidden) return forbidden;

    const productId = Number.parseInt(id, 10);
    if (!Number.isInteger(productId) || productId <= 0) {
      return Response.json({ success: false, error: 'Invalid product id' }, { status: 400 });
    }

    await deleteProduct(productId);
    return Response.json({ success: true, message: 'Product deleted' });
  } catch (error) {
    console.error('Error deleting product:', error);
    return Response.json(
      { success: false, error: 'Failed to delete product' },
      { status: 500 }
    );
  }
}
