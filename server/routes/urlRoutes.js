const express = require('express');
const router = express.Router();
const urlController = require('../controllers/urlController');
const authMiddleware = require('../middleware/authMiddleware');
const { optionalAuth } = authMiddleware;

// Public — anyone can shorten a URL, no account required
router.post('/shorten', optionalAuth, urlController.shorten);

// Admin-only management endpoints
router.get('/list', authMiddleware, urlController.list);
router.get('/cache-stats', authMiddleware, urlController.cacheStats);
router.delete('/:id', authMiddleware, urlController.remove);

// Public read-only lookup
router.get('/:shortCode', urlController.getDetails);

module.exports = router;
