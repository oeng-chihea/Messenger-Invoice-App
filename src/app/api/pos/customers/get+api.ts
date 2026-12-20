import { requireLogin } from '@/server/middleware/auth.guard';
import { getPosCustomersPage } from '@/server/modules/customers/customers.service';

export async function GET(request: Request) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    const { searchParams } = new URL(request.url);
    const page = Number.parseInt(searchParams.get('page') ?? '', 10);
    const limit = Number.parseInt(searchParams.get('limit') ?? '', 10);
    const search = searchParams.get('q');

    const result = await getPosCustomersPage({ page, limit, search });
    return Response.json({ success: true, ...result });
  } catch (error) {
    console.error('Error fetching POS customers:', error);
    return Response.json(
      { success: false, error: 'Failed to load customers' },
      { status: 500 }
    );
  }
}
