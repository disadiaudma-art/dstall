import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { Student } from '../models/Student.js';
import { Admin } from '../models/Admin.js';

export const COOKIE_NAME = 'cs_token';

export function signToken(user, role) {
  return jwt.sign({ sub: String(user._id), role }, env.jwtSecret, { expiresIn: env.jwtExpires });
}

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.isProd || env.cookieSameSite === 'none',
    sameSite: env.cookieSameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/'
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProd || env.cookieSameSite === 'none',
    sameSite: env.cookieSameSite,
    path: '/'
  });
}

// Resolve the user for a token. Re-reads the DB so deactivating a student takes effect immediately.
export async function resolveUser(token) {
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    return null;
  }
  if (payload.role === 'admin') {
    const admin = await Admin.findById(payload.sub);
    return admin ? { role: 'admin', doc: admin } : null;
  }
  if (payload.role === 'student') {
    const student = await Student.findById(payload.sub);
    return student && student.isActive ? { role: 'student', doc: student } : null;
  }
  return null;
}

export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const user = await resolveUser(req.cookies?.[COOKIE_NAME]);
  if (user) {
    req.user = user.doc;
    req.role = user.role;
  }
  next();
});

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const user = await resolveUser(req.cookies?.[COOKIE_NAME]);
  if (!user) throw new AppError(401, 'Please log in', 'UNAUTHENTICATED');
  req.user = user.doc;
  req.role = user.role;
  next();
});

export const requireRole = (...roles) => [
  requireAuth,
  (req, _res, next) => {
    if (!roles.includes(req.role)) return next(new AppError(403, 'You are not allowed to do that', 'FORBIDDEN'));
    next();
  }
];

export const requireAdmin = requireRole('admin');
export const requireStudent = requireRole('student');
