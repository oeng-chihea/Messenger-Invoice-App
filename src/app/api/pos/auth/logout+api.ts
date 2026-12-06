import { logout, readSessionToken, sessionCookie } from '@/server/modules/auth/auth.service';

export async function POST(request: Request) {
  try {
    await logout(readSessionToken(request));
  } catch (error) {
    console.error('Logout failed:', error);
  }

  return Response.json(
    { success: true },
    {
      headers: {
        'Set-Cookie': sessionCookie('', 0),
      },
    }
  );
}
