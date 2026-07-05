const winston = require('winston');
const path = require('path');
const fs = require('fs');

const logsDir = path.join(__dirname, '..', 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const baseFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `[${timestamp}] [${level.toUpperCase()}] ${stack || message}${metaStr}`;
  })
);

// Application logger - general app lifecycle events
const appLogger = winston.createLogger({
  level: 'info',
  format: baseFormat,
  transports: [
    new winston.transports.File({ filename: path.join(logsDir, 'app.log') }),
    ...(process.env.NODE_ENV !== 'production'
      ? [new winston.transports.Console({ format: winston.format.combine(winston.format.colorize(), baseFormat) })]
      : [])
  ]
});

// Request logger - HTTP request/response logs
const requestLogger = winston.createLogger({
  level: 'info',
  format: baseFormat,
  transports: [
    new winston.transports.File({ filename: path.join(logsDir, 'request.log') })
  ]
});

// Error logger - errors and exceptions
const errorLogger = winston.createLogger({
  level: 'error',
  format: baseFormat,
  transports: [
    new winston.transports.File({ filename: path.join(logsDir, 'error.log') }),
    ...(process.env.NODE_ENV !== 'production'
      ? [new winston.transports.Console({ format: winston.format.combine(winston.format.colorize(), baseFormat) })]
      : [])
  ]
});

module.exports = { appLogger, requestLogger, errorLogger };
