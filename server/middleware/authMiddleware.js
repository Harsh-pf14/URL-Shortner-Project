const authService = require('../services/authService');
const { errorLogger } = require('../utils/logger');

function getToken(req) {
  const cookieName = process.env.COOKIE_NAME || 'nexlink_token';
  return req.cookies ? req.cookies[cookieName] : null;
}

/**
 * Protects admin-only routes by verifying the JWT stored in an HttpOnly
 * cookie. Attaches the decoded admin payload to req.user on success.
 */
function authMiddleware(req, res, next) {
  const token = getToken(req);

  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required. Please log in.' });
  }

  try {
    req.user = authService.verifyToken(token);
    next();
  } catch (err) {
    errorLogger.error(`JWT verification failed: ${err.message}`);
    return res.status(401).json({ success: false, message: 'Invalid or expired session. Please log in again.' });
  }
}

/**
 * Used on public routes (like the shorten endpoint) that anyone may call,
 * but which should still recognize a logged-in admin if one is present —
 * e.g. so a link created from the admin dashboard can be tagged with the
 * admin's id. Never blocks the request; simply leaves req.user undefined
 * if there's no valid session.
 */
function optionalAuth(req, res, next) {
  const token = getToken(req);
  if (!token) return next();

  try {
    req.user = authService.verifyToken(token);
  } catch (err) {
    // Invalid/expired token on a public route — treat as anonymous, don't block.
  }
  next();
}

module.exports = authMiddleware;
module.exports.optionalAuth = optionalAuth;
