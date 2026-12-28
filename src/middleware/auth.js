import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError } from '../lib/errors.js';

const COOKIE = 'token';
const WEEK_SECONDS = 7 * 24 * 60 * 60;

// httpOnly keeps the token away from page scripts; sameSite=strict stops other
// sites from sending it, which protects against CSRF.
const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: config.isProduction };

export function startSession(res, userId) {
  const token = jwt.sign({}, config.jwtSecret, { subject: String(userId), expiresIn: WEEK_SECONDS });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: WEEK_SECONDS * 1000 });
}

export function endSession(res) {
  res.clearCookie(COOKIE, cookieOptions);
}

export function requireAuth(req, res, next) {
  try {
    const { sub } = jwt.verify(req.cookies[COOKIE], config.jwtSecret, { algorithms: ['HS256'] });
    req.userId = Number(sub);
  } catch {
    throw new HttpError(401, 'Log in to continue.');
  }
  next();
}
