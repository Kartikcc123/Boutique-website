import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { AdminRole } from '../src/types/commerce';

const JWT_SECRET =
  process.env.JWT_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export interface AuthPayload {
  sub: string;
  email: string;
  name: string;
  kind: 'admin' | 'customer';
  role?: AdminRole;
}

export interface AuthedRequest extends Request {
  auth?: AuthPayload;
}

export type Permission =
  | 'builder'
  | 'theme'
  | 'pages'
  | 'products'
  | 'orders'
  | 'crm'
  | 'marketing'
  | 'menus'
  | 'seo'
  | 'analytics'
  | 'media'
  | 'roles'
  | 'ai';

export const ROLE_PERMISSIONS: Record<AdminRole, Permission[]> = {
  super_admin: [
    'builder',
    'theme',
    'pages',
    'products',
    'orders',
    'crm',
    'marketing',
    'menus',
    'seo',
    'analytics',
    'media',
    'roles',
    'ai',
  ],
  store_manager: [
    'builder',
    'theme',
    'pages',
    'products',
    'orders',
    'crm',
    'marketing',
    'menus',
    'seo',
    'analytics',
    'media',
    'ai',
  ],
  product_manager: ['products', 'media', 'seo', 'analytics', 'ai'],
  order_manager: ['orders', 'crm', 'analytics'],
  marketing_manager: ['marketing', 'seo', 'pages', 'media', 'crm', 'analytics', 'ai'],
  customer_support: ['orders', 'crm'],
};

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });
}

export function verifyToken(token: string): AuthPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthPayload;
  } catch {
    return null;
  }
}

/**
 * Recursively strips MongoDB operator keys (`$`-prefixed or dotted keys)
 * to prevent NoSQL operator injection.
 */
export function sanitizePayload<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePayload(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, any> = {};
    for (const [key, val] of Object.entries(value as Record<string, any>)) {
      if (key.startsWith('$') || key.includes('.')) continue;
      clean[key] = sanitizePayload(val);
    }
    return clean as T;
  }
  return value;
}

export function sanitizeBodyMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizePayload(req.body);
  }
  next();
}

export function extractBearer(req: Request): AuthPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return verifyToken(token);
}

export function requireAdmin(permission?: Permission) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const payload = extractBearer(req);
    if (!payload || payload.kind !== 'admin' || !payload.role) {
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }
    if (permission) {
      const allowed = ROLE_PERMISSIONS[payload.role] || [];
      if (!allowed.includes(permission)) {
        res.status(403).json({
          error: `Role '${payload.role}' does not have '${permission}' permission.`,
        });
        return;
      }
    }
    req.auth = payload;
    next();
  };
}

export function requireCustomer(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  const payload = extractBearer(req);
  if (!payload) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }
  req.auth = payload;
  next();
}

// Simple sliding-window in-memory rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'local'}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}
