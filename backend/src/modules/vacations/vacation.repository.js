import { In, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { VacationSchema } from '../../db/entities.js';
import { ACTIVE_STATUSES } from '../../shared/constants.js';

/** Every read loads the owner (`user`) so the API can show the employee name. */
const WITH_USER = { user: true };

export class VacationRepository {
  constructor(manager) {
    this.manager = manager;
    this.repo = manager.getRepository(VacationSchema);
  }

  findById(id) {
    return this.repo.findOne({ where: { id }, relations: WITH_USER });
  }

  findForUser(userId, { status } = {}) {
    return this.repo.find({
      where: { userId, ...(status ? { status } : {}) },
      relations: WITH_USER,
      order: { startDate: 'DESC', id: 'DESC' },
    });
  }

  /** Pending + Approved requests of one user (these block overlaps and use the allowance). */
  findActiveForUser(userId) {
    return this.repo.find({ where: { userId, status: In(ACTIVE_STATUSES) }, relations: WITH_USER });
  }

  /** Requests (of any user) touching [from, to]. Rejected are excluded unless asked for. */
  findInRange(from, to, statuses = ACTIVE_STATUSES) {
    return this.repo.find({
      where: { status: In(statuses), startDate: LessThanOrEqual(to), endDate: MoreThanOrEqual(from) },
      relations: WITH_USER,
      order: { startDate: 'ASC', id: 'ASC' },
    });
  }

  async search({ status, userId, page, pageSize }) {
    const [items, total] = await this.repo.findAndCount({
      where: { ...(status ? { status } : {}), ...(userId ? { userId } : {}) },
      relations: WITH_USER,
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total };
  }

  async create(data) {
    const saved = await this.repo.save(this.repo.create(data));
    return this.findById(saved.id);
  }

  async save(vacation) {
    // Save plain columns only: the loaded `user` relation must not be re-persisted.
    const { user, ...columns } = vacation;
    await this.repo.save(columns);
    return this.findById(vacation.id);
  }

  async remove(id) {
    await this.repo.delete({ id });
  }

  /**
   * Run `fn` while holding a per-user lock inside one transaction, so two parallel
   * requests of the same user cannot both pass the overlap check.
   */
  runExclusive(userId, fn) {
    return this.manager.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock($1, $2)', [42, userId]);
      return fn(new VacationRepository(tx));
    });
  }
}
