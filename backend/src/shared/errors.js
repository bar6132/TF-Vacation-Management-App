/** Base error: carries the HTTP status and a stable machine-readable code. */
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message, details) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(401, 'UNAUTHORIZED', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You are not allowed to do this', code = 'FORBIDDEN') {
    super(403, code, message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Not found') {
    super(404, 'NOT_FOUND', message);
  }
}

export class ConflictError extends AppError {
  constructor(message, code = 'CONFLICT', details) {
    super(409, code, message, details);
  }
}

export class PayloadTooLargeError extends AppError {
  constructor() {
    super(413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
    // The rest of the upload is never read, so do not reuse this connection.
    this.headers = { Connection: 'close' };
  }
}

export class TooManyRequestsError extends AppError {
  constructor(retryAfterSeconds) {
    super(429, 'TOO_MANY_REQUESTS', `Too many failed attempts. Try again in ${retryAfterSeconds}s.`);
    this.headers = { 'Retry-After': String(retryAfterSeconds) };
  }
}

/** A business rule was violated (request is well formed, but not allowed). */
export class RuleError extends AppError {
  constructor(code, message, details) {
    super(422, code, message, details);
  }
}
