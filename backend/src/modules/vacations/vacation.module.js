import { EVENTS, ROLES, STATUS } from '../../shared/constants.js';
import { NotFoundError, ValidationError } from '../../shared/errors.js';
import { parseId, parseOptionalString, parsePage } from '../../shared/parse.js';
import { yearOf } from '../../shared/dates.js';
import {
  assertCanReview,
  assertNoOverlap,
  assertNotInPast,
  assertOwnerCanModify,
  assertRejectComment,
  assertReviewable,
  assertValidRange,
  assertWithinAllowance,
  workingDaysUsed,
} from './vacation.rules.js';
import { toVacationDto } from './vacation.dto.js';

const { REQUESTER, VALIDATOR } = ROLES;

/**
 * Vacation use-cases. Each handler: parse input -> apply business rules ->
 * persist -> publish a domain event. Rules live in vacation.rules.js.
 */
export function vacationModule({ vacations, clock, config }) {
  const parseInput = (body) => {
    if (typeof body !== 'object' || body === null) throw new ValidationError('Body is required');
    return {
      startDate: body.startDate,
      endDate: body.endDate,
      reason: parseOptionalString(body.reason, 'reason'),
    };
  };

  const loadOr404 = async (repo, id) => {
    const vacation = await repo.findById(id);
    if (!vacation) throw new NotFoundError('Vacation request not found');
    return vacation;
  };

  async function create({ user, body }, bus) {
    const { startDate, endDate, reason } = parseInput(body);
    assertValidRange(startDate, endDate); // rule 1
    assertNotInPast(startDate, clock.today()); // rule 3

    const vacation = await vacations.runExclusive(user.id, async (repo) => {
      const active = await repo.findActiveForUser(user.id);
      assertNoOverlap(active, startDate, endDate); // rule 2
      assertWithinAllowance(active, startDate, endDate, config.annualAllowanceDays);
      return repo.create({ userId: user.id, startDate, endDate, reason, status: STATUS.PENDING });
    });

    await bus.publish(EVENTS.VACATION_CREATED, { vacation, actor: user });
    return toVacationDto(vacation);
  }

  async function update({ user, params, body }, bus) {
    const id = parseId(params.id);
    const { startDate, endDate, reason } = parseInput(body);
    assertValidRange(startDate, endDate);
    assertNotInPast(startDate, clock.today());

    const vacation = await vacations.runExclusive(user.id, async (repo) => {
      const current = await loadOr404(repo, id);
      assertOwnerCanModify(current, user); // rule 4
      const active = await repo.findActiveForUser(user.id);
      assertNoOverlap(active, startDate, endDate, id);
      assertWithinAllowance(active, startDate, endDate, config.annualAllowanceDays, id);
      return repo.save({ ...current, startDate, endDate, reason });
    });

    await bus.publish(EVENTS.VACATION_UPDATED, { vacation, actor: user });
    return toVacationDto(vacation);
  }

  async function cancel({ user, params }, bus) {
    const id = parseId(params.id);
    // Same per-user lock as create/update/review: a concurrent approval cannot slip in between
    // the "still Pending?" check and the delete.
    const vacation = await vacations.runExclusive(user.id, async (repo) => {
      const current = await loadOr404(repo, id);
      assertOwnerCanModify(current, user); // rule 4
      await repo.remove(id);
      return current;
    });
    await bus.publish(EVENTS.VACATION_CANCELLED, { vacation, actor: user });
  }

  async function listMine({ user, query }) {
    if (query.status && !Object.values(STATUS).includes(query.status)) {
      throw new ValidationError('Unknown status');
    }
    const items = await vacations.findForUser(user.id, { status: query.status });
    return items.map(toVacationDto);
  }

  /** Validator: all requests, filter by status / user, paginated. */
  async function listAll({ query }) {
    if (query.status && !Object.values(STATUS).includes(query.status)) {
      throw new ValidationError('Unknown status');
    }
    const { page, pageSize } = parsePage(query);
    const userId = query.userId ? parseId(query.userId, 'userId') : undefined;
    const { items, total } = await vacations.search({ status: query.status, userId, page, pageSize });
    return { items: items.map(toVacationDto), total, page, pageSize };
  }

  const review = (nextStatus, event) => async ({ user, params, body }, bus) => {
    assertCanReview(user); // rule 6
    const id = parseId(params.id);
    const comment = parseOptionalString(body?.comment, 'comment', 1000);
    if (nextStatus === STATUS.REJECTED) assertRejectComment(comment); // rule 5

    // Lock on the request's OWNER (not the reviewer): serialises with the owner's edit/cancel and
    // with a second validator, so the status check below cannot be stale when we write.
    const { userId: ownerId } = await loadOr404(vacations, id);
    const vacation = await vacations.runExclusive(ownerId, async (repo) => {
      const current = await loadOr404(repo, id);
      assertReviewable(current);
      return repo.save({
        ...current,
        status: nextStatus,
        reviewerId: user.id,
        reviewComment: comment,
        reviewedAt: new Date(),
      });
    });

    await bus.publish(event, { vacation, actor: user, comment });
    return toVacationDto(vacation);
  };

  /** Feature: team-conflict warning. Colleagues off during the same days. */
  async function conflicts({ user, params }) {
    assertCanReview(user);
    const vacation = await loadOr404(vacations, parseId(params.id));
    const overlapping = await vacations.findInRange(vacation.startDate, vacation.endDate);
    return overlapping
      .filter((v) => v.userId !== vacation.userId)
      .map((v) => ({
        id: v.id,
        userName: v.user?.name ?? null,
        startDate: v.startDate,
        endDate: v.endDate,
        status: v.status,
      }));
  }

  /** Feature: yearly balance in working days for the current user. */
  async function balance({ user, query }) {
    const year = query.year === undefined ? yearOf(clock.today()) : Number(query.year);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new ValidationError('Invalid year');
    const active = await vacations.findActiveForUser(user.id);
    const approved = workingDaysUsed(active.filter((v) => v.status === STATUS.APPROVED), year);
    const pending = workingDaysUsed(active.filter((v) => v.status === STATUS.PENDING), year);
    const allowance = config.annualAllowanceDays;
    return { year, allowance, approved, pending, remaining: allowance - approved - pending };
  }

  return {
    name: 'vacations',
    handlers: {
      'vacation.create': create,
      'vacation.update': update,
      'vacation.cancel': cancel,
      'vacation.listMine': listMine,
      'vacation.listAll': listAll,
      'vacation.approve': review(STATUS.APPROVED, EVENTS.VACATION_APPROVED),
      'vacation.reject': review(STATUS.REJECTED, EVENTS.VACATION_REJECTED),
      'vacation.conflicts': conflicts,
      'vacation.balance': balance,
    },
    routes: [
      { method: 'POST', path: '/api/vacations', request: 'vacation.create', roles: [REQUESTER], status: 201 },
      { method: 'GET', path: '/api/vacations/mine', request: 'vacation.listMine', roles: [REQUESTER] },
      { method: 'GET', path: '/api/vacations/balance', request: 'vacation.balance', roles: [REQUESTER] },
      { method: 'GET', path: '/api/vacations', request: 'vacation.listAll', roles: [VALIDATOR] },
      { method: 'PATCH', path: '/api/vacations/:id', request: 'vacation.update', roles: [REQUESTER] },
      { method: 'DELETE', path: '/api/vacations/:id', request: 'vacation.cancel', roles: [REQUESTER] },
      { method: 'POST', path: '/api/vacations/:id/approve', request: 'vacation.approve', roles: [VALIDATOR] },
      { method: 'POST', path: '/api/vacations/:id/reject', request: 'vacation.reject', roles: [VALIDATOR] },
      { method: 'GET', path: '/api/vacations/:id/conflicts', request: 'vacation.conflicts', roles: [VALIDATOR] },
    ],
  };
}
