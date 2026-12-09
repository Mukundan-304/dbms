# RideFlow Project Implementation Report

## Project details

| Item | Details |
| --- | --- |
| Project | RideFlow — Database-Driven Ride Booking Application |
| Student name | [Add student name] |
| Course / subject | [Add course or subject] |
| Institution | [Add institution] |
| Guide | [Add guide name] |
| Submission date | [Add date] |

## 1. Abstract

RideFlow is a full-stack taxi-booking application developed to demonstrate relational database management concepts through a working application. Customers can create accounts, sign in, request rides, review ride history, and submit reviews for completed rides. Administrators can monitor bookings, manage fleet and driver information, update ride status, and inspect database structures and records.

The client is built with React and communicates with a Node.js/Express API. MySQL remains the primary database for all existing application data and relational operations. MongoDB is used only for temporary driver-location samples in the live tracking feature. The relational database implements tables, keys, constraints, indexes, views, stored procedures, transactions, and triggers; the admin-only Database Architecture section presents these concepts using live metadata and prepared read-only queries.

## 2. Problem statement and objectives

Ride-booking workflows involve related information about customers, routes, vehicles, drivers, bookings, payments, and reviews. Storing this information without a relational design can lead to duplicated data and inconsistent updates.

The project objectives are to:

- Implement a usable ride-booking workflow backed by MySQL.
- Represent ride data using related tables and key constraints.
- Demonstrate joins, aggregate queries, indexes, views, procedures, transactions, and triggers.
- Provide role-based customer and administrator access.
- Make database structures and selected live records inspectable through an admin-only interface.

## 3. Technology stack and architecture

- **Frontend:** React 18, Vite, React Router, Leaflet, Recharts, and Lucide icons.
- **Backend:** Node.js, Express, and Socket.IO.
- **Database access:** `mysql2` connection pool and parameterized queries.
- **Primary database:** MySQL 8 with InnoDB.
- **Tracking database:** MongoDB `driver_locations` collection for expiring GPS samples only.
- **Authentication:** bcryptjs password hashing and JSON Web Tokens (JWT).

```mermaid
flowchart LR
  Browser[React client] -->|HTTP / JSON| API[Express API]
  API -->|Prepared queries and procedures| DB[(MySQL rideflow)]
  API -->|Temporary location samples| Mongo[(MongoDB driver_locations)]
  API -->|Authenticated live events| Browser
  API --> Auth[JWT and role checks]
```

In local development, `npm run dev` starts the client at `http://127.0.0.1:5173` and the API at `http://127.0.0.1:4000`. The API health endpoint is `/api/health`. Database connection settings and the JWT secret are kept in a local `.env` file, which should not be shared or committed.

## 4. Implemented application features

### Customer features

- Account registration and sign-in.
- Ride booking with pickup, destination, vehicle category, and payment method selection.
- Fare quote based on the selected vehicle category and route distance.
- Ride history, booking status, payment status, and driver/vehicle information.
- Ride cancellation for eligible active bookings.
- Review submission for completed rides.

### Administrator features

- Dashboard statistics, booking activity, payment summaries, and fleet availability.
- Fleet and driver management.
- Ride activity review and controls to start, complete, or cancel eligible rides.
- Admin-only Database Architecture section, including the existing schema/ER diagram, joins, prepared query catalog, table data, transactions, triggers, procedures, constraints, and index/EXPLAIN sections.
- Live driver tracking for assigned rides, with an interactive Leaflet map and authenticated Socket.IO location/status updates. An admin-controlled simulator demonstrates the feed; it is not connected to a physical driver's device.

Administrator access is checked by the API as well as by frontend routes. Public registration creates customer accounts; it does not provide a role-selection or self-elevation option.

### Distance and fare calculation

The booking form estimates direct distance between the selected locations using their latitude and longitude coordinates and the Haversine formula. The API recalculates this distance for both quotes and booking creation. The fare formula is:

```text
fare = vehicle type base fare + (vehicle type per-kilometre rate × estimated distance)
```

The estimate is straight-line distance, not road-routing distance. Actual driving distance and fare may therefore differ.

### Payments

RideFlow records payment method, amount, and payment status in MySQL. Card and wallet options are simulated; the application does not connect to a real payment processor or make real charges.

## 5. Database design

The database schema is defined in [`database/schema.sql`](./database/schema.sql). It contains ten principal tables:

| Table | Stored information |
| --- | --- |
| `customers` | Customer profile, password hash, and role |
| `drivers` | Driver details, rating, and availability |
| `vehicle_types` | Vehicle categories, seat capacity, and fare rates |
| `vehicles` | Vehicle details, category, assigned driver, and availability |
| `locations` | Reusable route locations and coordinates |
| `bookings` | Customer ride request, route references, distance, fares, and status |
| `driver_assignments` | Driver and vehicle assigned to a booking |
| `payments` | Booking payment amount, method, status, and reference |
| `reviews` | Rating and comment for a booking |
| `booking_status_audit` | Booking status changes and timestamps |

Primary keys identify rows. Foreign keys connect customers, bookings, locations, vehicle categories, drivers, assignments, payments, reviews, and audit records. Unique constraints protect values such as customer email/phone, driver identifiers, vehicle registration, and one-payment/one-review-per-booking rules. Check constraints validate selected ranges, including coordinates, fare amounts, distance, capacity, and ratings.

### Normalization

The entity structure is designed around first, second, and third normal form: facts are separated by entity, relationships use keys, vehicle-category rates are stored in `vehicle_types`, and review ownership is obtained through the booking rather than duplicated in the review table.

Booking and payment fare values are retained as historical snapshots. They preserve the fare recorded for a ride if category rates later change. For an academic description, the accurate qualification is: **the core relational design is normalized to 3NF, with intentional fare snapshots for historical accuracy**. A formal normalization proof would require documenting the functional dependencies for each relation and the project’s business rules.

## 6. SQL and DBMS concepts implemented

### Queries and joins

[`database/queries.sql`](./database/queries.sql) and the Database Architecture query catalog provide examples of CRUD operations and read queries using `INNER JOIN`, `LEFT JOIN`, `RIGHT JOIN`, multi-table joins, aggregates, `GROUP BY`, `HAVING`, subqueries, and `EXPLAIN`. The catalog executes only approved read-only queries; it is not an arbitrary SQL console.

### Indexes

[`database/indexes.sql`](./database/indexes.sql) defines indexes used for common booking, status, assignment, and payment lookups. The Lab reads index metadata from MySQL and offers selected execution-plan demonstrations.

### Views

[`database/views.sql`](./database/views.sql) defines four views:

- `completed_rides_view`
- `customer_booking_history`
- `driver_performance_view`
- `revenue_summary_view`

These present commonly used joined or aggregated data without duplicating those query definitions in each feature.

### Stored procedures

[`database/procedures.sql`](./database/procedures.sql) defines four procedures:

- **`book_taxi`** validates booking inputs, selects an available driver and vehicle, creates the route locations, booking, assignment, and pending payment in a transaction, and rolls back if an SQL error occurs.
- **`cancel_booking`** checks booking ownership and status before cancelling an eligible ride.
- **`get_customer_booking_history`** returns a customer’s history using the history view.
- **`get_driver_performance`** returns a driver’s performance data using the performance view.

The API invokes the booking and cancellation procedures as part of the corresponding application flows. The admin Database Architecture section shows the installed procedure definitions and `CALL` examples.

### Triggers

[`database/triggers.sql`](./database/triggers.sql) defines five triggers:

- **`before_driver_assignment_insert`** checks that the driver and vehicle are available, correctly paired, and compatible with the booking’s vehicle category. Invalid assignments are rejected.
- **`after_driver_assignment_insert`** marks the assigned driver and vehicle `ON_TRIP`.
- **`before_booking_status_update`** prevents changes to terminal bookings and sets completion time and final fare when a ride is completed.
- **`after_booking_status_update`** adds a status-audit entry. On completion or cancellation it releases the driver and vehicle and updates the pending payment as appropriate.
- **`before_review_insert`** permits a review only when its booking is completed.

Triggers run automatically when the matching database operation occurs. For example, an admin completing a ride in Ride activity causes the app to update `bookings`; MySQL then runs the status triggers. Users do not call the trigger directly.

### Transactions and constraints

The booking procedure wraps related writes in a transaction so they succeed or roll back together. The Database Architecture section also demonstrates transaction outcomes and a constraint check using test writes that are rolled back.

## 7. Authentication and data handling

- Passwords are hashed with bcrypt before storage; the database stores a hash, not the original password.
- A JWT identifies the signed-in user and role. The short-lived token is stored in tab-scoped `sessionStorage`.
- API routes enforce authentication, and administrator routes additionally enforce the `ADMIN` role.
- Database reads and writes use prepared statements where values are supplied by users.
- The admin-only Table data browser uses a fixed list of allowed tables, displays at most 50 rows per page, and excludes `password_hash`.
- `.env` credentials and secrets are local configuration and must not be included in screenshots or reports.

## 8. Sample data and persistence

[`database/seed.sql`](./database/seed.sql) inserts demonstration records for customers, drivers, vehicles, locations, bookings, payments, reviews, and status history. New registrations and normal booking actions are stored in the connected MySQL `rideflow` database. Seed data is distinct from records created through the application.

MongoDB stores only temporary location samples in `driver_locations`; `driver_id` and `booking_id` are references to existing MySQL rows. It contains no copied customer, driver, vehicle, booking, or payment records. The API creates indexes by booking/time and driver/time plus a timestamp TTL index. The retention period defaults to 7 days and can be set with `TRACKING_RETENTION_DAYS`. Booking ownership, driver assignment, and ride status are checked against MySQL before tracking access or simulator updates.

## 9. Testing and verification

The project includes Node.js tests for the curated query catalog, general and tracking input validation, and route-distance calculation. Validation for this implementation found:

- `npm test`: **8 tests passed**.
- `npm run build`: **production client build succeeded**.
- `npm audit`: **0 vulnerabilities**.
- Local integration checks confirmed MySQL health, admin authentication, the MongoDB `driver_locations` collection and all four indexes (including the seven-day TTL), protected architecture access, and a simulated location being stored and broadcast through Socket.IO. The temporary test sample was removed afterward.

The live database checks describe the development environment used during implementation; they are not a claim of production deployment or load testing.

## 10. Limitations and future improvements

- Distance estimates use straight-line coordinates; road-network distance would require a routing service or routing dataset.
- Payments are simulated and are not processed through a payment gateway.
- The project is set up for local development; production hosting, deployment, backups, and monitoring are not configured by this report.
- A larger deployment could add formal migration/version tracking, automated integration tests against disposable databases, and additional audit/retention policies.
- The database browser intentionally exposes only selected application tables and omits password hashes; it is not a general database administration console.

## 11. Conclusion

RideFlow implements a complete database-backed ride-booking workflow and uses it to demonstrate relational design and practical MySQL concepts. The main application features work through an Express API, while the Database Architecture section presents the existing tables, relationships, queries, procedures, triggers, constraints, and indexes. MongoDB supplements this foundation only with temporary driver-location samples for live tracking. The core schema is designed with 3NF principles, while retaining fare snapshots deliberately for historical accuracy.

## 12. Project references

- [`README.md`](./README.md) — setup and project overview.
- [`database/schema.sql`](./database/schema.sql) — table definitions and constraints.
- [`database/seed.sql`](./database/seed.sql) — demonstration data.
- [`database/queries.sql`](./database/queries.sql) — query examples.
- [`database/views.sql`](./database/views.sql) — database views.
- [`database/procedures.sql`](./database/procedures.sql) — stored procedures.
- [`database/triggers.sql`](./database/triggers.sql) — triggers.
