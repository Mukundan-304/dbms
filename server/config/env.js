import 'dotenv/config';

const required = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];
const missing = required.filter((key) => !process.env[key]);

if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
}

if (process.env.JWT_SECRET.length < 24) {
  throw new Error('JWT_SECRET must be at least 24 characters long.');
}

const trackingRetentionDays = Number(process.env.TRACKING_RETENTION_DAYS || 7);
if (!Number.isInteger(trackingRetentionDays) || trackingRetentionDays < 1 || trackingRetentionDays > 3650) {
  throw new Error('TRACKING_RETENTION_DAYS must be a whole number between 1 and 3650.');
}

export const config = {
  port: Number(process.env.PORT || 4000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://127.0.0.1:5173',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  trackingRetentionDays,
};
