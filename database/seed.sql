USE rideflow;

INSERT INTO vehicle_types
  (vehicle_type_id, type_name, description, seat_capacity, base_fare, per_km_rate)
VALUES
  (1, 'Standard', 'Everyday city rides', 4, 55.00, 14.00),
  (2, 'Comfort', 'Extra room and a newer vehicle', 4, 80.00, 18.00),
  (3, 'XL', 'Room for groups and extra luggage', 6, 110.00, 23.00),
  (4, 'Premium', 'Executive vehicles for a refined ride', 4, 150.00, 30.00)
ON DUPLICATE KEY UPDATE description = VALUES(description), seat_capacity = VALUES(seat_capacity),
  base_fare = VALUES(base_fare), per_km_rate = VALUES(per_km_rate);

-- Demo account password: RideFlow!2026.
SET @demo_password_hash = '$2a$12$BGWZXQYeM9MtAoaslm8nbedTemC2Ie0UlskqZGa9GtzX2SrbF.B8e';
INSERT INTO customers (customer_id, full_name, email, phone, password_hash, role) VALUES
  (1, 'Aarav Sharma', 'aarav@example.com', '+919800000001', @demo_password_hash, 'ADMIN'),
  (2, 'Mira Patel', 'mira@example.com', '+919800000002', @demo_password_hash, 'CUSTOMER'),
  (3, 'Ishaan Rao', 'ishaan@example.com', '+919800000003', @demo_password_hash, 'CUSTOMER'),
  (4, 'Ananya Nair', 'ananya@example.com', '+919800000004', @demo_password_hash, 'CUSTOMER'),
  (5, 'Kabir Menon', 'kabir@example.com', '+919800000005', @demo_password_hash, 'CUSTOMER'),
  (6, 'Diya Iyer', 'diya@example.com', '+919800000006', @demo_password_hash, 'CUSTOMER'),
  (7, 'Arjun Reddy', 'arjun@example.com', '+919800000007', @demo_password_hash, 'CUSTOMER'),
  (8, 'Sara Thomas', 'sara@example.com', '+919800000008', @demo_password_hash, 'CUSTOMER'),
  (9, 'Dev Kulkarni', 'dev@example.com', '+919800000009', @demo_password_hash, 'CUSTOMER'),
  (10, 'Nisha Gupta', 'nisha@example.com', '+919800000010', @demo_password_hash, 'CUSTOMER'),
  (11, 'Vihaan Das', 'vihaan@example.com', '+919800000011', @demo_password_hash, 'CUSTOMER'),
  (12, 'Leela Krishnan', 'leela@example.com', '+919800000012', @demo_password_hash, 'CUSTOMER'),
  (13, 'Rohan Shah', 'rohan@example.com', '+919800000013', @demo_password_hash, 'CUSTOMER'),
  (14, 'Tara Bose', 'tara@example.com', '+919800000014', @demo_password_hash, 'CUSTOMER'),
  (15, 'Neil Joseph', 'neil@example.com', '+919800000015', @demo_password_hash, 'CUSTOMER'),
  (16, 'Kavya Shetty', 'kavya@example.com', '+919800000016', @demo_password_hash, 'CUSTOMER'),
  (17, 'Aditya Verma', 'aditya@example.com', '+919800000017', @demo_password_hash, 'CUSTOMER'),
  (18, 'Pooja Sinha', 'pooja@example.com', '+919800000018', @demo_password_hash, 'CUSTOMER')
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), phone = VALUES(phone), role = VALUES(role);

INSERT INTO drivers
  (driver_id, full_name, email, phone, license_number, availability_status, rating)
VALUES
  (1, 'Ravi Kumar', 'ravi.driver@example.com', '+919811000001', 'KA-DL-10001', 'AVAILABLE', 4.92),
  (2, 'Sanjay Bhat', 'sanjay.driver@example.com', '+919811000002', 'KA-DL-10002', 'AVAILABLE', 4.84),
  (3, 'Farhan Ali', 'farhan.driver@example.com', '+919811000003', 'KA-DL-10003', 'AVAILABLE', 4.96),
  (4, 'Meera Pai', 'meera.driver@example.com', '+919811000004', 'KA-DL-10004', 'AVAILABLE', 4.89),
  (5, 'Prakash Gowda', 'prakash.driver@example.com', '+919811000005', 'KA-DL-10005', 'AVAILABLE', 4.79),
  (6, 'Joseph Mathew', 'joseph.driver@example.com', '+919811000006', 'KA-DL-10006', 'AVAILABLE', 4.91),
  (7, 'Kiran Desai', 'kiran.driver@example.com', '+919811000007', 'KA-DL-10007', 'ON_TRIP', 4.87),
  (8, 'Asha Ramesh', 'asha.driver@example.com', '+919811000008', 'KA-DL-10008', 'ON_TRIP', 4.98),
  (9, 'Naveen Hegde', 'naveen.driver@example.com', '+919811000009', 'KA-DL-10009', 'ON_TRIP', 4.81)
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), availability_status = VALUES(availability_status),
  rating = VALUES(rating);

INSERT INTO vehicles
  (vehicle_id, vehicle_type_id, driver_id, registration_number, make_model, seat_capacity, availability_status)
VALUES
  (1, 1, 1, 'KA-01-AB-4101', 'Maruti Suzuki Dzire', 4, 'AVAILABLE'),
  (2, 1, 2, 'KA-03-CD-4102', 'Hyundai Aura', 4, 'AVAILABLE'),
  (3, 1, 3, 'KA-05-EF-4103', 'Honda Amaze', 4, 'AVAILABLE'),
  (4, 2, 4, 'KA-01-GH-5201', 'Honda City', 4, 'AVAILABLE'),
  (5, 2, 5, 'KA-03-IJ-5202', 'Hyundai Verna', 4, 'AVAILABLE'),
  (6, 2, 6, 'KA-05-KL-5203', 'Toyota Etios', 4, 'AVAILABLE'),
  (7, 3, 7, 'KA-01-MN-6301', 'Kia Carens', 6, 'ON_TRIP'),
  (8, 3, 8, 'KA-03-OP-6302', 'Toyota Innova', 6, 'ON_TRIP'),
  (9, 4, 9, 'KA-05-QR-7401', 'Mercedes-Benz E-Class', 4, 'ON_TRIP')
ON DUPLICATE KEY UPDATE vehicle_type_id = VALUES(vehicle_type_id), driver_id = VALUES(driver_id),
  make_model = VALUES(make_model), availability_status = VALUES(availability_status);

-- Standby fleet keeps three vehicles available in every category for the demo.
INSERT INTO drivers
  (driver_id, full_name, email, phone, license_number, rating)
VALUES
  (10, 'Demo Driver 10', 'fleet.driver10@rideflow.local', '+919811000010', 'KA-DL-10010', 4.90),
  (11, 'Demo Driver 11', 'fleet.driver11@rideflow.local', '+919811000011', 'KA-DL-10011', 4.90),
  (12, 'Demo Driver 12', 'fleet.driver12@rideflow.local', '+919811000012', 'KA-DL-10012', 4.90),
  (13, 'Demo Driver 13', 'fleet.driver13@rideflow.local', '+919811000013', 'KA-DL-10013', 4.90),
  (14, 'Demo Driver 14', 'fleet.driver14@rideflow.local', '+919811000014', 'KA-DL-10014', 4.90),
  (15, 'Demo Driver 15', 'fleet.driver15@rideflow.local', '+919811000015', 'KA-DL-10015', 4.90),
  (16, 'Demo Driver 16', 'fleet.driver16@rideflow.local', '+919811000016', 'KA-DL-10016', 4.90),
  (17, 'Demo Driver 17', 'fleet.driver17@rideflow.local', '+919811000017', 'KA-DL-10017', 4.90),
  (18, 'Demo Driver 18', 'fleet.driver18@rideflow.local', '+919811000018', 'KA-DL-10018', 4.90),
  (19, 'Demo Driver 19', 'fleet.driver19@rideflow.local', '+919811000019', 'KA-DL-10019', 4.90),
  (20, 'Demo Driver 20', 'fleet.driver20@rideflow.local', '+919811000020', 'KA-DL-10020', 4.90),
  (21, 'Demo Driver 21', 'fleet.driver21@rideflow.local', '+919811000021', 'KA-DL-10021', 4.90)
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), email = VALUES(email),
  phone = VALUES(phone), license_number = VALUES(license_number), rating = VALUES(rating);

INSERT INTO vehicles
  (vehicle_id, vehicle_type_id, driver_id, registration_number, make_model, seat_capacity)
VALUES
  (10, 1, 10, 'KA-99-RF-1010', 'Maruti Suzuki Dzire', 4),
  (11, 1, 11, 'KA-99-RF-1011', 'Hyundai Aura', 4),
  (12, 1, 12, 'KA-99-RF-1012', 'Honda Amaze', 4),
  (13, 2, 13, 'KA-99-RF-1020', 'Honda City', 4),
  (14, 2, 14, 'KA-99-RF-1021', 'Hyundai Verna', 4),
  (15, 2, 15, 'KA-99-RF-1022', 'Toyota Etios', 4),
  (16, 3, 16, 'KA-99-RF-1030', 'Kia Carens', 6),
  (17, 3, 17, 'KA-99-RF-1031', 'Toyota Innova', 6),
  (18, 3, 18, 'KA-99-RF-1032', 'Mahindra Marazzo', 6),
  (19, 4, 19, 'KA-99-RF-1040', 'Mercedes-Benz E-Class', 4),
  (20, 4, 20, 'KA-99-RF-1041', 'BMW 5 Series', 4),
  (21, 4, 21, 'KA-99-RF-1042', 'Audi A6', 4)
ON DUPLICATE KEY UPDATE vehicle_type_id = VALUES(vehicle_type_id), driver_id = VALUES(driver_id),
  make_model = VALUES(make_model);

INSERT INTO locations (location_id, label, address, latitude, longitude) VALUES
  (1, 'Indiranagar', '100 Feet Road, Indiranagar, Bengaluru', 12.9784000, 77.6408000),
  (2, 'MG Road', 'Mahatma Gandhi Road, Bengaluru', 12.9756000, 77.6066000),
  (3, 'Bengaluru Airport', 'Kempegowda International Airport, Devanahalli', 13.1986000, 77.7066000),
  (4, 'Koramangala', '80 Feet Road, Koramangala, Bengaluru', 12.9352000, 77.6245000),
  (5, 'Cubbon Park', 'Kasturba Road, Bengaluru', 12.9763000, 77.5929000),
  (6, 'Whitefield', 'ITPL Main Road, Whitefield, Bengaluru', 12.9698000, 77.7500000),
  (7, 'Jayanagar', '4th Block, Jayanagar, Bengaluru', 12.9250000, 77.5838000),
  (8, 'Bengaluru City Station', 'Seshadri Road, Bengaluru', 12.9767000, 77.5713000),
  (9, 'Malleshwaram', 'Sampige Road, Malleshwaram, Bengaluru', 13.0035000, 77.5709000),
  (10, 'HSR Layout', '27th Main Road, HSR Layout, Bengaluru', 12.9116000, 77.6389000),
  (11, 'Electronic City', 'Hosur Road, Electronic City, Bengaluru', 12.8452000, 77.6602000),
  (12, 'Lalbagh', 'Lalbagh Botanical Garden, Bengaluru', 12.9507000, 77.5848000)
ON DUPLICATE KEY UPDATE address = VALUES(address), latitude = VALUES(latitude), longitude = VALUES(longitude);

INSERT INTO bookings
  (booking_id, customer_id, vehicle_type_id, pickup_location_id, dropoff_location_id,
   estimated_distance_km, estimated_fare, final_fare, booking_status, requested_at, completed_at)
VALUES
  (1, 1, 1, 1, 2, 7.40, 158.60, 158.60, 'COMPLETED', NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 20 DAY + INTERVAL 35 MINUTE),
  (2, 2, 2, 3, 6, 18.20, 407.60, 407.60, 'COMPLETED', NOW() - INTERVAL 19 DAY, NOW() - INTERVAL 19 DAY + INTERVAL 55 MINUTE),
  (3, 3, 1, 4, 7, 8.10, 168.40, 168.40, 'COMPLETED', NOW() - INTERVAL 18 DAY, NOW() - INTERVAL 18 DAY + INTERVAL 31 MINUTE),
  (4, 4, 3, 3, 4, 39.50, 1018.50, 1018.50, 'COMPLETED', NOW() - INTERVAL 17 DAY, NOW() - INTERVAL 17 DAY + INTERVAL 72 MINUTE),
  (5, 5, 1, 5, 8, 3.80, 108.20, 108.20, 'COMPLETED', NOW() - INTERVAL 16 DAY, NOW() - INTERVAL 16 DAY + INTERVAL 21 MINUTE),
  (6, 6, 2, 6, 1, 21.60, 468.80, 468.80, 'COMPLETED', NOW() - INTERVAL 15 DAY, NOW() - INTERVAL 15 DAY + INTERVAL 49 MINUTE),
  (7, 7, 1, 7, 2, 6.30, 143.20, 143.20, 'COMPLETED', NOW() - INTERVAL 14 DAY, NOW() - INTERVAL 14 DAY + INTERVAL 30 MINUTE),
  (8, 8, 2, 8, 3, 36.20, 731.60, 731.60, 'COMPLETED', NOW() - INTERVAL 13 DAY, NOW() - INTERVAL 13 DAY + INTERVAL 63 MINUTE),
  (9, 9, 1, 9, 5, 4.60, 119.40, 119.40, 'COMPLETED', NOW() - INTERVAL 12 DAY, NOW() - INTERVAL 12 DAY + INTERVAL 25 MINUTE),
  (10, 10, 3, 10, 11, 17.50, 512.50, 512.50, 'COMPLETED', NOW() - INTERVAL 11 DAY, NOW() - INTERVAL 11 DAY + INTERVAL 39 MINUTE),
  (11, 11, 1, 11, 4, 20.10, 336.40, 336.40, 'COMPLETED', NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY + INTERVAL 52 MINUTE),
  (12, 12, 2, 12, 6, 19.80, 436.40, 436.40, 'COMPLETED', NOW() - INTERVAL 9 DAY, NOW() - INTERVAL 9 DAY + INTERVAL 45 MINUTE),
  (13, 13, 1, 2, 1, 7.40, 158.60, 158.60, 'COMPLETED', NOW() - INTERVAL 8 DAY, NOW() - INTERVAL 8 DAY + INTERVAL 33 MINUTE),
  (14, 14, 3, 3, 10, 42.00, 1076.00, 1076.00, 'COMPLETED', NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 7 DAY + INTERVAL 70 MINUTE),
  (15, 15, 1, 4, 12, 8.90, 179.60, 179.60, 'COMPLETED', NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 6 DAY + INTERVAL 34 MINUTE),
  (16, 16, 2, 5, 7, 8.70, 236.60, 236.60, 'COMPLETED', NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 5 DAY + INTERVAL 27 MINUTE),
  (17, 17, 1, 6, 9, 13.20, 239.80, 239.80, 'COMPLETED', NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 4 DAY + INTERVAL 41 MINUTE),
  (18, 18, 3, 7, 3, 38.10, 986.30, 986.30, 'COMPLETED', NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY + INTERVAL 66 MINUTE),
  (19, 1, 1, 8, 2, 3.10, 98.40, 98.40, 'COMPLETED', NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY + INTERVAL 18 MINUTE),
  (20, 2, 2, 9, 10, 15.60, 360.80, 360.80, 'COMPLETED', NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY + INTERVAL 37 MINUTE),
  (21, 3, 1, 10, 7, 12.40, 228.60, 228.60, 'COMPLETED', NOW() - INTERVAL 18 HOUR, NOW() - INTERVAL 18 HOUR + INTERVAL 32 MINUTE),
  (22, 4, 4, 5, 3, 36.80, 1254.00, 1254.00, 'COMPLETED', NOW() - INTERVAL 16 HOUR, NOW() - INTERVAL 16 HOUR + INTERVAL 58 MINUTE),
  (23, 5, 1, 12, 4, 8.20, 169.80, 169.80, 'COMPLETED', NOW() - INTERVAL 14 HOUR, NOW() - INTERVAL 14 HOUR + INTERVAL 26 MINUTE),
  (24, 6, 2, 11, 6, 17.30, 391.40, 391.40, 'CANCELLED', NOW() - INTERVAL 12 HOUR, NULL),
  (25, 7, 3, 1, 3, 39.20, 1011.60, NULL, 'ASSIGNED', NOW() - INTERVAL 2 HOUR, NULL),
  (26, 8, 3, 4, 6, 19.80, 565.40, NULL, 'IN_PROGRESS', NOW() - INTERVAL 1 HOUR, NULL),
  (27, 9, 4, 2, 3, 38.00, 1290.00, NULL, 'ASSIGNED', NOW() - INTERVAL 25 MINUTE, NULL)
ON DUPLICATE KEY UPDATE booking_status = VALUES(booking_status), final_fare = VALUES(final_fare);

INSERT INTO driver_assignments (assignment_id, booking_id, driver_id, vehicle_id, assigned_at, released_at)
VALUES
  (1, 1, 1, 1, NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 20 DAY + INTERVAL 35 MINUTE),
  (2, 2, 4, 4, NOW() - INTERVAL 19 DAY, NOW() - INTERVAL 19 DAY + INTERVAL 55 MINUTE),
  (3, 3, 2, 2, NOW() - INTERVAL 18 DAY, NOW() - INTERVAL 18 DAY + INTERVAL 31 MINUTE),
  (4, 4, 7, 7, NOW() - INTERVAL 17 DAY, NOW() - INTERVAL 17 DAY + INTERVAL 72 MINUTE),
  (5, 5, 3, 3, NOW() - INTERVAL 16 DAY, NOW() - INTERVAL 16 DAY + INTERVAL 21 MINUTE),
  (6, 6, 5, 5, NOW() - INTERVAL 15 DAY, NOW() - INTERVAL 15 DAY + INTERVAL 49 MINUTE),
  (7, 7, 1, 1, NOW() - INTERVAL 14 DAY, NOW() - INTERVAL 14 DAY + INTERVAL 30 MINUTE),
  (8, 8, 6, 6, NOW() - INTERVAL 13 DAY, NOW() - INTERVAL 13 DAY + INTERVAL 63 MINUTE),
  (9, 9, 2, 2, NOW() - INTERVAL 12 DAY, NOW() - INTERVAL 12 DAY + INTERVAL 25 MINUTE),
  (10, 10, 8, 8, NOW() - INTERVAL 11 DAY, NOW() - INTERVAL 11 DAY + INTERVAL 39 MINUTE),
  (11, 11, 3, 3, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY + INTERVAL 52 MINUTE),
  (12, 12, 4, 4, NOW() - INTERVAL 9 DAY, NOW() - INTERVAL 9 DAY + INTERVAL 45 MINUTE),
  (13, 13, 1, 1, NOW() - INTERVAL 8 DAY, NOW() - INTERVAL 8 DAY + INTERVAL 33 MINUTE),
  (14, 14, 7, 7, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 7 DAY + INTERVAL 70 MINUTE),
  (15, 15, 2, 2, NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 6 DAY + INTERVAL 34 MINUTE),
  (16, 16, 5, 5, NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 5 DAY + INTERVAL 27 MINUTE),
  (17, 17, 3, 3, NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 4 DAY + INTERVAL 41 MINUTE),
  (18, 18, 8, 8, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY + INTERVAL 66 MINUTE),
  (19, 19, 1, 1, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY + INTERVAL 18 MINUTE),
  (20, 20, 6, 6, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY + INTERVAL 37 MINUTE),
  (21, 21, 2, 2, NOW() - INTERVAL 18 HOUR, NOW() - INTERVAL 18 HOUR + INTERVAL 32 MINUTE),
  (22, 22, 9, 9, NOW() - INTERVAL 16 HOUR, NOW() - INTERVAL 16 HOUR + INTERVAL 58 MINUTE),
  (23, 23, 3, 3, NOW() - INTERVAL 14 HOUR, NOW() - INTERVAL 14 HOUR + INTERVAL 26 MINUTE),
  (24, 24, 4, 4, NOW() - INTERVAL 12 HOUR, NOW() - INTERVAL 12 HOUR + INTERVAL 5 MINUTE),
  (25, 25, 7, 7, NOW() - INTERVAL 2 HOUR, NULL),
  (26, 26, 8, 8, NOW() - INTERVAL 1 HOUR, NULL),
  (27, 27, 9, 9, NOW() - INTERVAL 25 MINUTE, NULL)
ON DUPLICATE KEY UPDATE released_at = VALUES(released_at);

INSERT INTO payments
  (payment_id, booking_id, amount, payment_method, payment_status, transaction_reference, paid_at)
VALUES
  (1, 1, 158.60, 'CARD', 'PAID', 'RF-SEED-0001', NOW() - INTERVAL 20 DAY),
  (2, 2, 407.60, 'WALLET', 'PAID', 'RF-SEED-0002', NOW() - INTERVAL 19 DAY),
  (3, 3, 168.40, 'CASH', 'PAID', 'RF-SEED-0003', NOW() - INTERVAL 18 DAY),
  (4, 4, 1018.50, 'CARD', 'PAID', 'RF-SEED-0004', NOW() - INTERVAL 17 DAY),
  (5, 5, 108.20, 'WALLET', 'PAID', 'RF-SEED-0005', NOW() - INTERVAL 16 DAY),
  (6, 6, 468.80, 'CARD', 'PAID', 'RF-SEED-0006', NOW() - INTERVAL 15 DAY),
  (7, 7, 143.20, 'CASH', 'PAID', 'RF-SEED-0007', NOW() - INTERVAL 14 DAY),
  (8, 8, 731.60, 'CARD', 'PAID', 'RF-SEED-0008', NOW() - INTERVAL 13 DAY),
  (9, 9, 119.40, 'WALLET', 'PAID', 'RF-SEED-0009', NOW() - INTERVAL 12 DAY),
  (10, 10, 512.50, 'CARD', 'PAID', 'RF-SEED-0010', NOW() - INTERVAL 11 DAY),
  (11, 11, 336.40, 'CASH', 'PAID', 'RF-SEED-0011', NOW() - INTERVAL 10 DAY),
  (12, 12, 436.40, 'CARD', 'PAID', 'RF-SEED-0012', NOW() - INTERVAL 9 DAY),
  (13, 13, 158.60, 'WALLET', 'PAID', 'RF-SEED-0013', NOW() - INTERVAL 8 DAY),
  (14, 14, 1076.00, 'CARD', 'PAID', 'RF-SEED-0014', NOW() - INTERVAL 7 DAY),
  (15, 15, 179.60, 'CASH', 'PAID', 'RF-SEED-0015', NOW() - INTERVAL 6 DAY),
  (16, 16, 236.60, 'CARD', 'PAID', 'RF-SEED-0016', NOW() - INTERVAL 5 DAY),
  (17, 17, 239.80, 'WALLET', 'PAID', 'RF-SEED-0017', NOW() - INTERVAL 4 DAY),
  (18, 18, 986.30, 'CARD', 'PAID', 'RF-SEED-0018', NOW() - INTERVAL 3 DAY),
  (19, 19, 98.40, 'CASH', 'PAID', 'RF-SEED-0019', NOW() - INTERVAL 2 DAY),
  (20, 20, 360.80, 'CARD', 'PAID', 'RF-SEED-0020', NOW() - INTERVAL 1 DAY),
  (21, 21, 228.60, 'WALLET', 'PAID', 'RF-SEED-0021', NOW() - INTERVAL 18 HOUR),
  (22, 22, 1254.00, 'CARD', 'PAID', 'RF-SEED-0022', NOW() - INTERVAL 16 HOUR),
  (23, 23, 169.80, 'CASH', 'PAID', 'RF-SEED-0023', NOW() - INTERVAL 14 HOUR),
  (24, 24, 391.40, 'CARD', 'REFUNDED', 'RF-SEED-0024', NULL),
  (25, 25, 1011.60, 'CASH', 'PENDING', NULL, NULL),
  (26, 26, 565.40, 'CASH', 'PENDING', NULL, NULL),
  (27, 27, 1290.00, 'CASH', 'PENDING', NULL, NULL)
ON DUPLICATE KEY UPDATE amount = VALUES(amount), payment_status = VALUES(payment_status);

INSERT INTO reviews (review_id, booking_id, rating, comment) VALUES
  (1, 1, 5, 'Smooth pickup and a comfortable ride.'),
  (2, 2, 5, 'Helpful driver and a clean car.'),
  (3, 4, 4, 'Great trip, even in busy traffic.'),
  (4, 8, 5, 'Plenty of room for our luggage.'),
  (5, 12, 5, 'Arrived right on time.'),
  (6, 18, 4, 'A very comfortable airport transfer.'),
  (7, 22, 5, 'Excellent service from start to finish.')
ON DUPLICATE KEY UPDATE rating = VALUES(rating), comment = VALUES(comment);

INSERT INTO booking_status_audit (booking_id, old_status, new_status, changed_at) VALUES
  (1, 'ASSIGNED', 'IN_PROGRESS', NOW() - INTERVAL 20 DAY + INTERVAL 4 MINUTE),
  (1, 'IN_PROGRESS', 'COMPLETED', NOW() - INTERVAL 20 DAY + INTERVAL 35 MINUTE),
  (24, 'ASSIGNED', 'CANCELLED', NOW() - INTERVAL 12 HOUR + INTERVAL 5 MINUTE);
