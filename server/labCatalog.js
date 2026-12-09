export const labQueries = [
  {
    id: 'inner-join',
    label: 'INNER JOIN · ride roster',
    group: 'Joins',
    description: 'Bookings with their customer and assigned driver.',
    sql: `SELECT b.booking_id, c.full_name AS customer, d.full_name AS driver, b.booking_status
FROM bookings b
JOIN customers c ON c.customer_id = b.customer_id
JOIN driver_assignments da ON da.booking_id = b.booking_id
JOIN drivers d ON d.driver_id = da.driver_id
ORDER BY b.requested_at DESC
LIMIT 12`,
  },
  {
    id: 'left-join',
    label: 'LEFT JOIN · every customer',
    group: 'Joins',
    description: 'Customers remain in the result even when they have no rides.',
    sql: `SELECT c.customer_id, c.full_name, COUNT(b.booking_id) AS booking_count
FROM customers c
LEFT JOIN bookings b ON b.customer_id = c.customer_id
GROUP BY c.customer_id, c.full_name
ORDER BY booking_count DESC, c.full_name`,
  },
  {
    id: 'right-join',
    label: 'RIGHT JOIN · every driver',
    group: 'Joins',
    description: 'Drivers remain in the result even when they have no assignments.',
    sql: `SELECT d.driver_id, d.full_name, COUNT(da.assignment_id) AS assignment_count
FROM driver_assignments da
RIGHT JOIN drivers d ON d.driver_id = da.driver_id
GROUP BY d.driver_id, d.full_name
ORDER BY assignment_count DESC, d.full_name`,
  },
  {
    id: 'full-ride',
    label: 'Multi-table · complete ride',
    group: 'Joins',
    description: 'A normalized ride assembled across customers, locations, fleet, and payment.',
    sql: `SELECT b.booking_id, c.full_name AS customer, d.full_name AS driver,
       v.registration_number, vt.type_name AS vehicle_type,
       pickup.label AS pickup, dropoff.label AS dropoff, p.amount, p.payment_status
FROM bookings b
JOIN customers c ON c.customer_id = b.customer_id
JOIN driver_assignments da ON da.booking_id = b.booking_id
JOIN drivers d ON d.driver_id = da.driver_id
JOIN vehicles v ON v.vehicle_id = da.vehicle_id
JOIN vehicle_types vt ON vt.vehicle_type_id = b.vehicle_type_id
JOIN locations pickup ON pickup.location_id = b.pickup_location_id
JOIN locations dropoff ON dropoff.location_id = b.dropoff_location_id
LEFT JOIN payments p ON p.booking_id = b.booking_id
ORDER BY b.requested_at DESC
LIMIT 12`,
  },
  {
    id: 'aggregates',
    label: 'Aggregates · fare overview',
    group: 'Analytics',
    description: 'COUNT, SUM, AVG, MAX, and MIN computed by MySQL.',
    sql: `SELECT COUNT(*) AS total_bookings,
       COALESCE(SUM(CASE WHEN p.payment_status = 'PAID' THEN p.amount ELSE 0 END), 0) AS revenue,
       COALESCE(AVG(b.estimated_fare), 0) AS average_fare,
       COALESCE(MAX(b.estimated_fare), 0) AS highest_fare,
       COALESCE(MIN(b.estimated_fare), 0) AS lowest_fare
FROM bookings b
LEFT JOIN payments p ON p.booking_id = b.booking_id`,
  },
  {
    id: 'having',
    label: 'GROUP BY + HAVING · busy drivers',
    group: 'Analytics',
    description: 'Filter aggregated groups to drivers with more than two completed rides.',
    sql: `SELECT d.driver_id, d.full_name, COUNT(*) AS completed_rides
FROM drivers d
JOIN driver_assignments da ON da.driver_id = d.driver_id
JOIN bookings b ON b.booking_id = da.booking_id
WHERE b.booking_status = 'COMPLETED'
GROUP BY d.driver_id, d.full_name
HAVING COUNT(*) > 2
ORDER BY completed_rides DESC`,
  },
  {
    id: 'above-average-customers',
    label: 'Subquery · frequent customers',
    group: 'Analytics',
    description: 'Customers whose ride count is above the average count among active customers.',
    sql: `SELECT c.customer_id, c.full_name, COUNT(b.booking_id) AS ride_count
FROM customers c
JOIN bookings b ON b.customer_id = c.customer_id
GROUP BY c.customer_id, c.full_name
HAVING COUNT(b.booking_id) > (
  SELECT AVG(ride_count)
  FROM (SELECT COUNT(*) AS ride_count FROM bookings GROUP BY customer_id) counts
)`,
  },
  {
    id: 'revenue-by-driver',
    label: 'GROUP BY · revenue by driver',
    group: 'Analytics',
    description: 'Completed-ride revenue grouped by assigned driver.',
    sql: `SELECT d.full_name AS driver,
       COUNT(CASE WHEN b.booking_status = 'COMPLETED' THEN 1 END) AS completed_rides,
       COALESCE(SUM(CASE WHEN b.booking_status = 'COMPLETED' THEN b.final_fare END), 0) AS revenue
FROM drivers d
LEFT JOIN driver_assignments da ON da.driver_id = d.driver_id
LEFT JOIN bookings b ON b.booking_id = da.booking_id
GROUP BY d.driver_id, d.full_name
ORDER BY revenue DESC`,
  },
  {
    id: 'vehicle-type-popularity',
    label: 'GROUP BY · most booked vehicle',
    group: 'Analytics',
    description: 'Rank vehicle categories by the number of bookings.',
    sql: `SELECT vt.type_name AS vehicle_type, COUNT(b.booking_id) AS bookings
FROM vehicle_types vt
LEFT JOIN bookings b ON b.vehicle_type_id = vt.vehicle_type_id
GROUP BY vt.vehicle_type_id, vt.type_name
ORDER BY bookings DESC, vt.type_name`,
  },
  {
    id: 'above-average-drivers',
    label: 'Subquery · above-average drivers',
    group: 'Analytics',
    description: 'Find drivers with more completed rides than the average driver.',
    sql: `SELECT d.driver_id, d.full_name, COUNT(*) AS completed_rides
FROM drivers d
JOIN driver_assignments da ON da.driver_id = d.driver_id
JOIN bookings b ON b.booking_id = da.booking_id
WHERE b.booking_status = 'COMPLETED'
GROUP BY d.driver_id, d.full_name
HAVING COUNT(*) > (
  SELECT AVG(completed_count)
  FROM (
    SELECT COUNT(*) AS completed_count
    FROM driver_assignments da2
    JOIN bookings b2 ON b2.booking_id = da2.booking_id
    WHERE b2.booking_status = 'COMPLETED'
    GROUP BY da2.driver_id
  ) ride_counts
)`,
  },
  {
    id: 'highest-fare',
    label: 'Subquery · highest-value booking',
    group: 'Analytics',
    description: 'Return every ride tied at the maximum estimated fare.',
    sql: `SELECT b.booking_id, c.full_name AS customer,
       b.estimated_fare AS fare, b.booking_status
FROM bookings b
JOIN customers c ON c.customer_id = b.customer_id
WHERE b.estimated_fare = (SELECT MAX(estimated_fare) FROM bookings)
ORDER BY b.booking_id`,
  },
  {
    id: 'booking-history-plan',
    label: 'INDEX · customer ride history',
    group: 'Indexing',
    description: 'Read one customer’s rides in date order using the customer/date composite index.',
    sql: `SELECT booking_id, requested_at, booking_status
FROM bookings
WHERE customer_id = 1
ORDER BY requested_at DESC
LIMIT 10`,
  },
];
