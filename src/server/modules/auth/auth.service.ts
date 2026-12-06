import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { and, eq, gt, lt } from 'drizzle-orm';
import { db } from '@/server/db';
import { appSessions, appUsers, type AppUserRow } from '@/server/db/schema';
import { PERMISSIONS, type AuthUser, type Permission, type Role } from '@/shared/types/auth.types';

const scrypt = promisify(crypto.scrypt);
const SESSION_COOKIE = 'gh_session';
export const SESSION_DAYS = 14;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
export const LOCKED_MESSAGE = `Too many attempts. Try again in ${LOCK_MINUTES} minutes.`;

export async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string) {
  const [scheme, saltHex, keyHex] = String(storedHash || '').split('$');
  if (scheme !== 'scrypt' || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = (await scrypt(String(password), Buffer.from(saltHex, 'hex'), expected.length)) as Buffer;
  return crypto.timingSafeEqual(actual, expected);
}

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');
const normalizeUsername = (username: unknown) => String(username || '').trim().toLowerCase();

function publicUser(row: AppUserRow): AuthUser {
  return {
    id: String(row.id),
    username: row.username,
    displayName: row.displayName,
    role: row.role as Role,
    permissions: row.role === 'admin' ? [...PERMISSIONS] : (row.permissions as Permission[]) || [],
  };
}

async function checkCredentials(username: unknown, password: unknown) {
  const rows = await db
    .select()
    .from(appUsers)
    .where(eq(appUsers.username, normalizeUsername(username)))
    .limit(1);

  const user = rows[0];
  if (!user || !user.isActive) return { error: 'invalid' as const };
  if (user.lockedUntil && user.lockedUntil > new Date()) return { error: 'locked' as const };

  if (!(await verifyPassword(String(password || ''), user.passwordHash))) {
    const nextAttempts = user.failedAttempts + 1;
    const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;

    await db
      .update(appUsers)
      .set({
        failedAttempts: shouldLock ? 0 : nextAttempts,
        lockedUntil: shouldLock ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : null,
      })
      .where(eq(appUsers.id, user.id));

    return { error: 'invalid' as const };
  }

  await db
    .update(appUsers)
    .set({ failedAttempts: 0, lockedUntil: null })
    .where(eq(appUsers.id, user.id));

  return { user };
}

// login function 
export async function login(username: unknown, password: unknown, userAgent?: string | null) {
  const result = await checkCredentials(username, password);
  if ('error' in result) return { error: result.error };

  const token = crypto.randomBytes(32).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 86400 * 1000);

  await db.delete(appSessions).where(lt(appSessions.expiresAt, now));
  await db.insert(appSessions).values({
    tokenHash: hashToken(token),
    userId: result.user.id,
    expiresAt,
    userAgent: String(userAgent || '').slice(0, 300),
  });
  await db.update(appUsers).set({ lastLoginAt: now }).where(eq(appUsers.id, result.user.id));

  return { token, user: publicUser(result.user) };
}

//end


export async function getSessionUser(token: string | null): Promise<AuthUser | null> {
  if (!token) return null;

  const rows = await db
    .select({ user: appUsers })
    .from(appSessions)
    .innerJoin(appUsers, eq(appUsers.id, appSessions.userId))
    .where(
      and(
        eq(appSessions.tokenHash, hashToken(token)),
        gt(appSessions.expiresAt, new Date()),
        eq(appUsers.isActive, true)
      )
    )
    .limit(1);

  return rows[0] ? publicUser(rows[0].user) : null;
}

export async function logout(token: string | null) {
  if (!token) return;
  await db.delete(appSessions).where(eq(appSessions.tokenHash, hashToken(token)));
}

export function readSessionToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization') || '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (bearerMatch) return bearerMatch[1].trim();

  const cookieHeader = request.headers.get('cookie') || '';
  const cookieMatch = cookieHeader.match(/(?:^|;\s*)gh_session=([^;]+)/);
  return cookieMatch ? decodeURIComponent(cookieMatch[1]) : null;
}

export function sessionCookie(token: string, maxAgeSeconds: number) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}
