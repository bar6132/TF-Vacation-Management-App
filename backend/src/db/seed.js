import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { createDataSource } from './data-source.js';
import { ROLES, STATUS } from '../shared/constants.js';
import { addDays, todayIso } from '../shared/dates.js';
import { UserRepository } from '../modules/users/user.repository.js';
import { VacationRepository } from '../modules/vacations/vacation.repository.js';
import { AuditRepository } from '../modules/audit/audit.repository.js';
import { NotificationRepository } from '../modules/notifications/notification.repository.js';

export const DEMO_PASSWORD = 'Password123!';

const DEMO_USERS = [
  { name: 'Victor Validator', email: 'validator@example.com', role: ROLES.VALIDATOR },
  { name: 'Alice Adams', email: 'alice@example.com', role: ROLES.REQUESTER },
  { name: 'Bob Brown', email: 'bob@example.com', role: ROLES.REQUESTER },
  { name: 'Carol Clark', email: 'carol@example.com', role: ROLES.REQUESTER },
];

/** Idempotent: safe to run many times. Demo vacations are only added to an empty table. */
async function seed() {
  const dataSource = createDataSource(config.db);
  await dataSource.initialize(); // also creates the tables (synchronize)

  const m = dataSource.manager;
  const users = new UserRepository(m);
  const vacations = new VacationRepository(m);
  const audit = new AuditRepository(m);
  const notifications = new NotificationRepository(m);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, config.bcryptRounds);
  const byEmail = {};
  for (const u of DEMO_USERS) {
    byEmail[u.email] = (await users.findByEmail(u.email)) ?? (await users.create({ ...u, passwordHash }));
  }

  if ((await m.count('Vacation')) === 0) {
    const validator = byEmail['validator@example.com'];
    const [alice, bob, carol] = ['alice', 'bob', 'carol'].map((n) => byEmail[`${n}@example.com`]);
    const today = todayIso();
    // Demo ranges start on a Monday so they read as realistic working weeks.
    const nextMonday = (offset) => {
      let d = addDays(today, offset);
      while (new Date(`${d}T00:00:00Z`).getUTCDay() !== 1) d = addDays(d, 1);
      return d;
    };
    const range = (from, length) => ({ startDate: nextMonday(from), endDate: addDays(nextMonday(from), length - 1) });

    // Alice + Bob overlap on purpose: shows the validator's team-conflict warning.
    const demo = [
      { user: alice, ...range(10, 5), status: STATUS.APPROVED, reason: 'Family trip' },
      { user: bob, startDate: addDays(nextMonday(10), 2), endDate: addDays(nextMonday(10), 8), status: STATUS.PENDING, reason: 'Beach week' },
      { user: carol, ...range(3, 3), status: STATUS.APPROVED, reason: 'Long weekend' },
      { user: alice, ...range(40, 5), status: STATUS.PENDING, reason: null },
      { user: bob, ...range(25, 2), status: STATUS.REJECTED, reason: 'Concert', comment: 'Release week, please move.' },
    ];

    for (const d of demo) {
      const reviewed = d.status !== STATUS.PENDING;
      const vacation = await vacations.create({
        userId: d.user.id,
        startDate: d.startDate,
        endDate: d.endDate,
        reason: d.reason,
        status: d.status,
        reviewerId: reviewed ? validator.id : null,
        reviewComment: d.comment ?? null,
        reviewedAt: reviewed ? new Date() : null,
      });
      await audit.add({ vacationId: vacation.id, actorId: d.user.id, actorName: d.user.name, action: 'CREATED' });
      if (reviewed) {
        await audit.add({
          vacationId: vacation.id,
          actorId: validator.id,
          actorName: validator.name,
          action: d.status === STATUS.APPROVED ? 'APPROVED' : 'REJECTED',
          comment: d.comment ?? null,
        });
        await notifications.add({
          userId: d.user.id,
          vacationId: vacation.id,
          message: `Your vacation ${d.startDate} to ${d.endDate} was ${d.status.toLowerCase()}${d.comment ? `: ${d.comment}` : ''}`,
        });
      }
    }
    console.log(`Seeded ${demo.length} demo vacations.`);
  }

  console.log('Demo accounts (password for all: %s):', DEMO_PASSWORD);
  for (const u of DEMO_USERS) console.log(`  ${u.role.padEnd(9)} ${u.email}`);
  await dataSource.destroy();
}

try {
  await seed();
} catch (err) {
  console.error(`Seed failed: ${err.message}`);
  process.exitCode = 1;
}
