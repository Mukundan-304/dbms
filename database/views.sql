USE rideflow;

CREATE OR REPLACE VIEW completed_rides_view AS
SELECT
  b.booking_id,
  b.customer_id,
  c.full_name AS customer_name,
  da.driver_id,
  d.full_name AS driver_name,
  v.vehicle_id,
  v.registration_number,
  vt.type_name AS vehicle_type,
  b.pickup_location_id,
  pickup.label AS pickup_label,
  b.dropoff_location_id,
  dropoff.label AS dropoff_label,
  b.estimated_distance_km,
  COALESCE(b.final_fare, b.estimated_fare) AS fare,
  b.completed_at
FROM bookings b
JOIN customers c ON c.customer_id = b.customer_id
JOIN driver_assignments da ON da.booking_id = b.booking_id
JOIN drivers d ON d.driver_id = da.driver_id
JOIN vehicles v ON v.vehicle_id = da.vehicle_id
JOIN vehicle_types vt ON vt.vehicle_type_id = b.vehicle_type_id
JOIN locations pickup ON pickup.location_id = b.pickup_location_id
JOIN locations dropoff ON dropoff.location_id = b.dropoff_location_id
WHERE b.booking_status = 'COMPLETED';

CREATE OR REPLACE VIEW customer_booking_history AS
SELECT
  b.booking_id,
  b.customer_id,
  b.requested_at,
  b.booking_status,
  b.estimated_distance_km,
  COALESCE(b.final_fare, b.estimated_fare) AS fare,
  pickup.label AS pickup,
  dropoff.label AS dropoff,
  vt.type_name AS vehicle_type,
  p.payment_method,
  p.payment_status,
  p.transaction_reference
FROM bookings b
JOIN locations pickup ON pickup.location_id = b.pickup_location_id
JOIN locations dropoff ON dropoff.location_id = b.dropoff_location_id
JOIN vehicle_types vt ON vt.vehicle_type_id = b.vehicle_type_id
LEFT JOIN payments p ON p.booking_id = b.booking_id;

CREATE OR REPLACE VIEW driver_performance_view AS
SELECT
  d.driver_id,
  d.full_name,
  d.availability_status,
  d.rating,
  COUNT(CASE WHEN b.booking_status = 'COMPLETED' THEN 1 END) AS completed_rides,
  COUNT(b.booking_id) AS assigned_rides,
  COALESCE(SUM(CASE WHEN b.booking_status = 'COMPLETED' THEN COALESCE(b.final_fare, b.estimated_fare) END), 0) AS revenue
FROM drivers d
LEFT JOIN driver_assignments da ON da.driver_id = d.driver_id
LEFT JOIN bookings b ON b.booking_id = da.booking_id
GROUP BY d.driver_id, d.full_name, d.availability_status, d.rating;

CREATE OR REPLACE VIEW revenue_summary_view AS
SELECT
  DATE(paid_at) AS revenue_date,
  COUNT(*) AS paid_rides,
  SUM(amount) AS revenue,
  AVG(amount) AS average_fare
FROM payments
WHERE payment_status = 'PAID'
GROUP BY DATE(paid_at);
