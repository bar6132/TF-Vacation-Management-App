import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UnauthorizedError, ValidationError } from '../../shared/errors.js';

const normalizeEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

// Hash of a throw-away value, used to keep login timing equal when the email is unknown.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const publicUser =(u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

/**
 * Authentication: JWT (HS256). The token only carries the user id; the user is
 * re-loaded on every request, so a deleted user or a changed role takes effect immediately.
 */
export function createAuth({ users, config }) {
  async function authenticate(token) {
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedError('Invalid or expired token');
    }
    const user = await users.findById(Number(payload.sub));
    if (!user) throw new UnauthorizedError('User no longer exists');
    return user;
  }

  async function login({ body }) {
    const email = normalizeEmail(body?.email);
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!email || !password) throw new ValidationError('Email and password are required');

    const user = await users.findByEmail(email);
    // Same message AND same work for unknown user and wrong password (compare against a dummy
    // hash when there is no user), so neither the text nor the timing reveals which accounts exist.
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new UnauthorizedError('Invalid email or password');
    if (!ok) throw new UnauthorizedError('Invalid email or password');

    const token = jwt.sign({ role: user.role }, config.jwtSecret, {
      algorithm: 'HS256',
      subject: String(user.id),
      expiresIn: config.jwtExpiresIn,
    });
    return { token, user: publicUser(user) };
  }

  const me = async ({ user }) => publicUser(user);

  const module = {
    name: 'auth',
    handlers: { 'auth.login': login, 'auth.me': me },
    routes: [
      {
        method: 'POST',
        path: '/api/auth/login',
        request: 'auth.login',
        public: true,
        rateLimit: config.loginRateLimit, // brute-force protection; undefined = off
        // Per address AND account: logging in as your own user cannot reset the count for a victim's,
        // and one attacker cannot lock a victim out from other addresses.
        rateLimitKey: ({ address, body }) => `${address}|${normalizeEmail(body?.email).slice(0, 254)}`,
      },
      { method: 'GET', path: '/api/auth/me', request: 'auth.me' },
    ],
  };

  return { module, authenticate };
}
