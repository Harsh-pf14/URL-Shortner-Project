const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const adminModel = require('../models/adminModel');
const analyticsModel = require('../models/analyticsModel');
const { appLogger, errorLogger } = require('../utils/logger');

const MAX_ATTEMPTS = parseInt(process.env.MAX_LOGIN_ATTEMPTS, 10) || 5;
const LOCKOUT_MINUTES = parseInt(process.env.LOCKOUT_TIME_MINUTES, 10) || 15;

class AuthError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

const authService = {
  /**
   * Admin-only login. There is no public registration — the single
   * admin account is provisioned automatically at startup (see
   * server/utils/seedAdmin.js) from ADMIN_EMAIL / ADMIN_PASSWORD in .env.
   */
  async login({ email, password }, meta = {}) {
    if (!email || !password) {
      throw new AuthError('Email and password are required.', 400);
    }

    const admin = await adminModel.findByEmail(email);

    if (!admin) {
      await analyticsModel.logAuthEvent({
        email,
        eventType: 'LOGIN_FAILURE',
        ipAddress: meta.ip,
        userAgent: meta.userAgent
      });
      throw new AuthError('Invalid email or password.', 401);
    }

    // Check account lockout
    if (admin.locked_until && new Date(admin.locked_until) > new Date()) {
      const minutesLeft = Math.ceil((new Date(admin.locked_until) - new Date()) / 60000);
      throw new AuthError(
        `Account locked due to repeated failed login attempts. Try again in ${minutesLeft} minute(s).`,
        423
      );
    }

    const isMatch = await bcrypt.compare(password, admin.password_hash);

    if (!isMatch) {
      await adminModel.incrementFailedAttempts(admin.id);
      const newAttempts = admin.failed_login_attempts + 1;

      await analyticsModel.logAuthEvent({
        adminId: admin.id,
        email,
        eventType: 'LOGIN_FAILURE',
        ipAddress: meta.ip,
        userAgent: meta.userAgent
      });

      if (newAttempts >= MAX_ATTEMPTS) {
        const lockUntil = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000);
        await adminModel.lockAccount(admin.id, lockUntil);
        await analyticsModel.logAuthEvent({
          adminId: admin.id,
          email,
          eventType: 'ACCOUNT_LOCKED',
          ipAddress: meta.ip,
          userAgent: meta.userAgent
        });
        errorLogger.error(`Admin account locked for ${email} after ${newAttempts} failed attempts.`);
        throw new AuthError(
          `Too many failed attempts. Account locked for ${LOCKOUT_MINUTES} minutes.`,
          423
        );
      }

      throw new AuthError('Invalid email or password.', 401);
    }

    await adminModel.resetFailedAttempts(admin.id);
    await analyticsModel.logAuthEvent({
      adminId: admin.id,
      email,
      eventType: 'LOGIN_SUCCESS',
      ipAddress: meta.ip,
      userAgent: meta.userAgent
    });

    const token = this.generateToken(admin);
    appLogger.info(`Admin logged in: ${email}`);

    return {
      token,
      admin: { id: admin.id, name: admin.name, email: admin.email }
    };
  },

  generateToken(admin) {
    return jwt.sign(
      { id: admin.id, email: admin.email, name: admin.name, role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
  },

  verifyToken(token) {
    return jwt.verify(token, process.env.JWT_SECRET);
  },

  AuthError
};

module.exports = authService;
