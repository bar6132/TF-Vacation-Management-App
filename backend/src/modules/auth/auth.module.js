import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UnauthorizedError, ValidationError } from '../../shared/errors.js';

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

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
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!email || !password) throw new ValidationError('Email and password are required');

    const user = await users.findByEmail(email);
    // Same message for unknown user and wrong password: do not reveal which accounts exist.
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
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
      { method: 'POST', path: '/api/auth/login', request: 'auth.login', public: true },
      { method: 'GET', path: '/api/auth/me', request: 'auth.me' },
    ],
  };

  return { module, authenticate };
}
