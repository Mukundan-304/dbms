export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const databaseUnavailable = [
    'ECONNREFUSED',
    'ETIMEDOUT',
    'PROTOCOL_CONNECTION_LOST',
    'ER_ACCESS_DENIED_ERROR',
    'ER_BAD_DB_ERROR',
  ].includes(error.code);
  const schemaUnavailable = [
    'ER_BAD_FIELD_ERROR',
    'ER_NO_SUCH_TABLE',
    'ER_SP_DOES_NOT_EXIST',
    'ER_TRG_DOES_NOT_EXIST',
  ].includes(error.code);
  const mongoUnavailable = typeof error.name === 'string' && error.name.startsWith('Mongo');
  const status = error.status || (error.code === 'ER_DUP_ENTRY' ? 409 : databaseUnavailable || mongoUnavailable ? 503 : 500);
  const message = error.code === 'ER_DUP_ENTRY'
    ? 'An account with that email or phone number already exists.'
    : databaseUnavailable
      ? 'RideFlow cannot connect to MySQL. Check the DB_* values in .env and confirm the MySQL service is running.'
      : mongoUnavailable
        ? 'RideFlow cannot access MongoDB tracking data. Check MONGODB_URI and the MongoDB service.'
      : schemaUnavailable
        ? 'The RideFlow database schema is incomplete. Run the database scripts from README.md.'
        : status === 500
          ? 'Something went wrong while processing this request.'
          : error.message;

  if (status >= 500) {
    console.error(error);
  }

  return res.status(status).json({ error: message });
}
