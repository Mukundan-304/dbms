import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { config } from '../config/env.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { HttpError } from '../middleware/httpError.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireText } from '../utils/validation.js';

const router = Router();

function signToken(customer) {
  return jwt.sign(
    { id: customer.customer_id, name: customer.full_name, role: customer.role },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn },
  );
}

router.post('/register', asyncHandler(async (req, res) => {
  const fullName = requireText(req.body.fullName, 'Name', 120);
  const email = requireText(req.body.email, 'Email', 190).toLowerCase();
  const phone = requireText(req.body.phone, 'Phone', 24);
  const password = requireText(req.body.password, 'Password', 100);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  if (password.length < 8) {
    throw new HttpError(400, 'Password must be at least 8 characters long.');
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const [result] = await pool.execute(
    'INSERT INTO customers (full_name, email, phone, password_hash) VALUES (?, ?, ?, ?)',
    [fullName, email, phone, passwordHash],
  );
  const [[customer]] = await pool.execute(
    'SELECT customer_id, full_name, email, role FROM customers WHERE customer_id = ?',
    [result.insertId],
  );
  return res.status(201).json({ token: signToken(customer), user: customer });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const email = requireText(req.body.email, 'Email', 190).toLowerCase();
  const password = requireText(req.body.password, 'Password', 100);
  const [[customer]] = await pool.execute(
    'SELECT customer_id, full_name, email, password_hash, role FROM customers WHERE email = ?',
    [email],
  );
  if (!customer || !(await bcrypt.compare(password, customer.password_hash))) {
    throw new HttpError(401, 'Email or password is incorrect.');
  }
  return res.json({
    token: signToken(customer),
    user: {
      customer_id: customer.customer_id,
      full_name: customer.full_name,
      email: customer.email,
      role: customer.role,
    },
  });
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const [[customer]] = await pool.execute(
    'SELECT customer_id, full_name, email, phone, role FROM customers WHERE customer_id = ?',
    [req.user.id],
  );
  if (!customer) {
    throw new HttpError(404, 'Customer account not found.');
  }
  return res.json({ user: customer });
}));

export default router;
