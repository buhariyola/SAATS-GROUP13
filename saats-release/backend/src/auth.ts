import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { query } from './db';

export type Role = 'student' | 'lecturer' | 'invigilator' | 'admin';
export interface AuthUser { id: number; role: Role }
interface TokenPayload { id: number; v: number }

const SECRET = process.env.JWT_SECRET ?? 'dev-only-secret';
if (process.env.NODE_ENV === 'production') {
  if (SECRET === 'dev-only-secret') throw new Error('JWT_SECRET must be set in production');
  if (SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters in production');
}

// Spends the same bcrypt time for unknown emails, so response timing does not reveal which accounts exist.
export const DUMMY_HASH = bcrypt.hashSync('saats-timing-equaliser', 12);

export const hashPassword = (p: string) => bcrypt.hash(p, 12);
export const checkPassword = (p: string, h: string) => bcrypt.compare(p, h);

/** The token carries only the id and a version number. Role and status are read from the database on every request. */
export const signToken = (u: { id: number; tokenVersion: number }) =>
  jwt.sign({ id: u.id, v: u.tokenVersion }, SECRET, { expiresIn: '8h', algorithm: 'HS256' });

export const me = (req: Request) => (req as any).user as AuthUser;

/**
 * Checks the token signature, then the account: it must exist, be active, and the token version must match.
 * Logout, password reset and account disabling all take effect on the next request.
 */
export function requireAuth(roles?: Role[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? '';
    if (!header.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required' });

    let payload: TokenPayload;
    try {
      payload = jwt.verify(header.slice(7), SECRET, { algorithms: ['HS256'] }) as TokenPayload;
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    const { rows } = await query('SELECT role, is_active, token_version FROM users WHERE id = $1', [payload.id]);
    const acct = rows[0];
    if (!acct || !acct.is_active || acct.token_version !== payload.v) {
      return res.status(401).json({ error: 'Session is no longer valid. Please sign in again.' });
    }
    if (roles && !roles.includes(acct.role)) return res.status(403).json({ error: 'Forbidden' });

    (req as any).user = { id: payload.id, role: acct.role as Role };
    next();
  };
}

export async function audit(
  actorId: number | null,
  action: string,
  entity: string,
  entityId: string | number | null,
  detail: Record<string, unknown>,
  ip?: string,
) {
  await query(
    'INSERT INTO audit_logs (actor_id, action, entity, entity_id, detail, ip) VALUES ($1,$2,$3,$4,$5,$6)',
    [actorId, action, entity, entityId == null ? null : String(entityId), JSON.stringify(detail), ip ?? null],
  );
}
