const authService = require('../services/authService');

const COOKIE_NAME = process.env.COOKIE_NAME || 'nexlink_token';

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  };
}

const authController = {
  /**
   * Admin login only — there is no public registration endpoint.
   * The admin account is provisioned automatically at server startup
   * from ADMIN_EMAIL / ADMIN_PASSWORD in .env (see seedAdmin.js).
   */
  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      const meta = { ip: req.ip, userAgent: req.get('User-Agent') };
      const { token, admin } = await authService.login({ email, password }, meta);

      res.cookie(COOKIE_NAME, token, cookieOptions());
      res.status(200).json({
        success: true,
        message: 'Login successful.',
        user: admin
      });
    } catch (err) {
      next(err);
    }
  },

  async logout(req, res) {
    res.clearCookie(COOKIE_NAME, cookieOptions());
    res.status(200).json({ success: true, message: 'Logged out successfully.' });
  },

  async me(req, res) {
    // req.user is populated by authMiddleware
    res.status(200).json({ success: true, user: req.user });
  }
};

module.exports = authController;
