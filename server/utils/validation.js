import { HttpError } from '../middleware/httpError.js';

export function requireText(value, label, maxLength) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new HttpError(400, `${label} is required and must be at most ${maxLength} characters.`);
  }
  return value.trim();
}

export function requirePositiveNumber(value, label, max) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0 || (max && number > max)) {
    throw new HttpError(400, `${label} must be a positive number${max ? ` no greater than ${max}` : ''}.`);
  }
  return number;
}

export function requirePositiveInteger(value, label, max) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0 || (max && number > max)) {
    throw new HttpError(400, `${label} must be a positive whole number${max ? ` no greater than ${max}` : ''}.`);
  }
  return number;
}

export function requireCoordinate(value, label, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new HttpError(400, `${label} must be between ${min} and ${max}.`);
  }
  return number;
}
