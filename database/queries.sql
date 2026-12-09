USE rideflow;

-- INNER JOIN: every booking with its customer and assigned driver.
SELECT b.booking_id, c.full_name AS customer, d.full_name AS driver, b.booking_status
FROM bookings b
JOIN customers c ON c.customer_id = b.customer_id
JOIN driver_assignments da ON da.booking_id = b.booking_id
JOIN drivers d ON d.driver_id = da.driver_id
ORDER BY b.requested_at DESC;

-- LEFT JOIN: retain customers who have never booked.
SELECT c.customer_id, c.full_name, COUNT(b.booking_id) AS booking_count
FROM customers c
LEFT JOIN bookings b ON b.customer_id = c.customer_id
GROUP BY c.customer_id, c.full_name
ORDER BY booking_count DESC, c.full_name;

-- RIGHT JOIN: retain drivers even when they have no assignment.
SELECT d.driver_id, d.full_name, COUNT(da.assignment_id) AS assignment_count
FROM driver_assignments da
RIGHT JOIN drivers d ON d.driver_id = da.driver_id
GROUP BY d.driver_id, d.full_name
ORDER BY assignment_count DESC, d.full_name;

-- Multi-table join: full ride, fleet, location, and payment details.
SELECT b.booking_id, c.full_name AS customer, d.full_name AS driver,
       v.registration_number, vt.type_name, pickup.label AS pickup,
       dropoff.label AS dropoff, p.amount, p.payment_status
FROM bookings b
JOIN customers c ON c.customer_id = b.customer_id
JOIN driver_assignments da ON da.booking_id = b.booking_id
JOIN drivers d ON d.driver_id = da.driver_id
JOIN vehicles v ON v.vehicle_id = da.vehicle_id
JOIN vehicle_types vt ON vt.vehicle_type_id = b.vehicle_type_id
JOIN locations pickup ON pickup.location_id = b.pickup_location_id
JOIN locations dropoff ON dropoff.location_id = b.dropoff_location_id
LEFT JOIN payments p ON p.booking_id = b.booking_id
ORDER BY b.requested_at DESC;

-- Aggregate functions: count, revenue, average, maximum, and minimum fare.
SELECT COUNT(*) AS total_bookings,
       COALESCE(SUM(CASE WHEN p.payment_status = 'PAID' THEN p.amount ELSE 0 END), 0) AS revenue,
       COALESCE(AVG(b.estimated_fare), 0) AS average_fare,
       COALESCE(MAX(b.estimated_fare), 0) AS highest_fare,
       COALESCE(MIN(b.estimated_fare), 0) AS lowest_fare
FROM bookings b
LEFT JOIN payments p ON p.booking_id = b.booking_id;

-- GROUP BY and HAVING: drivers with more than two completed rides.
SELECT d.driver_id, d.full_name, COUNT(*) AS completed_rides
FROM drivers d
JOIN driver_assignments da ON da.driver_id = d.driver_id
JOIN bookings b ON b.booking_id = da.booking_id
WHERE b.booking_status = 'COMPLETED'
GROUP BY d.driver_id, d.full_name
HAVING COUNT(*) > 2
ORDER BY completed_rides DESC;

-- Subquery: customers above the average number of rides per customer.
SELECT c.customer_id, c.full_name, COUNT(b.booking_id) AS ride_count
FROM customers c
JOIN bookings b ON b.customer_id = c.customer_id
GROUP BY c.customer_id, c.full_name
HAVING COUNT(b.booking_id) > (
  SELECT AVG(customer_ride_count)
  FROM (
    SELECT COUNT(*) AS customer_ride_count
    FROM bookings
    GROUP BY customer_id
  ) ride_counts
);

-- Subquery: drivers with more completed rides than the average driver.
SELECT d.driver_id, d.full_name, COUNT(*) AS completed_rides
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
);

-- Subquery: highest-value booking (including ties).
SELECT b.booking_id, c.full_name AS customer, b.estimated_fare
FROM bookings b
JOIN customers c ON c.customer_id = b.customer_id
WHERE b.estimated_fare = (SELECT MAX(estimated_fare) FROM bookings);

-- GROUP BY: popularity of each vehicle category.
SELECT vt.type_name, COUNT(b.booking_id) AS bookings
FROM vehicle_types vt
LEFT JOIN bookings b ON b.vehicle_type_id = vt.vehicle_type_id
GROUP BY vt.vehicle_type_id, vt.type_name
ORDER BY bookings DESC;

-- EXPLAIN: show how the customer/date index can serve recent-history lookups.
EXPLAIN SELECT booking_id, requested_at, booking_status
FROM bookings
WHERE customer_id = 1
ORDER BY requested_at DESC
LIMIT 10;

-- CRUD examples. Keep DELETE limited to an unassigned, unpaid pending booking.
INSERT INTO locations (label, address, latitude, longitude)
VALUES ('Lab pickup', '1 Demo Street', 12.9716000, 77.5946000);
UPDATE bookings SET booking_status = 'CANCELLED'
WHERE booking_id = 999999 AND booking_status = 'ASSIGNED';
DELETE FROM bookings
WHERE booking_id = 999999
  AND booking_status = 'CANCELLED'
  AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.booking_id = bookings.booking_id)
  AND NOT EXISTS (SELECT 1 FROM driver_assignments da WHERE da.booking_id = bookings.booking_id);
