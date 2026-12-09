import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { config } from '../config/env.js';
import { HttpError } from '../middleware/httpError.js';
import { getTrackingSnapshot } from '../services/trackingService.js';
import { requirePositiveInteger } from '../utils/validation.js';

let io;

function bookingRoom(bookingId) {
  return `booking:${bookingId}`;
}

export function createTrackingSocketServer(server) {
  io = new Server(server, {
    cors: { origin: config.clientOrigin },
  });
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token) {
      next(new Error('Sign in to receive live ride updates.'));
      return;
    }
    try {
      socket.data.user = jwt.verify(token, config.jwtSecret);
      next();
    } catch {
      next(new Error('Your session has expired. Sign in again.'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('tracking:join', async (payload) => {
      try {
        const bookingId = requirePositiveInteger(payload?.bookingId, 'Booking ID');
        const snapshot = await getTrackingSnapshot(bookingId, socket.data.user);
        await socket.join(bookingRoom(bookingId));
        socket.emit('tracking:snapshot', snapshot);
      } catch (error) {
        if (!(error instanceof HttpError)) {
          console.error(error);
        }
        socket.emit('tracking:error', {
          error: error instanceof HttpError ? error.message : 'Could not load live ride tracking.',
        });
      }
    });

    socket.on('tracking:leave', (payload) => {
      const bookingId = Number(payload?.bookingId);
      if (Number.isSafeInteger(bookingId) && bookingId > 0) {
        socket.leave(bookingRoom(bookingId));
      }
    });
  });
  return io;
}

function getSocketServer() {
  if (!io) {
    throw new Error('The tracking socket server has not been initialized.');
  }
  return io;
}

export function publishTrackingLocation(location) {
  getSocketServer().to(bookingRoom(location.bookingId)).emit('tracking:location', location);
}

export function publishBookingStatus(bookingId, status) {
  getSocketServer().to(bookingRoom(bookingId)).emit('tracking:status', {
    bookingId: String(bookingId),
    status,
  });
}
