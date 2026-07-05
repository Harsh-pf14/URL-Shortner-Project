const urlModel = require('../models/urlModel');
const { redirectCache } = require('../cache/LFUCache');
const { generateShortCode, isValidAlias } = require('../utils/generateShortCode');
const { generateQRCodeDataURL } = require('../utils/qrGenerator');
const { appLogger } = require('../utils/logger');

class UrlError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function normalizeUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (!['http:', 'https:'].includes(url.protocol)) {
      throw new Error('Invalid protocol');
    }
    return url.toString();
  } catch (err) {
    throw new UrlError('Please provide a valid URL, including http:// or https://.', 400);
  }
}

/**
 * mysql2 does not automatically convert ISO 8601 strings (e.g.
 * "2026-01-01T00:00:00.000Z" as sent by <input type="datetime-local">
 * via toISOString()) into a MySQL DATETIME literal. Convert explicitly.
 */
function toMySQLDateTime(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (isNaN(date.getTime())) {
    throw new UrlError('Invalid expiry date.', 400);
  }
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

const urlService = {
  /**
   * Creates a short URL. Publicly callable — no account required.
   * `adminId` is only set when an admin creates the link from the
   * dashboard; it is undefined/null for anonymous public visitors.
   */
  async shortenUrl({ adminId, originalUrl, customAlias, expiresAt }, baseUrl) {
    const cleanUrl = normalizeUrl(originalUrl);

    // Duplicate detection: reuse an existing active short link for the same URL
    if (!customAlias) {
      const existing = await urlModel.findByOriginalUrl(cleanUrl);
      if (existing) {
        return this._formatUrlResponse(existing, baseUrl);
      }
    }

    let shortCode;
    if (customAlias) {
      if (!isValidAlias(customAlias)) {
        throw new UrlError(
          'Custom alias must be 3-50 characters (letters, numbers, hyphens, underscores only).',
          400
        );
      }
      const taken = await urlModel.aliasExists(customAlias);
      if (taken) {
        throw new UrlError('This custom alias is already taken. Please choose another.', 409);
      }
      shortCode = customAlias;
    } else {
      shortCode = generateShortCode();
      // Extremely unlikely collision guard
      let attempts = 0;
      while (await urlModel.aliasExists(shortCode) && attempts < 5) {
        shortCode = generateShortCode();
        attempts++;
      }
    }

    const shortUrl = `${baseUrl}/${shortCode}`;
    const qrCodePath = await generateQRCodeDataURL(shortUrl);

    const created = await urlModel.create({
      adminId: adminId || null,
      originalUrl: cleanUrl,
      shortCode,
      customAlias: customAlias || null,
      qrCodePath,
      expiresAt: toMySQLDateTime(expiresAt)
    });

    appLogger.info(`Short URL created: ${shortCode} -> ${cleanUrl}`);
    return this._formatUrlResponse(created, baseUrl);
  },

  /**
   * Resolves a short code to its full URL row, using the LFU cache first
   * to avoid a database hit on repeated redirects.
   */
  async resolveShortCode(shortCode) {
    const cached = redirectCache.get(shortCode);
    if (cached) {
      return { row: cached, fromCache: true };
    }

    const row = await urlModel.findByShortCode(shortCode);
    if (!row || !row.is_active) {
      return { row: null, fromCache: false };
    }

    if (row.expires_at && new Date(row.expires_at) < new Date()) {
      return { row: null, fromCache: false, expired: true };
    }

    redirectCache.put(shortCode, row);
    return { row, fromCache: false };
  },

  invalidateCache(shortCode) {
    redirectCache.delete(shortCode);
  },

  getCacheStats() {
    return redirectCache.getStats();
  },

  /**
   * Admin-only: list every URL in the system with search/sort/filter.
   */
  async listForAdmin({ search, sortBy, sortDir, includeDeleted }, baseUrl) {
    const rows = await urlModel.findAllForAdmin({ search, sortBy, sortDir, includeDeleted });
    return rows.map((row) => this._formatUrlResponse(row, baseUrl));
  },

  async deleteUrl(id) {
    const row = await urlModel.findById(id);
    if (!row) {
      throw new UrlError('URL not found.', 404);
    }
    const deleted = await urlModel.softDelete(id);
    if (deleted) {
      this.invalidateCache(row.short_code);
    }
    return deleted;
  },

  _formatUrlResponse(row, baseUrl) {
    const now = new Date();
    const isExpired = !!(row.expires_at && new Date(row.expires_at) < now);
    let status = 'active';
    if (!row.is_active) status = 'deleted';
    else if (isExpired) status = 'expired';

    return {
      id: row.id,
      originalUrl: row.original_url,
      shortCode: row.short_code,
      shortUrl: `${baseUrl}/${row.short_code}`,
      customAlias: row.custom_alias,
      qrCode: row.qr_code_path,
      clickCount: row.click_count,
      lastAccessedAt: row.last_accessed_at,
      expiresAt: row.expires_at,
      createdAt: row.created_at,
      isActive: !!row.is_active,
      status
    };
  },

  UrlError
};

module.exports = urlService;
