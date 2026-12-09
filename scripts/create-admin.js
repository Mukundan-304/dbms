import 'dotenv/config';
import '../server/config/env.js';
import bcrypt from 'bcryptjs';
import { pool } from '../server/config/db.js';

function getAdminInput() {
  const fields = {
    name: process.env.ADMIN_NAME?.trim(),
    email: process.env.ADMIN_EMAIL?.trim().toLowerCase(),
    phone: process.env.ADMIN_PHONE?.trim(),
    password: process.env.ADMIN_PASSWORD,
  };
  const missing = Object.entries(fields).filter(([, value]) => !value).map(([key]) => `ADMIN_${key.toUpperCase()}`);
  if (missing.length) {
    throw new Error(`Set ${missing.join(', ')} in the environment before running npm run admin:create.`);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address.');
  }
  if (fields.password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters long.');
  }
  if (fields.name.length > 120 || fields.email.length > 190 || fields.phone.length > 24) {
    throw new Error('Admin name, email, or phone exceeds the database field limit.');
  }
  return fields;
}

async function createAdmin() {
  const admin = getAdminInput();
  const passwordHash = await bcrypt.hash(admin.password, 12);
  let connection;
  let committed = false;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [[existing]] = await connection.execute(
      'SELECT customer_id FROM customers WHERE email = ? FOR UPDATE',
      [admin.email],
    );
    if (existing) {
      await connection.execute(
        `UPDATE customers
         SET full_name = ?, phone = ?, password_hash = ?, role = 'ADMIN'
         WHERE customer_id = ?`,
        [admin.name, admin.phone, passwordHash, existing.customer_id],
      );
    } else {
      await connection.execute(
        `INSERT INTO customers (full_name, email, phone, password_hash, role)
         VALUES (?, ?, ?, ?, 'ADMIN')`,
        [admin.name, admin.email, admin.phone, passwordHash],
      );
    }
    await connection.commit();
    committed = true;
    console.log(`Administrator account is ready for ${admin.email}.`);
  } catch (error) {
    if (connection && !committed) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Admin setup rollback failed:', rollbackError.message);
      }
    }
    throw error;
  } finally {
    connection?.release();
    await pool.end();
  }
}

createAdmin().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
