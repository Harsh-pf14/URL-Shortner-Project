const bcrypt = require('bcryptjs');
const adminModel = require('../models/adminModel');
const { appLogger, errorLogger } = require('./logger');

const SALT_ROUNDS = parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 10;

/**
 * Ensures exactly one admin account exists, created from ADMIN_EMAIL /
 * ADMIN_PASSWORD / ADMIN_NAME in .env. Since there is no public
 * registration flow, this is the only way an admin account is created.
 * Safe to call on every server startup — it's a no-op once an admin exists.
 */
async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || 'Administrator';

  if (!email || !password) {
    errorLogger.error(
      'ADMIN_EMAIL / ADMIN_PASSWORD are not set in .env — no admin account can be created.'
    );
    return;
  }

  try {
    const existingCount = await adminModel.count();
    if (existingCount > 0) {
      return; // Admin already provisioned — nothing to do.
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    await adminModel.create({ name, email, passwordHash });
    appLogger.info(`Admin account created for ${email}.`);
  } catch (err) {
    errorLogger.error(`Failed to seed admin account: ${err.message}`);
  }
}

module.exports = seedAdmin;
