import http from 'node:http';
import { EventBus } from './event-bus.js';
import { Router } from './router.js';
import {
  AppError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  PayloadTooLargeError,
  TooManyRequestsError,
  ValidationError,
} from '../shared/errors.js';
import { FailureLimiter } from './rate-limiter.js';

const MAX_BODY_BYTES = 1_000_000;

/** Return a Reply from a handler to control status/headers/raw body (e.g. file downloads). */
export class Reply {
  constructor(body, { status = 200, headers = {} } = {}) {
    this.body = body;
    this.status = status;
    this.headers = headers;
  }
}

/**
 * Compose the application from feature modules.
 *
 * A module is plain data:
 *   { name, handlers: { 'request.name': fn }, listeners: { 'event.name': fn }, routes: [...] }
 *
 * @param {object} options
 * @param {Array}  options.modules
 * @param {(token: string) => Promise<object>} options.authenticate  token -> user (throws if invalid)
 *
 * A route may set `rateLimit: { max, windowMs }`: once `max` attempts for the same key within the
 * window ended in 401 (or are still running), further calls get 429 until it expires; a success
 * resets that key. The key is the client address unless the route gives `rateLimitKey({ address, body })`.
 */
export function createApp({ modules, authenticate, corsOrigin = '*', logger = console, now = Date.now }) {
  const bus = new EventBus({ logger });
  const router = new Router();

  for (const mod of modules) {
    for (const [name, handler] of Object.entries(mod.handlers ?? {})) bus.handle(name, handler);
    for (const [event, listener] of Object.entries(mod.listeners ?? {})) bus.on(event, listener);
    for (const route of mod.routes ?? []) {
      if (!bus.hasHandler(route.request)) {
        throw new Error(`Route ${route.method} ${route.path} points to unknown request "${route.request}"`);
      }
      router.add(route.rateLimit ? { ...route, limiter: new FailureLimiter(route.rateLimit, now) } : route);
    }
  }

  async function dispatch(req, res) {
    setSecurityHeaders(res);
    setCors(res, corsOrigin);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }

    try {
      const url = new URL(req.url, 'http://localhost');
      const found = router.match(req.method, url.pathname);
      if (!found) throw new NotFoundError('Route not found');
      if (found.methodNotAllowed) throw new AppError(405, 'METHOD_NOT_ALLOWED', 'Method not allowed');

      const { route, params } = found;
      const { limiter } = route;
      const hasBody = ['POST', 'PUT', 'PATCH'].includes(req.method);
      let body;
      let clientKey;
      if (limiter) {
        // The key may depend on the body (login: address + email), so rate-limited routes read it first.
        // Never X-Forwarded-For: clients can forge it.
        body = hasBody ? await readJson(req) : undefined;
        const address = req.socket.remoteAddress;
        clientKey = route.rateLimitKey ? route.rateLimitKey({ address, body }) : address;
        const wait = limiter.attempt(clientKey);
        if (wait) throw new TooManyRequestsError(wait);
      }

      let user = null;
      if (!route.public) {
        user = await authenticateRequest(req, authenticate);
        if (route.roles && !route.roles.includes(user.role)) throw new ForbiddenError();
      }

      if (hasBody && body === undefined) body = await readJson(req);
      const query = Object.fromEntries(url.searchParams);
      let result;
      try {
        result = await bus.request(route.request, { params, query, body, user });
      } catch (err) {
        // The attempt was counted on entry; only a 401 (bad credentials) keeps it counted.
        if (limiter && err.status !== 401) limiter.release(clientKey);
        throw err;
      }
      limiter?.reset(clientKey);
      send(res, result, route.status ?? 200);
    } catch (err) {
      sendError(res, err, logger);
    }
  }

  const server = http.createServer(dispatch);

  return {
    bus,
    server,
    listen: (port) => new Promise((resolve) => server.listen(port, () => resolve(server.address().port))),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function authenticateRequest(req, authenticate) {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new UnauthorizedError();
  return authenticate(token);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new PayloadTooLargeError();
    chunks.push(chunk);
  }
  if (size === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ValidationError('Request body is not valid JSON');
  }
}

/** Baseline hardening headers (the API serves JSON/ICS only, so a locked-down CSP is safe). */
function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control', 'no-store');
}

function setCors(res, origin) {
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
}

function send(res, result, defaultStatus) {
  if (result instanceof Reply) {
    res.writeHead(result.status, result.headers);
    return res.end(result.body);
  }
  if (result === undefined) {
    res.writeHead(204);
    return res.end();
  }
  res.writeHead(defaultStatus, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(result));
}

function sendError(res, err, logger) {
  const known = err instanceof AppError;
  if (!known) logger.error('[http] unexpected error:', err);
  const status = known ? err.status : 500;
  const payload = {
    error: {
      code: known ? err.code : 'INTERNAL_ERROR',
      message: known ? err.message : 'Something went wrong',
      ...(known && err.details ? { details: err.details } : {}),
    },
  };
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...(known ? err.headers : {}),
  });
  res.end(JSON.stringify(payload));
}
