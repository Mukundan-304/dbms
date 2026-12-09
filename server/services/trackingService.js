import { config } from '../config/env.js';
import { getDriverLocationsCollection } from '../config/mongodb.js';
import { pool } from '../config/db.js';
import { HttpError } from '../middleware/httpError.js';

async function findAssignedBooking(bookingId, user) {
  const ownerFilter = user.role === 'ADMIN' ? '' : 'AND b.customer_id = ?';
  const values = user.role === 'ADMIN' ? [bookingId] : [bookingId, user.id];
  const [rows] = await pool.execute(
    `SELECT b.booking_id AS bookingId, b.booking_status AS status,
            da.driver_id AS driverId, d.full_name AS driverName,
            pickup.label AS pickupLabel, pickup.latitude AS pickupLatitude,
            pickup.longitude AS pickupLongitude,
            dropoff.label AS destinationLabel, dropoff.latitude AS destinationLatitude,
            dropoff.longitude AS destinationLongitude
     FROM bookings b
     JOIN driver_assignments da ON da.booking_id = b.booking_id
     JOIN drivers d ON d.driver_id = da.driver_id
     JOIN locations pickup ON pickup.location_id = b.pickup_location_id
     JOIN locations dropoff ON dropoff.location_id = b.dropoff_location_id
     WHERE b.booking_id = ? ${ownerFilter}`,
    values,
  );
  if (!rows.length) {
    throw new HttpError(404, 'Ride not found.');
  }
  return rows[0];
}

function serializeLocation(document) {
  return {
    driverId: document.driver_id,
    bookingId: document.booking_id,
    latitude: document.latitude,
    longitude: document.longitude,
    speed: document.speed,
    heading: document.heading,
    timestamp: document.timestamp.toISOString(),
  };
}

export async function getTrackingSnapshot(bookingId, user) {
  const booking = await findAssignedBooking(bookingId, user);
  const collection = await getDriverLocationsCollection();
  const documents = await collection.find({ booking_id: String(booking.bookingId) })
    .sort({ timestamp: -1 })
    .limit(150)
    .toArray();
  const locations = documents.reverse().map(serializeLocation);
  return {
    bookingId: String(booking.bookingId),
    status: booking.status,
    driver: { id: String(booking.driverId), name: booking.driverName },
    pickup: {
      label: booking.pickupLabel,
      latitude: Number(booking.pickupLatitude),
      longitude: Number(booking.pickupLongitude),
    },
    destination: {
      label: booking.destinationLabel,
      latitude: Number(booking.destinationLatitude),
      longitude: Number(booking.destinationLongitude),
    },
    locations,
    retentionDays: config.trackingRetentionDays,
  };
}

export async function recordDemoLocation(bookingId, location) {
  const [rows] = await pool.execute(
    `SELECT b.booking_id AS bookingId, b.booking_status AS status,
            da.driver_id AS driverId
     FROM bookings b
     JOIN driver_assignments da ON da.booking_id = b.booking_id
     WHERE b.booking_id = ?`,
    [bookingId],
  );
  const booking = rows[0];
  if (!booking) {
    throw new HttpError(404, 'Ride with an assigned driver not found.');
  }
  if (booking.status !== 'IN_PROGRESS') {
    throw new HttpError(409, 'Start the ride before sending location updates.');
  }

  const timestamp = new Date();
  const document = {
    driver_id: String(booking.driverId),
    booking_id: String(booking.bookingId),
    ...location,
    timestamp,
  };
  const collection = await getDriverLocationsCollection();
  await collection.insertOne(document);
  return serializeLocation(document);
}

export async function getTrackingArchitecture() {
  const collection = await getDriverLocationsCollection();
  const indexes = await collection.listIndexes().toArray();
  return {
    collection: collection.collectionName,
    retentionDays: config.trackingRetentionDays,
    indexes: indexes.map(({ name, key, expireAfterSeconds }) => ({
      name,
      key,
      expireAfterSeconds: expireAfterSeconds ?? null,
    })),
  };
}
