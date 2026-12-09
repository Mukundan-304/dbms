import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireAdmin, requireAuth } from '../middleware/requireAuth.js';
import { publishTrackingLocation } from '../realtime/trackingSocket.js';
import {
  getTrackingArchitecture,
  getTrackingSnapshot,
  recordDemoLocation,
} from '../services/trackingService.js';
import { requirePositiveInteger } from '../utils/validation.js';
import { validateLocation } from '../utils/tracking.js';

const router = Router();

router.get('/architecture', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  res.json(await getTrackingArchitecture());
}));

router.get('/:bookingId', requireAuth, asyncHandler(async (req, res) => {
  const bookingId = requirePositiveInteger(req.params.bookingId, 'Booking ID');
  res.json({ tracking: await getTrackingSnapshot(bookingId, req.user) });
}));

router.post('/:bookingId/location', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const bookingId = requirePositiveInteger(req.params.bookingId, 'Booking ID');
  const location = await recordDemoLocation(bookingId, validateLocation(req.body));
  publishTrackingLocation(location);
  res.status(201).json({ location });
}));

export default router;
