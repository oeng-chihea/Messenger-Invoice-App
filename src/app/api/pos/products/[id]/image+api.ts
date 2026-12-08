import { requireLogin } from '@/server/middleware/auth.guard';
import { getProductImage } from '@/server/modules/products/products.service';

export async function GET(request: Request, { id }: { id: string }) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    const productId = Number.parseInt(id, 10);
    if (!Number.isInteger(productId) || productId <= 0) {
      return Response.json({ success: false, error: 'Invalid product id' }, { status: 400 });
    }

    const imageUrl = await getProductImage(productId);
    if (imageUrl === null) {
      return Response.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    return Response.json({ success: true, data: { image_url: imageUrl } });
  } catch (error) {
    console.error('Error fetching product image:', error);
    return Response.json(
      { success: false, error: 'Failed to load product image' },
      { status: 500 }
    );
  }
}
