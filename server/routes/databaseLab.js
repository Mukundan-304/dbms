import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { pool } from '../config/db.js';
import { getMongoLabCollection } from '../config/mongodb.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { HttpError } from '../middleware/httpError.js';
import { requireAdmin, requireAuth } from '../middleware/requireAuth.js';
import { labQueries } from '../labCatalog.js';
import { requirePositiveInteger, requirePositiveNumber, requireText } from '../utils/validation.js';

const router = Router();
router.use(requireAuth, requireAdmin);

const procedures = [
  { id: 'book_taxi', label: 'BookTaxi', description: 'Locks an available driver and vehicle, creates the complete ride and payment, then commits or rolls back.' },
  { id: 'cancel_booking', label: 'CancelBooking', description: 'Validates ownership and state, cancels the ride, and releases assigned resources.' },
  { id: 'get_customer_booking_history', label: 'GetCustomerBookingHistory', description: 'Returns a customer booking history using the normalized history view.' },
  { id: 'get_driver_performance', label: 'GetDriverPerformance', description: 'Returns per-driver completed rides and revenue from the performance view.' },
];

const browsableTables = new Set([
  'customers',
  'drivers',
  'vehicle_types',
  'vehicles',
  'locations',
  'bookings',
  'driver_assignments',
  'payments',
  'reviews',
  'booking_status_audit',
]);
const tablePageSize = 50;
const mongoDocumentLimit = 100;

function documentId(value) {
  if (!/^[\da-f]{24}$/i.test(value)) {
    throw new HttpError(400, 'Choose a valid MongoDB document ID.');
  }
  return new ObjectId(value);
}

function documentFields(body) {
  return {
    title: requireText(body.title, 'Title', 100),
    description: requireText(body.description, 'Description', 1000),
  };
}

function serializeMongoDocument({ _id, ...document }) {
  return { id: _id.toHexString(), ...document };
}

router.get('/mongodb/documents', asyncHandler(async (req, res) => {
  const collection = await getMongoLabCollection();
  const documents = await collection.find({}, {
    projection: { title: 1, description: 1, createdAt: 1, updatedAt: 1 },
  }).sort({ updatedAt: -1 }).limit(mongoDocumentLimit).toArray();
  res.json({ documents: documents.map(serializeMongoDocument) });
}));

router.post('/mongodb/documents', asyncHandler(async (req, res) => {
  const fields = documentFields(req.body);
  const collection = await getMongoLabCollection();
  const now = new Date();
  const document = { ...fields, createdAt: now, updatedAt: now };
  const result = await collection.insertOne(document);
  res.status(201).json({ document: serializeMongoDocument({ _id: result.insertedId, ...document }) });
}));

router.put('/mongodb/documents/:id', asyncHandler(async (req, res) => {
  const id = documentId(req.params.id);
  const fields = documentFields(req.body);
  const collection = await getMongoLabCollection();
  const result = await collection.updateOne(
    { _id: id },
    { $set: { ...fields, updatedAt: new Date() } },
  );
  if (!result.matchedCount) {
    throw new HttpError(404, 'MongoDB document not found.');
  }
  const document = await collection.findOne({ _id: id });
  if (!document) {
    throw new HttpError(404, 'MongoDB document not found.');
  }
  res.json({ document: serializeMongoDocument(document) });
}));

router.delete('/mongodb/documents/:id', asyncHandler(async (req, res) => {
  const id = documentId(req.params.id);
  const collection = await getMongoLabCollection();
  const result = await collection.deleteOne({ _id: id });
  if (!result.deletedCount) {
    throw new HttpError(404, 'MongoDB document not found.');
  }
  res.json({ id: req.params.id, result: 'MongoDB document deleted.' });
}));

router.get('/schema', asyncHandler(async (req, res) => {
  const [columns] = await pool.execute(
    `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName,
            COLUMN_TYPE AS columnType, IS_NULLABLE AS nullable,
            COLUMN_KEY AS columnKey, COLUMN_DEFAULT AS defaultValue,
            EXTRA AS extra
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
     ORDER BY TABLE_NAME, ORDINAL_POSITION`,
  );
  const [relationships] = await pool.execute(
    `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName,
            REFERENCED_TABLE_NAME AS referencedTable,
            REFERENCED_COLUMN_NAME AS referencedColumn
     FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL
     ORDER BY TABLE_NAME, COLUMN_NAME`,
  );
  const [indexes] = await pool.execute(
    `SELECT TABLE_NAME AS tableName, INDEX_NAME AS indexName,
            COLUMN_NAME AS columnName, NON_UNIQUE AS nonUnique
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
     ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX`,
  );
  const [triggers] = await pool.execute(
    `SELECT TRIGGER_NAME AS name, EVENT_MANIPULATION AS event,
            EVENT_OBJECT_TABLE AS tableName, ACTION_TIMING AS timing,
            ACTION_STATEMENT AS statement
     FROM information_schema.TRIGGERS
     WHERE TRIGGER_SCHEMA = DATABASE()
     ORDER BY EVENT_OBJECT_TABLE, ACTION_TIMING, TRIGGER_NAME`,
  );
  const [routines] = await pool.execute(
    `SELECT ROUTINE_NAME AS name, ROUTINE_TYPE AS type, SQL_DATA_ACCESS AS dataAccess
     FROM information_schema.ROUTINES
     WHERE ROUTINE_SCHEMA = DATABASE()
     ORDER BY ROUTINE_NAME`,
  );
  const [views] = await pool.execute(
    `SELECT TABLE_NAME AS name
     FROM information_schema.VIEWS
     WHERE TABLE_SCHEMA = DATABASE()
     ORDER BY TABLE_NAME`,
  );
  res.json({ columns, relationships, indexes, triggers, routines, views });
}));

router.get('/tables/:tableName', asyncHandler(async (req, res) => {
  const { tableName } = req.params;
  if (!browsableTables.has(tableName)) {
    throw new HttpError(404, 'Choose a RideFlow table from the table browser.');
  }
  const page = req.query.page === undefined
    ? 1
    : requirePositiveInteger(req.query.page, 'Page number', 100000);
  const offset = (page - 1) * tablePageSize;
  const [metadata] = await pool.execute(
    `SELECT COLUMN_NAME AS name, COLUMN_KEY AS columnKey
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
     ORDER BY ORDINAL_POSITION`,
    [tableName],
  );
  if (!metadata.length) {
    throw new HttpError(404, 'The selected table does not exist in the RideFlow database.');
  }
  const columns = metadata.filter((column) => column.name !== 'password_hash');
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM \`${tableName}\``);
  const orderBy = metadata
    .filter((column) => column.columnKey === 'PRI')
    .map((column) => `\`${column.name}\``)
    .join(', ');
  const orderClause = orderBy ? ` ORDER BY ${orderBy}` : '';
  const selectedColumns = columns.map((column) => `\`${column.name}\``).join(', ');
  const [rows] = await pool.execute(
    `SELECT ${selectedColumns} FROM \`${tableName}\`${orderClause} LIMIT ? OFFSET ?`,
    [tablePageSize, offset],
  );
  res.json({
    tableName,
    columns: columns.map((column) => column.name),
    rows,
    page,
    pageSize: tablePageSize,
    total,
  });
}));

router.get('/queries', (req, res) => {
  res.json({
    queries: labQueries.map(({ id, label, group, description, sql }) => ({
      id, label, group, description, sql,
    })),
  });
});

router.post('/queries/:id', asyncHandler(async (req, res) => {
  const query = labQueries.find((candidate) => candidate.id === req.params.id);
  if (!query) {
    throw new HttpError(404, 'Choose a query from the SQL lab catalog.');
  }
  const [rows] = await pool.execute(query.sql);
  res.json({ query: query.id, rows });
}));

router.get('/procedures', asyncHandler(async (req, res) => {
  const definitions = await Promise.all(procedures.map(async (procedure) => {
    const [rows] = await pool.query(`SHOW CREATE PROCEDURE \`${procedure.id}\``);
    const definition = rows[0]?.['Create Procedure'];
    if (typeof definition !== 'string') {
      throw new Error(`MySQL did not return the definition for procedure ${procedure.id}.`);
    }
    return {
      ...procedure,
      definition: definition.replace(/^CREATE DEFINER=.*? PROCEDURE/i, 'CREATE PROCEDURE'),
    };
  }));
  res.json({ procedures: definitions });
}));

router.post('/procedures/:id/run', asyncHandler(async (req, res) => {
  const procedure = procedures.find((candidate) => candidate.id === req.params.id);
  if (!procedure) {
    throw new HttpError(404, 'Choose a stored procedure from the catalog.');
  }
  if (procedure.id === 'get_customer_booking_history') {
    const [resultSets] = await pool.execute('CALL get_customer_booking_history(?)', [req.user.id]);
    return res.json({ procedure: procedure.id, rows: resultSets[0] });
  }
  if (procedure.id === 'get_driver_performance') {
    const driverId = requirePositiveInteger(req.body.driverId, 'Driver ID');
    const [resultSets] = await pool.execute('CALL get_driver_performance(?)', [driverId]);
    return res.json({ procedure: procedure.id, rows: resultSets[0] });
  }
  if (procedure.id === 'cancel_booking') {
    const bookingId = requirePositiveInteger(req.body.bookingId, 'Booking ID');
    await pool.execute('CALL cancel_booking(?, ?)', [bookingId, req.user.id]);
    return res.json({ procedure: procedure.id, result: 'Booking cancelled in MySQL.' });
  }

  throw new HttpError(400, 'BookTaxi requires pickup and destination details; use Book a ride to create a booking.');
}));

router.post('/transactions', asyncHandler(async (req, res) => {
  const mode = req.body.mode;
  if (!['commit', 'rollback'].includes(mode)) {
    throw new HttpError(400, 'Choose COMMIT or ROLLBACK.');
  }
  const connection = await pool.getConnection();
  let finished = false;
  try {
    await connection.beginTransaction();
    const [[choice]] = await connection.execute(
      `SELECT d.driver_id AS driverId, v.vehicle_id AS vehicleId,
              v.vehicle_type_id AS vehicleTypeId, vt.base_fare AS baseFare,
              vt.per_km_rate AS perKmRate
       FROM drivers d
       JOIN vehicles v ON v.driver_id = d.driver_id
       JOIN vehicle_types vt ON vt.vehicle_type_id = v.vehicle_type_id
       WHERE d.availability_status = 'AVAILABLE'
         AND v.availability_status = 'AVAILABLE'
       ORDER BY d.driver_id, v.vehicle_id
       LIMIT 1 FOR UPDATE`,
    );
    if (!choice) {
      throw new HttpError(409, 'No available driver and vehicle for the transaction example.');
    }

    await connection.execute(
      `INSERT INTO locations (label, address, latitude, longitude)
       VALUES ('Database Lab', '1 Transaction Way, Bengaluru', 12.9716000, 77.5946000)
       ON DUPLICATE KEY UPDATE location_id = LAST_INSERT_ID(location_id)`,
    );
    const pickupId = (await connection.execute('SELECT LAST_INSERT_ID() AS id'))[0][0].id;
    await connection.execute(
      `INSERT INTO locations (label, address, latitude, longitude)
       VALUES ('Commit Point', '2 Transaction Way, Bengaluru', 12.9750000, 77.6000000)
       ON DUPLICATE KEY UPDATE location_id = LAST_INSERT_ID(location_id)`,
    );
    const dropoffId = (await connection.execute('SELECT LAST_INSERT_ID() AS id'))[0][0].id;

    const distance = 4.2;
    const fare = Number((choice.baseFare + choice.perKmRate * distance).toFixed(2));
    const [bookingResult] = await connection.execute(
      `INSERT INTO bookings
         (customer_id, vehicle_type_id, pickup_location_id, dropoff_location_id,
          estimated_distance_km, estimated_fare)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.user.id, choice.vehicleTypeId, pickupId, dropoffId, distance, fare],
    );
    const bookingId = bookingResult.insertId;
    await connection.execute(
      'INSERT INTO driver_assignments (booking_id, driver_id, vehicle_id) VALUES (?, ?, ?)',
      [bookingId, choice.driverId, choice.vehicleId],
    );
    await connection.execute(
      'INSERT INTO payments (booking_id, amount, payment_method, payment_status) VALUES (?, ?, ?, ?)',
      [bookingId, fare, 'CASH', 'PENDING'],
    );

    if (mode === 'commit') {
      await connection.execute(
        'UPDATE bookings SET booking_status = ? WHERE booking_id = ?',
        ['COMPLETED', bookingId],
      );
      await connection.commit();
      finished = true;
      return res.json({
        mode,
        bookingId,
        result: 'COMMIT persisted the demo ride, audit entry, payment, and restored availability.',
      });
    }

    await connection.rollback();
    finished = true;
    const [[persisted]] = await connection.execute(
      'SELECT COUNT(*) AS count FROM bookings WHERE booking_id = ?',
      [bookingId],
    );
    return res.json({
      mode,
      bookingId,
      persisted: persisted.count > 0,
      result: 'ROLLBACK discarded the ride and its related writes.',
    });
  } finally {
    if (!finished) {
      await connection.rollback();
    }
    connection.release();
  }
}));

router.post('/constraints-demo', asyncHandler(async (req, res) => {
  const connection = await pool.getConnection();
  let finished = false;
  try {
    await connection.beginTransaction();
    await connection.execute(
      `INSERT INTO locations (label, address, latitude, longitude)
       VALUES ('Valid constraint sample', '3 Integrity Street', 12.9716000, 77.5946000)`,
    );
    let invalidRowRejected = false;
    let databaseMessage = '';
    try {
      await connection.execute(
        `INSERT INTO locations (label, address, latitude, longitude)
         VALUES ('Invalid constraint sample', 'Nowhere', 120, 77.5946000)`,
      );
    } catch (error) {
      if (error.code !== 'ER_CHECK_CONSTRAINT_VIOLATED' && error.errno !== 3819) {
        throw error;
      }
      invalidRowRejected = true;
      databaseMessage = error.sqlMessage;
    }
    await connection.rollback();
    finished = true;
    return res.json({
      validInsertAccepted: true,
      invalidRowRejected,
      databaseMessage,
      persisted: false,
      result: 'Both test writes were rolled back; the invalid coordinate was checked by MySQL.',
    });
  } finally {
    if (!finished) {
      await connection.rollback();
    }
    connection.release();
  }
}));

router.get('/explain/:id', asyncHandler(async (req, res) => {
  const query = labQueries.find((candidate) => candidate.id === req.params.id);
  if (!query || !['booking-history-plan', 'left-join', 'revenue-by-driver'].includes(query.id)) {
    throw new HttpError(404, 'Choose a supported read-only query to explain.');
  }
  const [rows] = await pool.execute(`EXPLAIN ${query.sql}`);
  res.json({ query: query.id, rows });
}));

router.get('/constraints', asyncHandler(async (req, res) => {
  const [constraints] = await pool.execute(
    `SELECT TABLE_NAME AS tableName, CONSTRAINT_NAME AS name,
            CONSTRAINT_TYPE AS type
     FROM information_schema.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE()
     ORDER BY TABLE_NAME, CONSTRAINT_TYPE, CONSTRAINT_NAME`,
  );
  const [checks] = await pool.execute(
    `SELECT tc.TABLE_NAME AS tableName, tc.CONSTRAINT_NAME AS name,
            cc.CHECK_CLAUSE AS clause
     FROM information_schema.TABLE_CONSTRAINTS tc
     JOIN information_schema.CHECK_CONSTRAINTS cc
       ON cc.CONSTRAINT_SCHEMA = tc.CONSTRAINT_SCHEMA
      AND cc.CONSTRAINT_NAME = tc.CONSTRAINT_NAME
     WHERE tc.CONSTRAINT_SCHEMA = DATABASE()
       AND tc.CONSTRAINT_TYPE = 'CHECK'
     ORDER BY tc.TABLE_NAME, tc.CONSTRAINT_NAME`,
  );
  res.json({ constraints, checks });
}));

router.get('/normalization', (req, res) => {
  res.json({
    forms: [
      {
        form: '1NF',
        title: 'One value per field',
        example: 'A booking stores one pickup_location_id and one dropoff_location_id. Ride locations are separate rows; a comma-separated address list is never stored in a booking.',
        tables: ['bookings', 'locations'],
      },
      {
        form: '2NF',
        title: 'Every non-key attribute depends on the whole key',
        example: 'driver_assignments uses its own assignment_id and records a booking, driver, and vehicle together. Vehicle details are not repeated on every assignment row.',
        tables: ['driver_assignments', 'drivers', 'vehicles'],
      },
      {
        form: '3NF',
        title: 'Non-key attributes depend only on the key',
        example: 'Vehicle type names and rates live once in vehicle_types. A vehicle stores vehicle_type_id, while bookings refer to the same category instead of copying its name and fare rates.',
        tables: ['vehicle_types', 'vehicles', 'bookings'],
      },
    ],
  });
});

export default router;
