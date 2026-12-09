import { Router } from 'express';
import { pool } from '../config/db.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { HttpError } from '../middleware/httpError.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { createBooking, getBookingHistory, cancelBooking } from '../services/bookingService.js';
import { publishBookingStatus } from '../realtime/trackingSocket.js';
import { requireCoordinate, requirePositiveInteger, requirePositiveNumber, requireText } from '../utils/validation.js';
import { estimateDistanceKm } from '../../shared/route.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  if (req.user.role === 'ADMIN') {
    const [bookings] = await pool.execute(
      `SELECT b.booking_id AS bookingId, b.requested_at AS requestedAt,
              b.booking_status AS status, b.estimated_fare AS fare,
              c.full_name AS customer, pickup.label AS pickup, dropoff.label AS dropoff,
              d.full_name AS driverName, v.registration_number AS registrationNumber,
              p.payment_method AS paymentMethod, p.payment_status AS paymentStatus
       FROM bookings b
       JOIN customers c ON c.customer_id = b.customer_id
       JOIN locations pickup ON pickup.location_id = b.pickup_location_id
       JOIN locations dropoff ON dropoff.location_id = b.dropoff_location_id
       LEFT JOIN driver_assignments da ON da.booking_id = b.booking_id
       LEFT JOIN drivers d ON d.driver_id = da.driver_id
       LEFT JOIN vehicles v ON v.vehicle_id = da.vehicle_id
       LEFT JOIN payments p ON p.booking_id = b.booking_id
       ORDER BY b.requested_at DESC LIMIT 100`,
    );
    return res.json({ bookings });
  }
  return res.json({ bookings: await getBookingHistory(req.user.id) });
}));

router.post('/', asyncHandler(async (req, res) => {
  const pickup = {
    label: requireText(req.body.pickup?.label, 'Pickup name', 100),
    address: requireText(req.body.pickup?.address, 'Pickup address', 255),
    latitude: requireCoordinate(req.body.pickup?.latitude, 'Pickup latitude', -90, 90),
    longitude: requireCoordinate(req.body.pickup?.longitude, 'Pickup longitude', -180, 180),
  };
  const dropoff = {
    label: requireText(req.body.dropoff?.label, 'Destination name', 100),
    address: requireText(req.body.dropoff?.address, 'Destination address', 255),
    latitude: requireCoordinate(req.body.dropoff?.latitude, 'Destination latitude', -90, 90),
    longitude: requireCoordinate(req.body.dropoff?.longitude, 'Destination longitude', -180, 180),
  };
  if (pickup.label === dropoff.label) {
    throw new HttpError(400, 'Choose two different pickup and destination locations.');
  }
  const input = {
    vehicleTypeId: requirePositiveInteger(req.body.vehicleTypeId, 'Vehicle category', 255),
    distanceKm: requirePositiveNumber(estimateDistanceKm(pickup, dropoff), 'Distance', 1000),
    pickup,
    dropoff,
    paymentMethod: req.body.paymentMethod || 'CASH',
  };
  if (!['CASH', 'CARD', 'WALLET'].includes(input.paymentMethod)) {
    throw new HttpError(400, 'Choose a supported simulated payment method.');
  }
  const booking = await createBooking(req.user.id, input);
  return res.status(201).json({ booking });
}));

router.post('/:bookingId/cancel', asyncHandler(async (req, res) => {
  const bookingId = requirePositiveInteger(req.params.bookingId, 'Booking ID');
  await cancelBooking(bookingId, req.user.id);
  publishBookingStatus(bookingId, 'CANCELLED');
  return res.json({ message: 'Ride cancelled. The assigned car is available again.' });
}));

router.post('/:bookingId/review', asyncHandler(async (req, res) => {
  const bookingId = requirePositiveInteger(req.params.bookingId, 'Booking ID');
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new HttpError(400, 'Rating must be a whole number between 1 and 5.');
  }
  const comment = typeof req.body.comment === 'string' ? req.body.comment.trim().slice(0, 500) : null;
  const [result] = await pool.execute(
    'INSERT INTO reviews (booking_id, rating, comment) SELECT booking_id, ?, ? FROM bookings WHERE booking_id = ? AND customer_id = ?',
    [rating, comment, bookingId, req.user.id],
  );
  if (result.affectedRows !== 1) {
    throw new HttpError(404, 'Completed ride not found for this customer.');
  }
  return res.status(201).json({ message: 'Thanks for sharing your ride feedback.' });
}));

router.patch('/:bookingId/payment-method', asyncHandler(async (req, res) => {
  const bookingId = requirePositiveInteger(req.params.bookingId, 'Booking ID');
  const method = req.body.paymentMethod;
  if (!['CASH', 'CARD', 'WALLET'].includes(method)) {
    throw new HttpError(400, 'Select a supported simulated payment method.');
  }
  const admin = req.user.role === 'ADMIN';
  const ownershipFilter = admin ? '' : 'AND b.customer_id = ?';
  const values = admin ? [method, bookingId] : [method, bookingId, req.user.id];
  const [result] = await pool.execute(
    `UPDATE payments p
     JOIN bookings b ON b.booking_id = p.booking_id
     SET p.payment_method = ?
     WHERE p.booking_id = ? ${ownershipFilter}
       AND p.payment_status = 'PENDING'
       AND b.booking_status IN ('ASSIGNED', 'IN_PROGRESS')`,
    values,
  );
  if (!result.affectedRows) {
    throw new HttpError(409, 'Payment is not pending, the ride is closed, or the booking does not belong to this customer.');
  }
  return res.json({ message: 'Payment method updated. No real charge was made.' });
}));

export default router;
