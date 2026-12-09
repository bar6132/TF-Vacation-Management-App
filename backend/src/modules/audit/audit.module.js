import { EVENTS, ROLES } from '../../shared/constants.js';
import { ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { parseId } from '../../shared/parse.js';

const ACTIONS = {
  [EVENTS.VACATION_CREATED]: 'CREATED',
  [EVENTS.VACATION_UPDATED]: 'UPDATED',
  [EVENTS.VACATION_CANCELLED]: 'CANCELLED',
  [EVENTS.VACATION_APPROVED]: 'APPROVED',
  [EVENTS.VACATION_REJECTED]: 'REJECTED',
};

/**
 * Feature: audit trail. Purely event-driven: it listens to every vacation event and
 * writes a history row, without the vacation handlers knowing it exists.
 */
export function auditModule({ audit, vacations }) {
  const listeners = Object.fromEntries(
    Object.entries(ACTIONS).map(([event, action]) => [
      event,
      ({ vacation, actor, comment }) =>
        audit.add({
          vacationId: vacation.id,
          actorId: actor.id,
          actorName: actor.name,
          action,
          comment: comment ?? null,
        }),
    ]),
  );

  async function history({ user, params }) {
    const vacation = await vacations.findById(parseId(params.id));
    if (!vacation) throw new NotFoundError('Vacation request not found');
    if (user.role !== ROLES.VALIDATOR && vacation.userId !== user.id) throw new ForbiddenError();
    const rows = await audit.findByVacation(vacation.id);
    return rows.map((r) => ({
      id: r.id,
      action: r.action,
      actorName: r.actorName,
      comment: r.comment,
      createdAt: r.createdAt,
    }));
  }

  return {
    name: 'audit',
    handlers: { 'vacation.history': history },
    listeners,
    routes: [{ method: 'GET', path: '/api/vacations/:id/history', request: 'vacation.history' }],
  };
}
