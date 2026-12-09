USE rideflow;
DELIMITER //

CREATE TRIGGER before_driver_assignment_insert
BEFORE INSERT ON driver_assignments
FOR EACH ROW
BEGIN
  DECLARE v_driver_status VARCHAR(20);
  DECLARE v_vehicle_status VARCHAR(20);
  DECLARE v_vehicle_driver BIGINT UNSIGNED;
  DECLARE v_booking_type TINYINT UNSIGNED;
  DECLARE v_vehicle_type TINYINT UNSIGNED;

  SELECT availability_status INTO v_driver_status
  FROM drivers WHERE driver_id = NEW.driver_id FOR UPDATE;
  SELECT availability_status, driver_id, vehicle_type_id
    INTO v_vehicle_status, v_vehicle_driver, v_vehicle_type
  FROM vehicles WHERE vehicle_id = NEW.vehicle_id FOR UPDATE;
  SELECT vehicle_type_id INTO v_booking_type
  FROM bookings WHERE booking_id = NEW.booking_id;

  IF v_driver_status <> 'AVAILABLE' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Driver is not available';
  END IF;
  IF v_vehicle_status <> 'AVAILABLE' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Vehicle is not available';
  END IF;
  IF v_vehicle_driver IS NULL OR v_vehicle_driver <> NEW.driver_id THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Vehicle is not assigned to this driver';
  END IF;
  IF v_vehicle_type <> v_booking_type THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Vehicle category does not match booking';
  END IF;
END//

CREATE TRIGGER after_driver_assignment_insert
AFTER INSERT ON driver_assignments
FOR EACH ROW
BEGIN
  UPDATE drivers SET availability_status = 'ON_TRIP' WHERE driver_id = NEW.driver_id;
  UPDATE vehicles SET availability_status = 'ON_TRIP' WHERE vehicle_id = NEW.vehicle_id;
END//

CREATE TRIGGER before_booking_status_update
BEFORE UPDATE ON bookings
FOR EACH ROW
BEGIN
  IF NEW.booking_status <> OLD.booking_status THEN
    IF OLD.booking_status IN ('COMPLETED', 'CANCELLED') THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A finished booking cannot change status';
    END IF;
    IF NEW.booking_status = 'COMPLETED' THEN
      SET NEW.completed_at = CURRENT_TIMESTAMP;
      SET NEW.final_fare = COALESCE(NEW.final_fare, NEW.estimated_fare);
    END IF;
  END IF;
END//

CREATE TRIGGER after_booking_status_update
AFTER UPDATE ON bookings
FOR EACH ROW
BEGIN
  IF NEW.booking_status <> OLD.booking_status THEN
    INSERT INTO booking_status_audit (booking_id, old_status, new_status)
    VALUES (NEW.booking_id, OLD.booking_status, NEW.booking_status);

    IF NEW.booking_status IN ('COMPLETED', 'CANCELLED') THEN
      UPDATE driver_assignments
      SET released_at = CURRENT_TIMESTAMP
      WHERE booking_id = NEW.booking_id AND released_at IS NULL;

      UPDATE drivers d
      JOIN driver_assignments da ON da.driver_id = d.driver_id
      SET d.availability_status = 'AVAILABLE'
      WHERE da.booking_id = NEW.booking_id;

      UPDATE vehicles v
      JOIN driver_assignments da ON da.vehicle_id = v.vehicle_id
      SET v.availability_status = 'AVAILABLE'
      WHERE da.booking_id = NEW.booking_id;
    END IF;

    IF NEW.booking_status = 'COMPLETED' THEN
      UPDATE payments
      SET payment_status = 'PAID',
          amount = NEW.final_fare,
          transaction_reference = CONCAT('RF-', NEW.booking_id, '-', DATE_FORMAT(CURRENT_TIMESTAMP, '%Y%m%d%H%i%s')),
          paid_at = CURRENT_TIMESTAMP
      WHERE booking_id = NEW.booking_id AND payment_status = 'PENDING';
    ELSEIF NEW.booking_status = 'CANCELLED' THEN
      UPDATE payments
      SET payment_status = CASE
            WHEN payment_status = 'PENDING' THEN 'FAILED'
            WHEN payment_status = 'PAID' THEN 'REFUNDED'
            ELSE payment_status
          END
      WHERE booking_id = NEW.booking_id;
    END IF;
  END IF;
END//

CREATE TRIGGER before_review_insert
BEFORE INSERT ON reviews
FOR EACH ROW
BEGIN
  DECLARE v_status VARCHAR(20);
  SELECT booking_status INTO v_status
  FROM bookings WHERE booking_id = NEW.booking_id;
  IF v_status <> 'COMPLETED' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only completed rides can be reviewed';
  END IF;
END//

DELIMITER ;
