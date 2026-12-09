USE rideflow;

-- The payment status/date index supports unpaid-payment checks and revenue windows.
CREATE INDEX idx_payments_status_date ON payments (payment_status, paid_at);
