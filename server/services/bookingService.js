import { pool } from '../config/db.js';

export async function createBooking(customerId, input) {
  const connection = await pool.getConnection();
  try {
    await connection.execute(
      'CALL book_taxi(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, @booking_id, @driver_id, @vehicle_id)',
      [
        customerId,
        input.vehicleTypeId,
        input.distanceKm,
        input.pickup.label,
        input.pickup.address,
        input.pickup.latitude,
        input.pickup.longitude,
        input.dropoff.label,
        input.dropoff.address,
        input.dropoff.latitude,
        input.dropoff.longitude,
        input.paymentMethod,
      ],
    );
    const [[ids]] = await connection.query(
      'SELECT @booking_id AS bookingId, @driver_id AS driverId, @vehicle_id AS vehicleId',
    );
    const [[booking]] = await connection.execute(
      `SELECT b.booking_id AS bookingId, b.booking_status AS status,
              b.estimated_fare AS fare, b.estimated_distance_km AS distanceKm,
              d.full_name AS driverName, d.phone AS driverPhone,
              v.registration_number AS registrationNumber, v.make_model AS vehicle
       FROM bookings b
       JOIN driver_assignments da ON da.booking_id = b.booking_id
       JOIN drivers d ON d.driver_id = da.driver_id
       JOIN vehicles v ON v.vehicle_id = da.vehicle_id
       WHERE b.booking_id = ? AND b.customer_id = ?`,
      [ids.bookingId, customerId],
    );
    return booking;
  } finally {
    connection.release();
  }
}

export async function getBookingHistory(customerId) {
  const [bookings] = await pool.execute(
    `SELECT b.booking_id AS bookingId, b.requested_at AS requestedAt,
            b.booking_status AS status, b.estimated_distance_km AS distanceKm,
            COALESCE(b.final_fare, b.estimated_fare) AS fare,
            pickup.label AS pickup, dropoff.label AS dropoff,
            vt.type_name AS vehicleType, p.payment_method AS paymentMethod,
            p.payment_status AS paymentStatus, p.transaction_reference AS transactionReference,
            d.full_name AS driverName, v.registration_number AS registrationNumber,
            v.make_model AS vehicle, r.review_id AS reviewId
     FROM bookings b
     JOIN locations pickup ON pickup.location_id = b.pickup_location_id
     JOIN locations dropoff ON dropoff.location_id = b.dropoff_location_id
     JOIN vehicle_types vt ON vt.vehicle_type_id = b.vehicle_type_id
     LEFT JOIN driver_assignments da ON da.booking_id = b.booking_id
     LEFT JOIN drivers d ON d.driver_id = da.driver_id
     LEFT JOIN vehicles v ON v.vehicle_id = da.vehicle_id
     LEFT JOIN payments p ON p.booking_id = b.booking_id
     LEFT JOIN reviews r ON r.booking_id = b.booking_id
     WHERE b.customer_id = ?
     ORDER BY b.requested_at DESC`,
    [customerId],
  );
  return bookings;
}

export async function cancelBooking(bookingId, customerId) {
  const connection = await pool.getConnection();
  try {
    await connection.execute('CALL cancel_booking(?, ?)', [bookingId, customerId]);
  } finally {
    connection.release();
  }
}
