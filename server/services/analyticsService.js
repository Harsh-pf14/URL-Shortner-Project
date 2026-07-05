const urlModel = require('../models/urlModel');
const analyticsModel = require('../models/analyticsModel');
const { redirectCache } = require('../cache/LFUCache');

class AnalyticsError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

const analyticsService = {
  async recordClick(row, meta = {}) {
    await urlModel.incrementClick(row.id);
    await analyticsModel.recordClick({
      urlId: row.id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      referrer: meta.referrer
    });
    // Keep cached row's click count roughly in sync for subsequent hits
    row.click_count = (row.click_count || 0) + 1;
    row.last_accessed_at = new Date().toISOString();
    redirectCache.put(row.short_code, row);
  },

  /**
   * Admin-only: click history + trend for a single URL (used by the
   * "View details" action in the admin dashboard table).
   */
  async getUrlAnalytics(urlId) {
    const url = await urlModel.findById(urlId);
    if (!url) {
      throw new AnalyticsError('URL not found.', 404);
    }

    const [history, trend] = await Promise.all([
      analyticsModel.getClickHistory(urlId, 50),
      analyticsModel.getDailyTrend(urlId, 14)
    ]);

    return {
      url: {
        id: url.id,
        shortCode: url.short_code,
        originalUrl: url.original_url,
        clickCount: url.click_count,
        lastAccessedAt: url.last_accessed_at,
        createdAt: url.created_at
      },
      history,
      trend
    };
  },

  /**
   * Admin-only: system-wide stat cards (Total / Active / Expired / Deleted
   * URLs and total clicks) plus current LFU cache performance.
   */
  async getGlobalOverview() {
    const overview = await analyticsModel.getGlobalOverview();
    const cacheStats = redirectCache.getStats();
    return { ...overview, cache: cacheStats };
  },

  /**
   * Admin-only: site-wide daily click trend for the Analytics page chart.
   */
  async getGlobalTrend(days = 14) {
    return analyticsModel.getGlobalDailyTrend(days);
  },

  AnalyticsError
};

module.exports = analyticsService;
