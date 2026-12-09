import express from 'express';
import cors from 'cors';
import { createServer } from 'node:http';
import { config } from './config/env.js';
import { pool } from './config/db.js';
import { closeMongoClient } from './config/mongodb.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import bookingRoutes from './routes/bookings.js';
import adminRoutes from './routes/admin.js';
import databaseLabRoutes from './routes/databaseLab.js';
import trackingRoutes from './routes/tracking.js';
import { createTrackingSocketServer } from './realtime/trackingSocket.js';

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', async (req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    next(error);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api', catalogRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/lab', databaseLabRoutes);
app.use('/api/tracking', trackingRoutes);
app.use((req, res) => res.status(404).json({ error: 'API route not found.' }));
app.use(errorHandler);

const server = createServer(app);
const io = createTrackingSocketServer(server);
server.listen(config.port, '127.0.0.1', () => {
  console.log(`RideFlow API listening on http://127.0.0.1:${config.port}`);
});

async function shutdown() {
  io.close(async () => {
    await Promise.all([pool.end(), closeMongoClient()]);
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
