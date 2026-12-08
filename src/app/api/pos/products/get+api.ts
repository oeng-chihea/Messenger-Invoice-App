import { requireLogin } from '@/server/middleware/auth.guard';
import { getPosProducts } from '@/server/modules/products/products.service';

export async function GET(request: Request) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    const data = await getPosProducts();
    return Response.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching POS products:', error);
    return Response.json(
      { success: false, error: 'Failed to load products' },
      { status: 500 }
    );
  }
}
