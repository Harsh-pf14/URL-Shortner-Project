require('dotenv').config();
const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const path = require('path');

const { testConnection } = require('./server/config/db');
const { appLogger, requestLogger, errorLogger } = require('./server/utils/logger');
const seedAdmin = require('./server/utils/seedAdmin');
const { errorHandler, notFoundHandler } = require('./server/middleware/errorHandler');
const { apiLimiter } = require('./server/middleware/rateLimiter');
const urlController = require('./server/controllers/urlController');

const authRoutes = require('./server/routes/authRoutes');
const urlRoutes = require('./server/routes/urlRoutes');
const analyticsRoutes = require('./server/routes/analyticsRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// ------------------------------------------------------------
// Security & core middleware
// ------------------------------------------------------------
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:"],
        connectSrc: ["'self'"]
      }
    }
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Request logging middleware - writes to request.log
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    requestLogger.info(
      `${req.method} ${req.originalUrl} - ${res.statusCode} - ${duration}ms - IP: ${req.ip}`
    );
  });
  next();
});

// Static frontend assets
app.use('/css', express.static(path.join(__dirname, 'public/css')));
app.use('/js', express.static(path.join(__dirname, 'public/js')));
app.use('/images', express.static(path.join(__dirname, 'public/images')));

// ------------------------------------------------------------
// System routes
// ------------------------------------------------------------
app.get('/health', async (req, res) => {
  const dbConnected = await testConnection();
  res.status(dbConnected ? 200 : 503).json({
    success: dbConnected,
    status: dbConnected ? 'healthy' : 'degraded',
    database: dbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString()
  });
});

// ------------------------------------------------------------
// API routes
// ------------------------------------------------------------
app.use('/api', apiLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/url', urlRoutes);
app.use('/api/analytics', analyticsRoutes);

// ------------------------------------------------------------
// Frontend page routes
// ------------------------------------------------------------
const viewsDir = path.join(__dirname, 'views');
app.get('/', (req, res) => res.sendFile(path.join(viewsDir, 'index.html')));
app.get('/admin/login', (req, res) => res.sendFile(path.join(viewsDir, 'login.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(viewsDir, 'dashboard.html')));
app.get('/admin/analytics', (req, res) => res.sendFile(path.join(viewsDir, 'analytics.html')));

// ------------------------------------------------------------
// Short URL redirect route (must be last so it doesn't shadow other routes)
// e.g. GET /aB3xY9z -> redirects to the original long URL
// ------------------------------------------------------------
app.get('/:shortCode', urlController.redirect);

// ------------------------------------------------------------
// Error handling
// ------------------------------------------------------------
app.use(notFoundHandler);
app.use(errorHandler);

// ------------------------------------------------------------
// Start server
// ------------------------------------------------------------
app.listen(PORT, async () => {
  appLogger.info(`NexLink server running on port ${PORT}`);
  const dbOk = await testConnection();
  if (dbOk) {
    appLogger.info('Database connection established successfully.');
    await seedAdmin();
  } else {
    errorLogger.error(
      'Database connection failed. Check your .env DB_* settings and ensure MySQL is running.'
    );
  }
  // eslint-disable-next-line no-console
  console.log(`\n🚀 NexLink is running at http://localhost:${PORT}\n`);
});

process.on('unhandledRejection', (reason) => {
  errorLogger.error(`Unhandled Rejection: ${reason}`);
});

module.exports = app;
