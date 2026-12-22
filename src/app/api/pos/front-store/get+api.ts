import { requireLogin } from '@/server/middleware/auth.guard';
import { getFrontStoreItems } from '@/server/modules/front-store/front-store.service';

export async function GET(request: Request) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    const data = await getFrontStoreItems();
    return Response.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching Front Store Overview:', error);
    return Response.json(
      { success: false, error: 'Failed to load stock overview' },
      { status: 500 }
    );
  }
}
