import { EVENTS, ROLES } from '../../shared/constants.js';

const range = (v) => `${v.startDate} to ${v.endDate}`;

/**
 * Feature: in-app notifications, driven entirely by domain events.
 *  - new request  -> every validator is notified
 *  - approved/rejected -> the requester is notified (with the validator's comment)
 */
export function notificationModule({ notifications, users }) {
  const listeners = {
    [EVENTS.VACATION_CREATED]: async ({ vacation, actor }) => {
      for (const validator of await users.findByRole(ROLES.VALIDATOR)) {
        await notifications.add({
          userId: validator.id,
          vacationId: vacation.id,
          message: `${actor.name} requested vacation ${range(vacation)}`,
        });
      }
    },
    [EVENTS.VACATION_APPROVED]: ({ vacation, comment }) =>
      notifications.add({
        userId: vacation.userId,
        vacationId: vacation.id,
        message: `Your vacation ${range(vacation)} was approved${comment ? `: ${comment}` : ''}`,
      }),
    [EVENTS.VACATION_REJECTED]: ({ vacation, comment }) =>
      notifications.add({
        userId: vacation.userId,
        vacationId: vacation.id,
        message: `Your vacation ${range(vacation)} was rejected: ${comment}`,
      }),
  };

  async function list({ user }) {
    const rows = await notifications.findForUser(user.id);
    return {
      unread: rows.filter((n) => !n.readAt).length,
      items: rows.map((n) => ({
        id: n.id,
        message: n.message,
        vacationId: n.vacationId,
        read: Boolean(n.readAt),
        createdAt: n.createdAt,
      })),
    };
  }

  async function markAllRead({ user }) {
    await notifications.markAllRead(user.id);
  }

  return {
    name: 'notifications',
    handlers: { 'notification.list': list, 'notification.readAll': markAllRead },
    listeners,
    routes: [
      { method: 'GET', path: '/api/notifications', request: 'notification.list' },
      { method: 'POST', path: '/api/notifications/read-all', request: 'notification.readAll' },
    ],
  };
}
