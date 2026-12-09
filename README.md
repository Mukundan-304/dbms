# RideFlow

RideFlow is a full-stack taxi booking app built to make relational database concepts visible in a real booking workflow. MySQL remains the source of truth for the existing application schema and all ride operations. MongoDB is an additional store for temporary driver-location samples used by live tracking; it does not replace or duplicate relational records.

## Stack

- React 18, Vite, Tailwind CSS, React Router
- Node.js, Express, mysql2, mongodb, Socket.IO, bcryptjs, JWT
- MySQL 8 with InnoDB, foreign keys, checks, transactions, triggers, views, and stored procedures; MongoDB for temporary driver tracking
- Leaflet and OpenStreetMap for the live tracking map
- Recharts and Lucide React

## Database design

The schema is in `database/schema.sql`. It creates ten related tables:

| Table | Purpose |
| --- | --- |
| `customers` | Customer profiles, password hashes, and the admin role |
| `drivers` | Driver identity, rating, and current availability |
| `vehicle_types` | Fleet categories, seats, and fare rates |
| `vehicles` | Registration, category, assigned driver, and availability |
| `locations` | Reusable pickup/drop-off addresses and coordinates |
| `bookings` | Customer ride request, route references, fare, and lifecycle |
| `driver_assignments` | Driver and vehicle assigned to a ride |
| `payments` | Simulated ride payment, method, status, and reference |
| `reviews` | One rating/comment per completed booking |
| `booking_status_audit` | Booking status transition history |

Important relationships:

- A customer has many bookings; a booking references one customer and one vehicle type.
- A booking references pickup and drop-off locations separately.
- A booking has at most one assignment and one payment; a driver and vehicle can appear in assignments over time.
- A vehicle has one current driver and one vehicle type.
- A completed booking may have one review; the customer is derived from the booking rather than duplicated in the review.
- A booking can have many status-audit entries.

```mermaid
erDiagram
  CUSTOMERS ||--o{ BOOKINGS : requests
  VEHICLE_TYPES ||--o{ BOOKINGS : selected_for
  VEHICLE_TYPES ||--o{ VEHICLES : classifies
  LOCATIONS ||--o{ BOOKINGS : pickup
  LOCATIONS ||--o{ BOOKINGS : dropoff
  BOOKINGS ||--o| DRIVER_ASSIGNMENTS : assigned
  DRIVERS ||--o{ DRIVER_ASSIGNMENTS : handles
  VEHICLES ||--o{ DRIVER_ASSIGNMENTS : used_for
  BOOKINGS ||--o| PAYMENTS : paid_by
  BOOKINGS ||--o| REVIEWS : reviewed
  BOOKINGS ||--o{ BOOKING_STATUS_AUDIT : records
  DRIVERS ||--o{ VEHICLES : currently_assigned

  CUSTOMERS {
    bigint customer_id PK
    varchar full_name
    varchar email UK
    varchar phone UK
    enum role
  }
  VEHICLE_TYPES {
    tinyint vehicle_type_id PK
    varchar type_name UK
    decimal base_fare
    decimal per_km_rate
  }
  LOCATIONS {
    bigint location_id PK
    varchar address UK
    decimal latitude
    decimal longitude
  }
  BOOKINGS {
    bigint booking_id PK
    bigint customer_id FK
    tinyint vehicle_type_id FK
    bigint pickup_location_id FK
    bigint dropoff_location_id FK
    enum booking_status
  }
  DRIVER_ASSIGNMENTS {
    bigint assignment_id PK
    bigint booking_id FK
    bigint driver_id FK
    bigint vehicle_id FK
  }
  DRIVERS {
    bigint driver_id PK
    varchar license_number UK
    enum availability_status
  }
  VEHICLES {
    bigint vehicle_id PK
    tinyint vehicle_type_id FK
    bigint driver_id FK
    varchar registration_number UK
  }
  PAYMENTS {
    bigint payment_id PK
    bigint booking_id FK
    decimal amount
    enum payment_status
  }
  REVIEWS {
    bigint review_id PK
    bigint booking_id FK
    tinyint rating
  }
  BOOKING_STATUS_AUDIT {
    bigint audit_id PK
    bigint booking_id FK
    enum old_status
    enum new_status
  }
```

### Normalization

- **1NF:** A booking contains scalar values and foreign keys; pickup and drop-off are separate location records, not repeating address columns or a delimited list.
- **2NF:** Assignment facts are kept in `driver_assignments`; vehicle and driver details remain in their own entity tables.
- **3NF:** Fare rates and category names live in `vehicle_types`; vehicles and bookings reference that row. Review ownership is derived through its booking instead of copied into `reviews`.

Fare amounts on a booking and payment are retained as ride/payment snapshots so historical accounting does not change when a category rate is updated.

The booking page estimates direct distance between pickup and drop-off coordinates with the Haversine formula. The API recalculates that distance for both fare quotes and bookings, then applies the selected vehicle type's `base_fare + per_km_rate × distance`. This is a straight-line estimate, not road-routing data, so actual driving distance may differ.

## RDBMS demonstrations

- `database/queries.sql` and the Database Architecture query catalog demonstrate CRUD, `INNER`/`LEFT`/`RIGHT` and multi-table joins, aggregates, `GROUP BY`/`HAVING`, subqueries, and `EXPLAIN`.
- `database/indexes.sql` adds booking-date, status-date, assignment, and payment indexes. The explorer reads index metadata from `information_schema`.
- `database/views.sql` defines completed rides, customer booking history, driver performance, and revenue summaries.
- `database/procedures.sql` defines `book_taxi`, `cancel_booking`, `get_customer_booking_history`, and `get_driver_performance`.
- `database/triggers.sql` validates assignment availability, releases resources on ride completion/cancellation, records status changes, updates simulated payment status, and restricts reviews to completed rides.
- `database/schema.sql` defines primary/foreign/unique keys, nullability, defaults, and MySQL `CHECK` constraints.
- The admin-only Database Architecture section obtains schema/routine/trigger/index/constraint metadata and SQL query output from MySQL. Its Table data tab browses live rows read-only with pagination and excludes password hashes. Query execution is restricted to the built-in, read-only catalog; it is not an arbitrary SQL console.
- The ER diagram uses Chen notation: entity rectangles, attribute ovals, underlined primary keys, and relationship diamonds. Weak entities are marked with double rectangles when a primary key depends on a foreign key; the current schema uses independent primary keys.
- The Procedures tab shows each procedure's installed MySQL definition using `SHOW CREATE PROCEDURE`, alongside a `CALL` example.
- The transaction lab runs a complete sample booking. COMMIT persists it; ROLLBACK discards its writes. The Triggers tab explains the real ride lifecycle: assignments and booking status updates automatically invoke MySQL triggers, while the constraint demonstration rolls back its test writes.
- The Driver tracking tab explains the separate database responsibilities and reads MongoDB's live tracking indexes. The existing ER diagram and MySQL schema remain unchanged.
- Live tracking is available for rides with an assigned driver. It authorizes access against the existing MySQL booking/customer relationship, receives location updates over authenticated Socket.IO, and displays the route and driver on a Leaflet map. The admin demo simulator sends sample positions for an in-progress ride; it is a presentation tool, not a driver GPS/device integration.
- MongoDB's `driver_locations` collection stores only `driver_id`, `booking_id` references, coordinates, speed, heading, and a server timestamp. The API creates booking/driver time indexes and a TTL index; samples expire after `TRACKING_RETENTION_DAYS` (7 days by default). No customer, driver, vehicle, payment, or booking records are copied to MongoDB.

## Setup

Requirements: Node.js 20.19+, npm, and MySQL 8. A running MongoDB instance is required for live tracking; other MySQL-backed booking features remain available when MongoDB is not configured.

1. Create the database objects and sample data from the project root, in this order. The seed contains 18 customers, 9 drivers, 9 vehicles, 27 bookings, payments, reviews, and status history. Run each script once against a fresh database.

   From Windows Command Prompt:

   ```cmd
   mysql.exe -u root -p < database\schema.sql
   mysql.exe -u root -p < database\seed.sql
   mysql.exe -u root -p < database\indexes.sql
   mysql.exe -u root -p < database\views.sql
   mysql.exe -u root -p < database\triggers.sql
   mysql.exe -u root -p < database\procedures.sql
   ```

   Or open and execute the same six files in MySQL Workbench, in that order. The database user needs permission to create the database, tables, views, triggers, and routines.

2. Create the local environment file and set the MySQL credentials, MongoDB connection, and a private JWT secret:

   ```powershell
   Copy-Item .env.example .env
   ```

   Edit `.env`; set `DB_PASSWORD` for your MySQL account, replace `JWT_SECRET` with a random string of at least 24 characters, and set `MONGODB_URI` to your running MongoDB instance. `TRACKING_RETENTION_DAYS` defaults to 7 and accepts whole days from 1 to 3650. `.env` is ignored by Git.

   For a local MongoDB service on the default port, the example URI `mongodb://127.0.0.1:27017/rideflow` is ready to use. The API creates the `driver_locations` collection and its indexes when tracking is first used; no manual MongoDB setup or data migration is needed. A MongoDB Atlas URI can be used instead.

3. Install packages and launch the app:

   ```powershell
   npm install
   npm run dev
   ```

   Open `http://127.0.0.1:5173`. The API listens at `http://127.0.0.1:4000`; `/api/health` checks MySQL. Sign in as an admin, start an assigned ride from Ride activity, and use Track driver to demonstrate simulated live updates. Customers can open tracking only for their own assigned booking.

4. Build the client for production with `npm run build`. Configure the production web server to serve `dist/` and proxy `/api` requests to the Express API.

### Existing database or custom administrator

If `customers` already exists from an earlier schema version, run `database/migrate-role.sql` against `rideflow` before starting the API. It adds the role column only when it is missing. The login screen checks API/MySQL health and now reports when the API, database connection, or schema is unavailable.

For example, from Windows Command Prompt:

```cmd
mysql.exe -u root -p rideflow < database\migrate-role.sql
```

The seed creates a demo admin for presentations. To create or promote a named administrator with a private password, set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, and `ADMIN_PASSWORD` in the environment, then run:

```powershell
# Replace these placeholders; do not commit them to a file.
$env:ADMIN_NAME = 'RideFlow Admin'
$env:ADMIN_EMAIL = 'admin@example.com'
$env:ADMIN_PHONE = '+1 555 0100'
$env:ADMIN_PASSWORD = 'replace-with-a-private-password-of-12-or-more-characters'
npm run admin:create
Remove-Item Env:\ADMIN_NAME, Env:\ADMIN_EMAIL, Env:\ADMIN_PHONE, Env:\ADMIN_PASSWORD
```

The command hashes the password and creates/promotes the account in a transaction. It is an offline setup command, not a public registration option; new sign-ups always receive the `CUSTOMER` role.

## Demo account

- Admin: `aarav@example.com`
- Password: `RideFlow!2026`

All seeded customers use the same demo password. New registrations are customer accounts; only administrators provisioned through the seed or local admin command can access fleet/driver administration.

## Project map

```text
database/     schema, seeds, views, procedures, triggers, indexes, query examples
server/
  config/     environment, MySQL pool, and MongoDB connection
  middleware/ authentication, errors, request wrappers
  routes/     auth, catalog, bookings, admin, database architecture, tracking
  services/   transactional booking and tracking operations
  realtime/   authenticated Socket.IO tracking
src/
  components/ navigation, layout, shared UI
  context/    authenticated session and user state
  pages/      dashboard, booking, rides, tracking, fleet, drivers, Database Architecture
  services/   API client
```

Only the short-lived JWT is kept in tab-scoped `sessionStorage` so a page refresh does not interrupt sign-in. Customer, ride, payment, fleet, driver, and relational database data are persisted in MySQL; temporary GPS samples are stored in MongoDB and expire automatically.
