import { Router } from 'express';
import { pool } from '../config/db.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { HttpError } from '../middleware/httpError.js';
import { requireCoordinate, requirePositiveInteger, requirePositiveNumber } from '../utils/validation.js';
import { estimateDistanceKm } from '../../shared/route.js';

const router = Router();

router.get('/vehicle-types', asyncHandler(async (req, res) => {
  const [types] = await pool.execute(
    `SELECT vehicle_type_id AS id, type_name AS name, description, seat_capacity AS seats,
            base_fare AS baseFare, per_km_rate AS perKmRate
     FROM vehicle_types ORDER BY base_fare`,
  );
  res.json({ vehicleTypes: types });
}));

router.get('/vehicles/available', asyncHandler(async (req, res) => {
  const [vehicles] = await pool.execute(
    `SELECT v.vehicle_id AS id, v.registration_number AS registrationNumber,
            v.make_model AS vehicle, v.seat_capacity AS seats, vt.type_name AS type,
            d.full_name AS driverName, d.rating
     FROM vehicles v
     JOIN vehicle_types vt ON vt.vehicle_type_id = v.vehicle_type_id
     JOIN drivers d ON d.driver_id = v.driver_id
     WHERE v.availability_status = 'AVAILABLE' AND d.availability_status = 'AVAILABLE'
     ORDER BY vt.base_fare, d.rating DESC`,
  );
  res.json({ vehicles });
}));

router.get('/estimate', asyncHandler(async (req, res) => {
  const vehicleTypeId = requirePositiveInteger(req.query.vehicleTypeId, 'Vehicle type', 255);
  const pickup = {
    latitude: requireCoordinate(req.query.pickupLatitude, 'Pickup latitude', -90, 90),
    longitude: requireCoordinate(req.query.pickupLongitude, 'Pickup longitude', -180, 180),
  };
  const dropoff = {
    latitude: requireCoordinate(req.query.dropoffLatitude, 'Destination latitude', -90, 90),
    longitude: requireCoordinate(req.query.dropoffLongitude, 'Destination longitude', -180, 180),
  };
  const distanceKm = requirePositiveNumber(estimateDistanceKm(pickup, dropoff), 'Distance', 1000);
  const [[type]] = await pool.execute(
    `SELECT vehicle_type_id AS id, type_name AS name, seat_capacity AS seats,
            ROUND(base_fare + (per_km_rate * ?), 2) AS fare
     FROM vehicle_types WHERE vehicle_type_id = ?`,
    [distanceKm, vehicleTypeId],
  );
  if (!type) {
    throw new HttpError(404, 'Vehicle category not found.');
  }
  res.json({ estimate: { ...type, distanceKm } });
}));

export default router;
