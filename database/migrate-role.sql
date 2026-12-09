USE rideflow;

SET @role_column_exists = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'customers'
    AND COLUMN_NAME = 'role'
);

SET @role_migration = IF(
  @role_column_exists = 0,
  'ALTER TABLE customers ADD COLUMN role ENUM(''CUSTOMER'', ''ADMIN'') NOT NULL DEFAULT ''CUSTOMER''',
  'SELECT 1'
);

PREPARE role_migration_statement FROM @role_migration;
EXECUTE role_migration_statement;
DEALLOCATE PREPARE role_migration_statement;
