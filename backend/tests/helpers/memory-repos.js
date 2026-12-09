/**
 * In-memory repositories with the same interface as the TypeORM ones.
 * They let the whole app (HTTP -> bus -> handlers -> rules) be tested without PostgreSQL.
 */
import { ACTIVE_STATUSES } from '../../src/shared/constants.js';
import { overlaps } from '../../src/shared/dates.js';

let seq = 0;
const nextId = () => ++seq;

export class MemoryUsers {
  rows = [];
  add(user) {
    const row = { id: nextId(), ...user };
    this.rows.push(row);
    return row;
  }
  create = async (u) => this.add(u);
  findById = async (id) => this.rows.find((u) => u.id === id) ?? null;
  findByEmail = async (email) => this.rows.find((u) => u.email === email) ?? null;
  findByRole = async (role) => this.rows.filter((u) => u.role === role);
  list = async () => [...this.rows];
}

export class MemoryVacations {
  rows = [];
  constructor(users) {
    this.users = users;
  }

  #withUser(v) {
    const user = this.users.rows.find((u) => u.id === v.userId);
    return { ...v, user: user ? { id: user.id, name: user.name } : undefined };
  }

  findById = async (id) => {
    const v = this.rows.find((r) => r.id === id);
    return v ? this.#withUser(v) : null;
  };

  findForUser = async (userId, { status } = {}) =>
    this.rows
      .filter((v) => v.userId === userId && (!status || v.status === status))
      .map((v) => this.#withUser(v));

  findActiveForUser = async (userId) =>
    this.rows.filter((v) => v.userId === userId && ACTIVE_STATUSES.includes(v.status)).map((v) => this.#withUser(v));

  findInRange = async (from, to, statuses = ACTIVE_STATUSES) =>
    this.rows
      .filter((v) => statuses.includes(v.status) && overlaps(v.startDate, v.endDate, from, to))
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .map((v) => this.#withUser(v));

  search = async ({ status, userId, page, pageSize }) => {
    const all = this.rows
      .filter((v) => (!status || v.status === status) && (!userId || v.userId === userId))
      .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id); // same order as the real query
    const items = all.slice((page - 1) * pageSize, page * pageSize).map((v) => this.#withUser(v));
    return { items, total: all.length };
  };

  create = async (data) => {
    const row = {
      id: nextId(),
      reason: null,
      reviewerId: null,
      reviewComment: null,
      reviewedAt: null,
      createdAt: new Date(),
      ...data,
    };
    this.rows.push(row);
    return this.#withUser(row);
  };

  save = async (vacation) => {
    const { user, ...columns } = vacation;
    const i = this.rows.findIndex((r) => r.id === vacation.id);
    this.rows[i] = { ...this.rows[i], ...columns };
    return this.#withUser(this.rows[i]);
  };

  remove = async (id) => {
    this.rows = this.rows.filter((r) => r.id !== id);
  };

  // Per-user mutex, like the advisory lock in PostgreSQL: lets tests prove the handlers serialise.
  #locks = new Map();
  runExclusive = async (userId, fn) => {
    const previous = this.#locks.get(userId) ?? Promise.resolve();
    const run = previous.then(() => fn(this));
    this.#locks.set(userId, run.catch(() => {}));
    return run;
  };
}

export class MemoryAudit {
  rows = [];
  add = async (entry) => {
    const row = { id: nextId(), createdAt: new Date(), ...entry };
    this.rows.push(row);
    return row;
  };
  findByVacation = async (vacationId) => this.rows.filter((r) => r.vacationId === vacationId);
}

export class MemoryNotifications {
  rows = [];
  add = async (data) => {
    const row = { id: nextId(), readAt: null, createdAt: new Date(), ...data };
    this.rows.push(row);
    return row;
  };
  findForUser = async (userId) => this.rows.filter((n) => n.userId === userId).reverse();
  markAllRead = async (userId) => {
    this.rows.filter((n) => n.userId === userId).forEach((n) => (n.readAt = new Date()));
  };
}
