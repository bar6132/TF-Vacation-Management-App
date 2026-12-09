import { config } from './config.js';
import { buildApp } from './compose.js';
import { createDataSource } from './db/data-source.js';
import { UserRepository } from './modules/users/user.repository.js';
import { VacationRepository } from './modules/vacations/vacation.repository.js';
import { AuditRepository } from './modules/audit/audit.repository.js';
import { NotificationRepository } from './modules/notifications/notification.repository.js';

const dataSource = createDataSource(config.db);

try {
  await dataSource.initialize();
} catch (err) {
  console.error(`Cannot connect to PostgreSQL: ${err.message}`);
  console.error('Did you run "npm run setup" and fill backend/.env ? (see README)');
  process.exit(1);
}

const m = dataSource.manager;
const app = buildApp({
  config,
  checkDatabase: () => dataSource.query('SELECT 1'),
  repos: {
    users: new UserRepository(m),
    vacations: new VacationRepository(m),
    audit: new AuditRepository(m),
    notifications: new NotificationRepository(m),
  },
});

const port = await app.listen(config.port);
console.log(`API listening on http://localhost:${port}`);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await app.close();
    await dataSource.destroy();
    process.exit(0);
  });
}
