USE rideflow;
DELIMITER //

CREATE PROCEDURE book_taxi(
  IN p_customer_id BIGINT UNSIGNED,
  IN p_vehicle_type_id TINYINT UNSIGNED,
  IN p_distance_km DECIMAL(7,2),
  IN p_pickup_label VARCHAR(100),
  IN p_pickup_address VARCHAR(255),
  IN p_pickup_latitude DECIMAL(10,7),
  IN p_pickup_longitude DECIMAL(10,7),
  IN p_dropoff_label VARCHAR(100),
  IN p_dropoff_address VARCHAR(255),
  IN p_dropoff_latitude DECIMAL(10,7),
  IN p_dropoff_longitude DECIMAL(10,7),
  IN p_payment_method VARCHAR(10),
  OUT p_booking_id BIGINT UNSIGNED,
  OUT p_driver_id BIGINT UNSIGNED,
  OUT p_vehicle_id BIGINT UNSIGNED
)
MODIFIES SQL DATA
SQL SECURITY DEFINER
BEGIN
  DECLARE v_base_fare DECIMAL(8,2);
  DECLARE v_per_km DECIMAL(8,2);
  DECLARE v_pickup_id BIGINT UNSIGNED;
  DECLARE v_dropoff_id BIGINT UNSIGNED;
  DECLARE v_not_found BOOLEAN DEFAULT FALSE;

  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_not_found = TRUE;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF p_distance_km <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Distance must be greater than zero';
  END IF;
  IF p_payment_method IS NULL OR p_payment_method NOT IN ('CASH', 'CARD', 'WALLET') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Choose a supported payment method';
  END IF;

  START TRANSACTION;

  SELECT base_fare, per_km_rate
  INTO v_base_fare, v_per_km
  FROM vehicle_types
  WHERE vehicle_type_id = p_vehicle_type_id;
  IF v_base_fare IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Vehicle category does not exist';
  END IF;

  SELECT d.driver_id, v.vehicle_id
  INTO p_driver_id, p_vehicle_id
  FROM drivers d
  JOIN vehicles v ON v.driver_id = d.driver_id
  WHERE d.availability_status = 'AVAILABLE'
    AND v.availability_status = 'AVAILABLE'
    AND v.vehicle_type_id = p_vehicle_type_id
    AND v.seat_capacity >= (SELECT seat_capacity FROM vehicle_types WHERE vehicle_type_id = p_vehicle_type_id)
  ORDER BY d.driver_id, v.vehicle_id
  LIMIT 1
  FOR UPDATE;

  IF v_not_found OR p_driver_id IS NULL OR p_vehicle_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No available driver and vehicle for this category';
  END IF;

  INSERT INTO locations (label, address, latitude, longitude)
  VALUES (p_pickup_label, p_pickup_address, p_pickup_latitude, p_pickup_longitude)
  ON DUPLICATE KEY UPDATE location_id = LAST_INSERT_ID(location_id);
  SET v_pickup_id = LAST_INSERT_ID();

  INSERT INTO locations (label, address, latitude, longitude)
  VALUES (p_dropoff_label, p_dropoff_address, p_dropoff_latitude, p_dropoff_longitude)
  ON DUPLICATE KEY UPDATE location_id = LAST_INSERT_ID(location_id);
  SET v_dropoff_id = LAST_INSERT_ID();

  INSERT INTO bookings (
    customer_id, vehicle_type_id, pickup_location_id, dropoff_location_id,
    estimated_distance_km, estimated_fare, booking_status
  )
  VALUES (
    p_customer_id, p_vehicle_type_id, v_pickup_id, v_dropoff_id,
    p_distance_km, ROUND(v_base_fare + (v_per_km * p_distance_km), 2), 'ASSIGNED'
  );
  SET p_booking_id = LAST_INSERT_ID();

  INSERT INTO driver_assignments (booking_id, driver_id, vehicle_id)
  VALUES (p_booking_id, p_driver_id, p_vehicle_id);

  INSERT INTO payments (booking_id, amount, payment_method, payment_status)
  VALUES (
    p_booking_id,
    ROUND(v_base_fare + (v_per_km * p_distance_km), 2),
    p_payment_method,
    'PENDING'
  );

  COMMIT;
END//

CREATE PROCEDURE cancel_booking(IN p_booking_id BIGINT UNSIGNED, IN p_customer_id BIGINT UNSIGNED)
MODIFIES SQL DATA
SQL SECURITY DEFINER
BEGIN
  DECLARE v_status VARCHAR(20);
  DECLARE v_owner BIGINT UNSIGNED;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_owner = NULL;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;
  SELECT booking_status, customer_id INTO v_status, v_owner
  FROM bookings WHERE booking_id = p_booking_id FOR UPDATE;
  IF v_owner IS NULL OR v_owner <> p_customer_id THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Booking does not belong to this customer';
  END IF;
  IF v_status NOT IN ('ASSIGNED', 'IN_PROGRESS') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'This booking can no longer be cancelled';
  END IF;
  UPDATE bookings SET booking_status = 'CANCELLED' WHERE booking_id = p_booking_id;
  COMMIT;
END//

CREATE PROCEDURE get_customer_booking_history(IN p_customer_id BIGINT UNSIGNED)
READS SQL DATA
BEGIN
  SELECT *
  FROM customer_booking_history
  WHERE customer_id = p_customer_id
  ORDER BY requested_at DESC;
END//

CREATE PROCEDURE get_driver_performance(IN p_driver_id BIGINT UNSIGNED)
READS SQL DATA
BEGIN
  SELECT *
  FROM driver_performance_view
  WHERE driver_id = p_driver_id;
END//

DELIMITER ;
