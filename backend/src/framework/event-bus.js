/**
 * Event bus: the heart of the backend.
 *
 * Two kinds of messages flow through it:
 *  - requests ("vacation.create"): exactly ONE handler answers, caller awaits the result.
 *    The HTTP layer turns every route into a request.
 *  - events ("vacation.approved"): facts that already happened. ANY number of
 *    listeners react (audit trail, notifications...). A failing listener is logged
 *    and never breaks the request that published the event.
 */
export class EventBus {
  #handlers = new Map();
  #listeners = new Map();

  constructor({ logger = console } = {}) {
    this.logger = logger;
  }

  /** Register the single handler for a request name. */
  handle(name, handler) {
    if (this.#handlers.has(name)) throw new Error(`Handler already registered for "${name}"`);
    this.#handlers.set(name, handler);
  }

  /** Subscribe to a domain event. */
  on(event, listener) {
    const list = this.#listeners.get(event) ?? [];
    list.push(listener);
    this.#listeners.set(event, list);
  }

  async request(name, message) {
    const handler = this.#handlers.get(name);
    if (!handler) throw new Error(`No handler registered for "${name}"`);
    return handler(message, this);
  }

  async publish(event, payload) {
    for (const listener of this.#listeners.get(event) ?? []) {
      try {
        await listener(payload, this);
      } catch (err) {
        this.logger.error(`[event-bus] listener for "${event}" failed:`, err);
      }
    }
  }

  hasHandler(name) {
    return this.#handlers.has(name);
  }
}
