import { EventEmitter } from 'node:events';

/**
 * Event bus: the heart of the backend, built on Node's own `events` module.
 *
 * Two kinds of messages flow through it:
 *  - requests ("vacation.create"): exactly ONE handler answers, caller awaits the result.
 *    The HTTP layer turns every route into a request.
 *  - events ("vacation.approved"): facts that already happened. ANY number of
 *    listeners (registered on a Node EventEmitter) react: audit trail, notifications...
 *
 * Why not just `emitter.emit()`? It calls listeners synchronously and ignores their
 * promises, so a failing async listener would become an unhandled rejection and the
 * caller could not wait for it. `publish()` awaits each listener in order and isolates
 * failures: a broken listener is logged and never breaks the request that published.
 */
export class EventBus {
  #handlers = new Map();
  #emitter = new EventEmitter();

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
    this.#emitter.on(event, listener);
  }

  async request(name, message) {
    const handler = this.#handlers.get(name);
    if (!handler) throw new Error(`No handler registered for "${name}"`);
    return handler(message, this);
  }

  async publish(event, payload) {
    for (const listener of this.#emitter.listeners(event)) {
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
