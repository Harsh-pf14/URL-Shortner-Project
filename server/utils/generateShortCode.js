const { customAlphabet } = require('nanoid');

// Alphanumeric alphabet, avoids ambiguous characters (0/O, 1/l/I)
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const nanoid = customAlphabet(alphabet, 7);

/**
 * Generates a random short code for a URL.
 * @returns {string} A 7-character alphanumeric short code.
 */
function generateShortCode() {
  return nanoid();
}

/**
 * Validates a custom alias supplied by the user.
 * Allows letters, numbers, hyphens, and underscores, 3-50 chars.
 * @param {string} alias
 * @returns {boolean}
 */
function isValidAlias(alias) {
  if (typeof alias !== 'string') return false;
  return /^[a-zA-Z0-9_-]{3,50}$/.test(alias);
}

module.exports = { generateShortCode, isValidAlias };
