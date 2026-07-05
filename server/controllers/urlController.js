const urlService = require('../services/urlService');
const analyticsService = require('../services/analyticsService');

function getBaseUrl(req) {
  return process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
}

const urlController = {
  /**
   * Public endpoint — anyone can shorten a URL, no account required.
   * If called while an admin is logged in (e.g. from the dashboard's
   * "New URL" button), the link is tagged with that admin's id.
   */
  async shorten(req, res, next) {
    try {
      const { originalUrl, customAlias, expiresAt } = req.body;
      if (!originalUrl) {
        return res.status(400).json({ success: false, message: 'originalUrl is required.' });
      }
      const baseUrl = getBaseUrl(req);
      const result = await urlService.shortenUrl(
        { adminId: req.user ? req.user.id : null, originalUrl, customAlias, expiresAt },
        baseUrl
      );
      res.status(201).json({ success: true, message: 'Short URL created.', data: result });
    } catch (err) {
      next(err);
    }
  },

  // Admin-only: full system-wide URL list with search/sort/filter
  async list(req, res, next) {
    try {
      const baseUrl = getBaseUrl(req);
      const { search = '', sortBy = 'created', sortDir = 'desc', includeDeleted } = req.query;
      const urls = await urlService.listForAdmin(
        {
          search: String(search).trim(),
          sortBy: String(sortBy),
          sortDir: String(sortDir),
          includeDeleted: includeDeleted === 'true' || includeDeleted === '1'
        },
        baseUrl
      );
      res.status(200).json({ success: true, data: urls });
    } catch (err) {
      next(err);
    }
  },

  // Handles GET /:shortCode as a top-level public redirect route (mounted outside /api)
  async redirect(req, res, next) {
    try {
      const { shortCode } = req.params;
      const { row, expired } = await urlService.resolveShortCode(shortCode);

      if (expired) {
        return res.status(410).send('<h1>410 - This link has expired.</h1>');
      }
      if (!row) {
        return res.status(404).send('<h1>404 - Short URL not found.</h1>');
      }

      await analyticsService.recordClick(row, {
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        referrer: req.get('Referer')
      });

      res.redirect(302, row.original_url);
    } catch (err) {
      next(err);
    }
  },

  // Public: GET /api/url/:shortCode - returns URL details as JSON (not a redirect)
  async getDetails(req, res, next) {
    try {
      const { shortCode } = req.params;
      const { row, expired } = await urlService.resolveShortCode(shortCode);

      if (expired) {
        return res.status(410).json({ success: false, message: 'This short URL has expired.' });
      }
      if (!row) {
        return res.status(404).json({ success: false, message: 'Short URL not found.' });
      }

      res.status(200).json({
        success: true,
        data: {
          shortCode: row.short_code,
          originalUrl: row.original_url,
          clickCount: row.click_count,
          lastAccessedAt: row.last_accessed_at,
          createdAt: row.created_at
        }
      });
    } catch (err) {
      next(err);
    }
  },

  // Admin-only: delete (soft) any URL in the system
  async remove(req, res, next) {
    try {
      const { id } = req.params;
      await urlService.deleteUrl(parseInt(id, 10));
      res.status(200).json({ success: true, message: 'URL deleted successfully.' });
    } catch (err) {
      next(err);
    }
  },

  // Admin-only: current LFU cache performance
  async cacheStats(req, res) {
    res.status(200).json({ success: true, data: urlService.getCacheStats() });
  }
};

module.exports = urlController;
