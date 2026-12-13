import { requireLogin, requirePermission } from '@/server/middleware/auth.guard';
import { updateProduct } from '@/server/modules/products/products.service';
import type { UpdateProductInput } from '@/shared/types/product.types';

export async function POST(request: Request, { id }: { id: string }) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    const forbidden = requirePermission(auth.user, 'add_product');
    if (forbidden) return forbidden;

    const productId = Number.parseInt(id, 10);
    if (!Number.isInteger(productId) || productId <= 0) {
      return Response.json({ success: false, error: 'Invalid product id' }, { status: 400 });
    }

    const body = (await request.json()) as Partial<UpdateProductInput>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const price = Number(body.price);

    if (!name) {
      return Response.json({ success: false, error: 'Product name is required' }, { status: 400 });
    }
    if (!Number.isFinite(price) || price < 0) {
      return Response.json({ success: false, error: 'Valid price is required' }, { status: 400 });
    }

    const data = await updateProduct(productId, {
      name,
      name_kh: body.name_kh ?? '',
      description: body.description ?? '',
      barcode: body.barcode || null,
      price,
      image_url: body.image_url ?? '',
      is_available: body.is_available ?? true,
      stock_quantity: typeof body.stock_quantity === 'number' ? body.stock_quantity : 0,
      discount_percent: typeof body.discount_percent === 'number' ? body.discount_percent : 0,
    });

    if (!data) {
      return Response.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    return Response.json({ success: true, data });
  } catch (error) {
    console.error('Error updating product:', error);
    return Response.json(
      { success: false, error: 'Failed to update product' },
      { status: 500 }
    );
  }
}
