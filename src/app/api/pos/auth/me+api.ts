import { requireLogin } from '@/server/middleware/auth.guard';

export async function GET(request: Request) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response;

    return Response.json({ success: true, user: auth.user });
  } catch (error) {
    console.error('Auth check failed:', error);
    return Response.json({ success: false, error: 'Auth check failed' }, { status: 500 });
  }
}
