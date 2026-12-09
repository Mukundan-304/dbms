CREATE DATABASE IF NOT EXISTS rideflow
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;
USE rideflow;

CREATE TABLE IF NOT EXISTS customers (
  customer_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('CUSTOMER', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (customer_id),
  UNIQUE KEY uq_customers_email (email),
  UNIQUE KEY uq_customers_phone (phone)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vehicle_types (
  vehicle_type_id TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  type_name VARCHAR(40) NOT NULL,
  description VARCHAR(180) NOT NULL,
  seat_capacity TINYINT UNSIGNED NOT NULL,
  base_fare DECIMAL(8,2) NOT NULL,
  per_km_rate DECIMAL(8,2) NOT NULL,
  PRIMARY KEY (vehicle_type_id),
  UNIQUE KEY uq_vehicle_types_name (type_name),
  CONSTRAINT chk_vehicle_types_capacity CHECK (seat_capacity BETWEEN 1 AND 12),
  CONSTRAINT chk_vehicle_types_base_fare CHECK (base_fare >= 0),
  CONSTRAINT chk_vehicle_types_per_km CHECK (per_km_rate >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS locations (
  location_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  label VARCHAR(100) NOT NULL,
  address VARCHAR(255) NOT NULL,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (location_id),
  UNIQUE KEY uq_locations_address (address),
  CONSTRAINT chk_locations_latitude CHECK (latitude BETWEEN -90 AND 90),
  CONSTRAINT chk_locations_longitude CHECK (longitude BETWEEN -180 AND 180)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS drivers (
  driver_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  license_number VARCHAR(50) NOT NULL,
  availability_status ENUM('AVAILABLE', 'ON_TRIP', 'OFFLINE') NOT NULL DEFAULT 'AVAILABLE',
  rating DECIMAL(3,2) NOT NULL DEFAULT 5.00,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (driver_id),
  UNIQUE KEY uq_drivers_email (email),
  UNIQUE KEY uq_drivers_phone (phone),
  UNIQUE KEY uq_drivers_license (license_number),
  CONSTRAINT chk_drivers_rating CHECK (rating BETWEEN 0 AND 5)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vehicles (
  vehicle_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vehicle_type_id TINYINT UNSIGNED NOT NULL,
  driver_id BIGINT UNSIGNED NULL,
  registration_number VARCHAR(20) NOT NULL,
  make_model VARCHAR(100) NOT NULL,
  seat_capacity TINYINT UNSIGNED NOT NULL,
  availability_status ENUM('AVAILABLE', 'ON_TRIP', 'MAINTENANCE') NOT NULL DEFAULT 'AVAILABLE',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (vehicle_id),
  UNIQUE KEY uq_vehicles_registration (registration_number),
  KEY idx_vehicles_type_availability (vehicle_type_id, availability_status),
  KEY idx_vehicles_driver (driver_id),
  CONSTRAINT fk_vehicles_type FOREIGN KEY (vehicle_type_id)
    REFERENCES vehicle_types (vehicle_type_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_vehicles_driver FOREIGN KEY (driver_id)
    REFERENCES drivers (driver_id) ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_vehicles_capacity CHECK (seat_capacity BETWEEN 1 AND 12)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
  booking_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id BIGINT UNSIGNED NOT NULL,
  vehicle_type_id TINYINT UNSIGNED NOT NULL,
  pickup_location_id BIGINT UNSIGNED NOT NULL,
  dropoff_location_id BIGINT UNSIGNED NOT NULL,
  estimated_distance_km DECIMAL(7,2) NOT NULL,
  estimated_fare DECIMAL(10,2) NOT NULL,
  final_fare DECIMAL(10,2) NULL,
  booking_status ENUM('ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'ASSIGNED',
  requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  PRIMARY KEY (booking_id),
  KEY idx_bookings_customer_date (customer_id, requested_at),
  KEY idx_bookings_type_status (vehicle_type_id, booking_status),
  KEY idx_bookings_pickup (pickup_location_id),
  KEY idx_bookings_dropoff (dropoff_location_id),
  KEY idx_bookings_status_date (booking_status, requested_at),
  KEY idx_bookings_date (requested_at),
  CONSTRAINT fk_bookings_customer FOREIGN KEY (customer_id)
    REFERENCES customers (customer_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_type FOREIGN KEY (vehicle_type_id)
    REFERENCES vehicle_types (vehicle_type_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_pickup FOREIGN KEY (pickup_location_id)
    REFERENCES locations (location_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_dropoff FOREIGN KEY (dropoff_location_id)
    REFERENCES locations (location_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_bookings_distance CHECK (estimated_distance_km > 0),
  CONSTRAINT chk_bookings_estimated_fare CHECK (estimated_fare >= 0),
  CONSTRAINT chk_bookings_final_fare CHECK (final_fare IS NULL OR final_fare >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS driver_assignments (
  assignment_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id BIGINT UNSIGNED NOT NULL,
  driver_id BIGINT UNSIGNED NOT NULL,
  vehicle_id BIGINT UNSIGNED NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  released_at TIMESTAMP NULL,
  PRIMARY KEY (assignment_id),
  UNIQUE KEY uq_driver_assignments_booking (booking_id),
  KEY idx_assignments_driver_booking (driver_id, booking_id),
  KEY idx_driver_assignments_vehicle (vehicle_id),
  CONSTRAINT fk_assignments_booking FOREIGN KEY (booking_id)
    REFERENCES bookings (booking_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_assignments_driver FOREIGN KEY (driver_id)
    REFERENCES drivers (driver_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_assignments_vehicle FOREIGN KEY (vehicle_id)
    REFERENCES vehicles (vehicle_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_assignments_release CHECK (released_at IS NULL OR released_at >= assigned_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payments (
  payment_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  payment_method ENUM('CASH', 'CARD', 'WALLET') NOT NULL DEFAULT 'CASH',
  payment_status ENUM('PENDING', 'PAID', 'REFUNDED', 'FAILED') NOT NULL DEFAULT 'PENDING',
  transaction_reference VARCHAR(80) NULL,
  paid_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (payment_id),
  UNIQUE KEY uq_payments_booking (booking_id),
  UNIQUE KEY uq_payments_reference (transaction_reference),
  CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id)
    REFERENCES bookings (booking_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_payments_amount CHECK (amount >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reviews (
  review_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id BIGINT UNSIGNED NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (review_id),
  UNIQUE KEY uq_reviews_booking (booking_id),
  CONSTRAINT fk_reviews_booking FOREIGN KEY (booking_id)
    REFERENCES bookings (booking_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS booking_status_audit (
  audit_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id BIGINT UNSIGNED NOT NULL,
  old_status ENUM('ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED') NULL,
  new_status ENUM('ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED') NOT NULL,
  changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (audit_id),
  KEY idx_booking_audit_booking_date (booking_id, changed_at),
  CONSTRAINT fk_booking_audit_booking FOREIGN KEY (booking_id)
    REFERENCES bookings (booking_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;
