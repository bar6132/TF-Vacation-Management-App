/**
 * Minimal path router: maps (method, path) to a route definition.
 * A route is declarative: { method, path, request, public?, roles?, status? }
 */
export class Router {
  #routes = [];

  add(route) {
    const keys = [];
    const source = route.path.replace(/:([A-Za-z]+)/g, (_, key) => {
      keys.push(key);
      return '([^/]+)';
    });
    this.#routes.push({ ...route, keys, pattern: new RegExp(`^${source}/?$`) });
  }

  /** @returns {{route, params} | {methodNotAllowed: true} | null} */
  match(method, pathname) {
    let pathExists = false;
    for (const route of this.#routes) {
      const m = route.pattern.exec(pathname);
      if (!m) continue;
      pathExists = true;
      if (route.method !== method) continue;
      const params = {};
      try {
        route.keys.forEach((key, i) => (params[key] = decodeURIComponent(m[i + 1])));
      } catch {
        return null; // malformed %-encoding (e.g. "/api/x/%E0%A4%A") -> 404, not a crash
      }
      return { route, params };
    }
    return pathExists ? { methodNotAllowed: true } : null;
  }
}
