import { HttpError } from '../middleware/httpError.js';
import { requireCoordinate } from './validation.js';

function boundedNumber(value, label, min, max) {
  if ((typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '') {
    throw new HttpError(400, `${label} must be a number between ${min} and ${max}.`);
  }
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new HttpError(400, `${label} must be a number between ${min} and ${max}.`);
  }
  return number;
}

export function validateLocation(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Location data must be an object.');
  }
  const latitude = requireCoordinate(body.latitude, 'Latitude', -90, 90);
  const longitude = requireCoordinate(body.longitude, 'Longitude', -180, 180);
  const speed = boundedNumber(body.speed, 'Speed', 0, 250);
  const heading = boundedNumber(body.heading, 'Heading', 0, 359.999999);
  return { latitude, longitude, speed, heading };
}
