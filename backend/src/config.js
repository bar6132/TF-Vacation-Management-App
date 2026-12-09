import { randomBytes } from 'node:crypto';

const env = process.env;

const PLACEHOLDER_SECRETS = new Set(['change-me-to-a-long-random-string', 'dev-only-secret-change-me']);
const configuredSecret = env.JWT_SECRET ?? '';
const secretIsWeak = configuredSecret.length < 32 || PLACEHOLDER_SECRETS.has(configuredSecret);

export const config = {
  port: Number(env.PORT ?? 3000),
  corsOrigin: env.CORS_ORIGIN ?? 'http://localhost:5173',
  // A missing, short or copied-from-.env.example secret is public knowledge, so never use it:
  // fall back to a random per-process secret (safe, but tokens die on restart).
  jwtSecret: secretIsWeak ? randomBytes(32).toString('hex') : configuredSecret,
  jwtExpiresIn: env.JWT_EXPIRES_IN ?? '8h',
  bcryptRounds: 10,
  /** Working days (Mon-Fri) of vacation each employee may book per calendar year. */
  annualAllowanceDays: Number(env.ANNUAL_ALLOWANCE_DAYS ?? 20),
  /** Failed logins allowed per client address per window before login answers 429. */
  loginRateLimit: {
    max: Number(env.LOGIN_MAX_FAILURES ?? 5),
    windowMs: Number(env.LOGIN_WINDOW_SECONDS ?? 60) * 1000,
  },
  db: {
    host: env.DB_HOST ?? 'localhost',
    port: Number(env.DB_PORT ?? 5432),
    username: env.DB_USER ?? 'postgres',
    password: env.DB_PASSWORD ?? '',
    database: env.DB_NAME ?? 'vacation_app',
  },
};

if (secretIsWeak) {
  console.warn(
    '[config] JWT_SECRET is missing, shorter than 32 chars, or the .env.example placeholder: ' +
      'using a random secret for this run (logins end on restart). Set a long random value in backend/.env.',
  );
}
