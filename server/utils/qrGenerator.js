const QRCode = require('qrcode');

/**
 * Generates a QR code as a base64 data URL for the given text (usually a short URL).
 * @param {string} text - The URL/text to encode.
 * @returns {Promise<string>} A base64-encoded PNG data URL.
 */
async function generateQRCodeDataURL(text) {
  try {
    const dataUrl = await QRCode.toDataURL(text, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 300,
      color: {
        dark: '#1a1a2e',
        light: '#ffffff'
      }
    });
    return dataUrl;
  } catch (err) {
    throw new Error(`QR code generation failed: ${err.message}`);
  }
}

module.exports = { generateQRCodeDataURL };
