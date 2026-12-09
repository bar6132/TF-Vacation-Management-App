import { isIsoDate } from './dates.js';
import { ValidationError } from './errors.js';

export function parseId(value, name = 'id') {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new ValidationError(`${name} must be a positive integer`);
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
  const page = query.page === undefined ? 1 : Number(query.page);
  const pageSize = query.pageSize === undefined ? defaultSize : Number(query.pageSize);
  if (!Number.isInteger(page) || page < 1) throw new ValidationError('page must be >= 1');
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > maxSize) {
    throw new ValidationError(`pageSize must be between 1 and ${maxSize}`);
  }
  return { page, pageSize };
}
