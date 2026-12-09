import { createApp } from './framework/app.js';
import { createAuth } from './modules/auth/auth.module.js';
import { userModule } from './modules/users/user.module.js';
import { vacationModule } from './modules/vacations/vacation.module.js';
import { calendarModule } from './modules/calendar/calendar.module.js';
import { healthModule } from './modules/health/health.module.js';
import { auditModule } from './modules/audit/audit.module.js';
import { notificationModule } from './modules/notifications/notification.module.js';
import { todayIso } from './shared/dates.js';

export const systemClock = { today: () => todayIso() };

/**
 * Composition root: wires repositories into feature modules and the modules into the app.
 * Repositories are injected, so tests can swap PostgreSQL for in-memory fakes.
 */
export function buildApp({
  repos,
  config,
  clock = systemClock,
  logger = console,
  now = Date.now,
  checkDatabase = async () => {},
  healthTimeoutMs,
}) {
  const { users, vacations, audit, notifications } = repos;
  const auth = createAuth({ users, config });

  return createApp({
    authenticate: auth.authenticate,
    corsOrigin: config.corsOrigin,
    logger,
    now,
    modules: [
      healthModule({ checkDatabase, timeoutMs: healthTimeoutMs }),
      auth.module,
      userModule({ users }),
      vacationModule({ vacations, clock, config }),
      calendarModule({ vacations }),
      auditModule({ audit, vacations }),
      notificationModule({ notifications, users }),
    ],
  });
}
