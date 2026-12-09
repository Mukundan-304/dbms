import { Router } from 'express';
import { pool } from '../config/db.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { HttpError } from '../middleware/httpError.js';
import { requireAdmin, requireAuth } from '../middleware/requireAuth.js';
import { publishBookingStatus } from '../realtime/trackingSocket.js';
import { requirePositiveInteger, requirePositiveNumber, requireText } from '../utils/validation.js';

const router = Router();
router.use(requireAuth, requireAdmin);

router.get('/stats', asyncHandler(async (req, res) => {
  const [[totals]] = await pool.execute(
    `SELECT
       (SELECT COUNT(*) FROM customers) AS customers,
       (SELECT COUNT(*) FROM drivers) AS drivers,
       (SELECT COUNT(*) FROM vehicles) AS vehicles,
       (SELECT COUNT(*) FROM bookings) AS bookings,
       (SELECT COUNT(*) FROM drivers WHERE availability_status = 'AVAILABLE') AS activeDrivers,
       (SELECT COUNT(*) FROM bookings WHERE booking_status = 'COMPLETED') AS completed,
       (SELECT COUNT(*) FROM bookings WHERE booking_status = 'CANCELLED') AS cancelled,
       (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE payment_status = 'PAID') AS revenue`,
  );
  const [statuses] = await pool.execute(
    `SELECT booking_status AS status, COUNT(*) AS count
     FROM bookings GROUP BY booking_status ORDER BY count DESC`,
  );
  const [revenue] = await pool.execute(
    `SELECT DATE(paid_at) AS date, SUM(amount) AS revenue
     FROM payments WHERE payment_status = 'PAID' AND paid_at >= CURDATE() - INTERVAL 6 DAY
     GROUP BY DATE(paid_at) ORDER BY date`,
  );
  const [availability] = await pool.execute(
    `SELECT availability_status AS status, COUNT(*) AS count
     FROM vehicles GROUP BY availability_status ORDER BY status`,
  );
  const [recentBookings] = await pool.execute(
    `SELECT b.booking_id AS bookingId, c.full_name AS customer,
            pickup.label AS pickup, dropoff.label AS dropoff,
            b.requested_at AS requestedAt, b.booking_status AS status,
            b.estimated_fare AS fare
     FROM bookings b
     JOIN customers c ON c.customer_id = b.customer_id
     JOIN locations pickup ON pickup.location_id = b.pickup_location_id
     JOIN locations dropoff ON dropoff.location_id = b.dropoff_location_id
     ORDER BY b.requested_at DESC LIMIT 6`,
  );
  res.json({ totals, statuses, revenue, availability, recentBookings });
}));

router.get('/drivers', asyncHandler(async (req, res) => {
  const [drivers] = await pool.execute(
    `SELECT d.driver_id AS id, d.full_name AS name, d.email, d.phone,
            d.license_number AS licenseNumber, d.availability_status AS status,
            d.rating, v.vehicle_id AS vehicleId, v.registration_number AS registrationNumber,
            v.make_model AS vehicle, vt.type_name AS vehicleType
     FROM drivers d
     LEFT JOIN vehicles v ON v.driver_id = d.driver_id
     LEFT JOIN vehicle_types vt ON vt.vehicle_type_id = v.vehicle_type_id
     ORDER BY d.full_name`,
  );
  res.json({ drivers });
}));

router.get('/drivers/:id/rides', asyncHandler(async (req, res) => {
  const driverId = requirePositiveInteger(req.params.id, 'Driver ID');
  const [rides] = await pool.execute(
    `SELECT b.booking_id AS bookingId, b.requested_at AS requestedAt,
            b.booking_status AS status, b.estimated_fare AS fare,
            c.full_name AS customer, pickup.label AS pickup, dropoff.label AS dropoff,
            v.registration_number AS registrationNumber, p.payment_status AS paymentStatus
     FROM driver_assignments da
     JOIN bookings b ON b.booking_id = da.booking_id
     JOIN customers c ON c.customer_id = b.customer_id
     JOIN locations pickup ON pickup.location_id = b.pickup_location_id
     JOIN locations dropoff ON dropoff.location_id = b.dropoff_location_id
     JOIN vehicles v ON v.vehicle_id = da.vehicle_id
     LEFT JOIN payments p ON p.booking_id = b.booking_id
     WHERE da.driver_id = ?
     ORDER BY b.requested_at DESC LIMIT 50`,
    [driverId],
  );
  res.json({ rides });
}));

router.post('/drivers', asyncHandler(async (req, res) => {
  const name = requireText(req.body.name, 'Driver name', 120);
  const email = requireText(req.body.email, 'Email', 190).toLowerCase();
  const phone = requireText(req.body.phone, 'Phone', 24);
  const licenseNumber = requireText(req.body.licenseNumber, 'License number', 50);
  const [result] = await pool.execute(
    'INSERT INTO drivers (full_name, email, phone, license_number) VALUES (?, ?, ?, ?)',
    [name, email, phone, licenseNumber],
  );
  res.status(201).json({ driverId: result.insertId });
}));

router.patch('/drivers/:id/status', asyncHandler(async (req, res) => {
  const driverId = requirePositiveInteger(req.params.id, 'Driver ID');
  const status = req.body.status;
  if (!['AVAILABLE', 'OFFLINE'].includes(status)) {
    throw new HttpError(400, 'Driver status must be AVAILABLE or OFFLINE.');
  }
  const [result] = await pool.execute(
    `UPDATE drivers SET availability_status = ?
     WHERE driver_id = ? AND availability_status <> 'ON_TRIP'`,
    [status, driverId],
  );
  if (!result.affectedRows) {
    throw new HttpError(409, 'Driver is on a ride or could not be found.');
  }
  res.json({ message: 'Driver availability updated.' });
}));

router.get('/vehicles', asyncHandler(async (req, res) => {
  const [vehicles] = await pool.execute(
    `SELECT v.vehicle_id AS id, v.registration_number AS registrationNumber,
            v.make_model AS vehicle, v.seat_capacity AS seats,
            v.availability_status AS status, vt.type_name AS type,
            v.driver_id AS driverId, d.full_name AS driverName
     FROM vehicles v
     JOIN vehicle_types vt ON vt.vehicle_type_id = v.vehicle_type_id
     LEFT JOIN drivers d ON d.driver_id = v.driver_id
     ORDER BY v.vehicle_id`,
  );
  const [types] = await pool.execute(
    'SELECT vehicle_type_id AS id, type_name AS name, seat_capacity AS seats FROM vehicle_types ORDER BY vehicle_type_id',
  );
  const [drivers] = await pool.execute(
    `SELECT driver_id AS id, full_name AS name
     FROM drivers WHERE availability_status <> 'ON_TRIP' ORDER BY full_name`,
  );
  res.json({ vehicles, types, drivers });
}));

router.post('/vehicles', asyncHandler(async (req, res) => {
  const vehicleTypeId = requirePositiveInteger(req.body.vehicleTypeId, 'Vehicle category', 255);
  const driverId = requirePositiveInteger(req.body.driverId, 'Driver');
  const registrationNumber = requireText(req.body.registrationNumber, 'Registration number', 20).toUpperCase();
  const makeModel = requireText(req.body.makeModel, 'Vehicle model', 100);
  const seats = requirePositiveInteger(req.body.seats, 'Seat capacity', 12);
  const [[type]] = await pool.execute(
    'SELECT seat_capacity AS seats FROM vehicle_types WHERE vehicle_type_id = ?',
    [vehicleTypeId],
  );
  if (!type) {
    throw new HttpError(400, 'Vehicle category not found.');
  }
  if (seats < type.seats) {
    throw new HttpError(400, `This category requires at least ${type.seats} seats.`);
  }
  const [[driver]] = await pool.execute(
    'SELECT availability_status AS status FROM drivers WHERE driver_id = ?',
    [driverId],
  );
  if (!driver || driver.status === 'ON_TRIP') {
    throw new HttpError(409, 'Choose an existing driver who is not currently on a ride.');
  }
  await pool.execute(
    `INSERT INTO vehicles
       (vehicle_type_id, driver_id, registration_number, make_model, seat_capacity)
     VALUES (?, ?, ?, ?, ?)`,
    [vehicleTypeId, driverId, registrationNumber, makeModel, seats],
  );
  res.status(201).json({ message: 'Vehicle added to the fleet.' });
}));

router.delete('/vehicles/:id', asyncHandler(async (req, res) => {
  const vehicleId = requirePositiveNumber(req.params.id, 'Vehicle ID');
  const [result] = await pool.execute(
    `DELETE FROM vehicles
     WHERE vehicle_id = ? AND availability_status <> 'ON_TRIP'
       AND NOT EXISTS (
         SELECT 1 FROM driver_assignments da WHERE da.vehicle_id = vehicles.vehicle_id
       )`,
    [vehicleId],
  );
  if (!result.affectedRows) {
    throw new HttpError(409, 'Only vehicles with no ride history and no active ride can be removed.');
  }
  res.json({ message: 'Vehicle removed from the fleet.' });
}));

router.patch('/bookings/:id/status', asyncHandler(async (req, res) => {
  const bookingId = requirePositiveNumber(req.params.id, 'Booking ID');
  const status = req.body.status;
  if (!['IN_PROGRESS', 'COMPLETED', 'CANCELLED'].includes(status)) {
    throw new HttpError(400, 'Select a valid next booking status.');
  }
  const [result] = await pool.execute(
    `UPDATE bookings SET booking_status = ?
     WHERE booking_id = ? AND booking_status IN ('ASSIGNED', 'IN_PROGRESS')`,
    [status, bookingId],
  );
  if (!result.affectedRows) {
    throw new HttpError(409, 'Booking was not found or is already closed.');
  }
  publishBookingStatus(bookingId, status);
  res.json({ message: `Booking marked ${status.toLowerCase().replace('_', ' ')}.` });
}));

router.patch('/payments/:bookingId', asyncHandler(async (req, res) => {
  const bookingId = requirePositiveNumber(req.params.bookingId, 'Booking ID');
  const method = req.body.paymentMethod;
  if (!['CASH', 'CARD', 'WALLET'].includes(method)) {
    throw new HttpError(400, 'Select a supported simulated payment method.');
  }
  const [result] = await pool.execute(
    `UPDATE payments p
     JOIN bookings b ON b.booking_id = p.booking_id
     SET p.payment_method = ?
     WHERE p.booking_id = ? AND p.payment_status = 'PENDING'
       AND b.booking_status NOT IN ('CANCELLED', 'COMPLETED')`,
    [method, bookingId],
  );
  if (!result.affectedRows) {
    throw new HttpError(409, 'Payment is not pending or booking cannot be changed.');
  }
  res.json({ message: 'Payment method updated. No real charge was made.' });
}));

export default router;
