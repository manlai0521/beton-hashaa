import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const DAYS = 30;
const COOKIE = 'admin';

const hash = (value) => createHash('sha256').update(value).digest();
const same = (a, b) => timingSafeEqual(hash(a), hash(b));
const password = () => process.env.ADMIN_PASSWORD || '';
// Нууц үг солиход бүх хуучин нэвтрэлт хүчингүй болно.
const sign = (expires) =>
  createHmac('sha256', hash(`${password()}|${process.env.DATABASE_URL || process.env.POSTGRES_URL || 'local'}`))
    .update(String(expires)).digest('base64url');

export const adminReady = () => password().length >= 8;
export const passwordMatches = (value) => adminReady() && same(String(value ?? ''), password());

export function sessionCookie(request, clear = false) {
  const expires = Date.now() + DAYS * 864e5;
  const secure = new URL(request.url).hostname === 'localhost' ? '' : ' Secure;';
  const value = clear ? '' : `${expires}.${sign(expires)}`;
  return `${COOKIE}=${value}; Path=/; HttpOnly;${secure} SameSite=Lax; Max-Age=${clear ? 0 : DAYS * 86400}`;
}

export function isAdmin(request) {
  if (!adminReady()) return false;
  const match = (request.headers.get('cookie') ?? '').match(/(?:^|;\s*)admin=(\d+)\.([\w-]+)/);
  return Boolean(match) && Number(match[1]) > Date.now() && same(match[2], sign(match[1]));
}
