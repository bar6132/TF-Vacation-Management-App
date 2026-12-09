const env = process.env;

export const config = {
  port: Number(env.PORT ?? 3000),
  corsOrigin: env.CORS_ORIGIN ?? 'http://localhost:5173',
  jwtSecret: env.JWT_SECRET ?? 'dev-only-secret-change-me',
  jwtExpiresIn: env.JWT_EXPIRES_IN ?? '8h',
  bcryptRounds: 10,
  /** Working days (Mon-Fri) of vacation each employee may book per calendar year. */
  annualAllowanceDays: Number(env.ANNUAL_ALLOWANCE_DAYS ?? 20),
  db: {
    host: env.DB_HOST ?? 'localhost',
    port: Number(env.DB_PORT ?? 5432),
    username: env.DB_USER ?? 'postgres',
    password: env.DB_PASSWORD ?? '',
    database: env.DB_NAME ?? 'vacation_app',
  },
};

if (config.jwtSecret === 'dev-only-secret-change-me') {
  console.warn('[config] JWT_SECRET not set - using an insecure development secret.');
}
