// The host injects its same-origin Cloudflare bot check into HTML, including
// error pages. Cloudflare reads this per-response nonce and marks its script.
export function contentSecurityPolicy(isHtml = false, styleHash = '') {
  const nonce = isHtml
    ? " 'nonce-" + btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))) + "'"
    : '';
  const googleTag = 'https://www.googletagmanager.com';
  const googleAnalytics = 'https://*.google-analytics.com';
  // The non-advertising GA4 tag selects a regional collector and can request
  // Google's consent-region lookup. Grant those paths without opening google.com.
  const googleMeasurement = [
    'https://analytics.google.com/g/', 'https://*.analytics.google.com/g/',
    'https://www.google.com/g/collect', 'https://www.google.com/ccm/geo',
    'https://www.google.com/ccm/collect'
  ].join(' ');

  return [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'none'",
    "script-src 'self' " + googleTag + nonce,
    "script-src-attr 'none'",
    "style-src 'self'" + (styleHash ? " 'sha256-" + styleHash + "'" : ''),
    "font-src 'self'",
    "img-src 'self' " + googleTag + ' ' + googleAnalytics,
    "media-src 'self'",
    "connect-src 'self' " + googleTag + ' ' + googleAnalytics + ' ' + googleMeasurement,
    "frame-src 'self'",
    "worker-src 'self'"
  ].join('; ');
}
