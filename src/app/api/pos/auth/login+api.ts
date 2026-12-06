import { LOCKED_MESSAGE, SESSION_DAYS, login, sessionCookie } from '@/server/modules/auth/auth.service';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = await login(body?.username, body?.password, request.headers.get('user-agent'));

    if ('error' in result) {
      if (result.error === 'locked') {
        return Response.json({ success: false, error: LOCKED_MESSAGE }, { status: 429 });
      }
      return Response.json({ success: false, error: 'Wrong username or password' }, { status: 401 });
    }

    return Response.json(
      { success: true, user: result.user, token: result.token },
      {
        headers: {
          'Set-Cookie': sessionCookie(result.token, SESSION_DAYS * 86400),
        },
      }
    );
  } catch (error) {
    console.error('Login failed:', error);
    return Response.json({ success: false, error: 'Login failed' }, { status: 500 });
  }
}
