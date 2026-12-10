import { isIsoDate } from './dates.js';
import { ValidationError } from './errors.js';

const INT4_MAX = 2_147_483_647; // PostgreSQL `integer`: a bigger id would make the query fail (500)
const MAX_PAGE = 1_000_000;

/** Plain decimal digits only: rejects "1e3", "0x10", " 5", "-1", "5.0" that Number() would accept. */
const toDigits = (value) => (typeof value === 'number' ? String(value) : value);
const isDigits = (value) => typeof toDigits(value) === 'string' && /^\d{1,15}$/.test(toDigits(value));

export function parseId(value, name = 'id') {
  const n = isDigits(value) ? Number(value) : NaN;
  if (!Number.isInteger(n) || n <= 0 || n > INT4_MAX) throw new ValidationError(`${name} must be a positive integer`);
  return n;
}

export function parseOptionalString(value, name, maxLength = 500) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') throw new ValidationError(`${name} must be a string`);
  const trimmed = value.trim();
  if (trimmed.length > maxLength) throw new ValidationError(`${name} is too long (max ${maxLength})`);
  return trimmed || null;
}

export function parseIsoDate(value, name) {
  if (!isIsoDate(value)) throw new ValidationError(`${name} must be a valid date (YYYY-MM-DD)`);
  return value;
}

export function parsePage(query, { defaultSize = 10, maxSize = 50 } = {}) {
  const page = query.page === undefined ? 1 : isDigits(query.page) ? Number(query.page) : NaN;
  const pageSize = query.pageSize === undefined ? defaultSize : isDigits(query.pageSize) ? Number(query.pageSize) : NaN;
  if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) throw new ValidationError(`page must be between 1 and ${MAX_PAGE}`);
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > maxSize) {
    throw new ValidationError(`pageSize must be between 1 and ${maxSize}`);
  }
  return { page, pageSize };
}
