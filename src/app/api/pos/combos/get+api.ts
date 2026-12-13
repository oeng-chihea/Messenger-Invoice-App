import { requireLogin } from '@/server/middleware/auth.guard';
import { getPosCombos } from '@/server/modules/combos/combos.service';

export async function GET(request: Request) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    const data = await getPosCombos();
    return Response.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching combos:', error);
    return Response.json({ success: false, error: 'Failed to load combos' }, { status: 500 });
  }
}
