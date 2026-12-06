import { getSessionUser, readSessionToken } from '@/server/modules/auth/auth.service';
import type { AuthUser, Permission, Role } from '@/shared/types/auth.types';

// Validation function for login
export async function requireLogin(
  request: Request
): Promise<{ user: AuthUser } | { response: Response }> {
  const user = await getSessionUser(readSessionToken(request));
  if (!user) {
    return {
      response: Response.json({ success: false, error: 'Login required' }, { status: 401 }),
    };
  }
  return { user };
}

// Validation function for role
export function requireRole(user: AuthUser, role: Role): Response | null {
  return user.role === role
    ? null
    : Response.json({ success: false, error: 'Forbidden' }, { status: 403 });
}

// Validation function for permission
export function requirePermission(user: AuthUser, ...permissions: Permission[]): Response | null {
  return permissions.some((permission) => user.permissions.includes(permission))
    ? null
    : Response.json({ success: false, error: 'Forbidden' }, { status: 403 });
}
