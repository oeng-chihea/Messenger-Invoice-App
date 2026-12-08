import { requireLogin, requirePermission } from '@/server/middleware/auth.guard';
import { createProduct } from '@/server/modules/products/products.service';
import type { CreateProductInput } from '@/shared/types/product.types';

export async function POST(request: Request) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    const forbidden = requirePermission(auth.user, 'add_product');
    if (forbidden) return forbidden;



    //send body request to create product
    const body = (await request.json()) as Partial<CreateProductInput>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const price = Number(body.price);
    //end


    
    if (!name) {
      return Response.json({ success: false, error: 'Product name is required' }, { status: 400 });
    }
    if (!Number.isFinite(price) || price < 0) {
      return Response.json({ success: false, error: 'Valid price is required' }, { status: 400 });
    }

    const data = await createProduct({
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

    return Response.json({ success: true, data });
  } catch (error) {
    console.error('Error creating product:', error);
    return Response.json(
      { success: false, error: 'Failed to create product' },
      { status: 500 }
    );
  }
}
