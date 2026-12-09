import { ROLES } from '../../shared/constants.js';

export function userModule({ users }) {
  /** Validators use this list to filter requests by employee. */
  async function list() {
    const all = await users.list();
    return all.map((u) => ({ id: u.id, name: u.name, role: u.role }));
  }

  return {
    name: 'users',
    handlers: { 'user.list': list },
    routes: [{ method: 'GET', path: '/api/users', request: 'user.list', roles: [ROLES.VALIDATOR] }],
  };
}
