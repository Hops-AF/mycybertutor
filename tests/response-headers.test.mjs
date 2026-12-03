import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.mjs';

test('the same security boundary covers HTML, files, APIs, redirects and errors', async () => {
  for (const [path, status, cache] of [
    ['/', 200, 'public, max-age=0, must-revalidate'],
    ['/lessons/', 200, 'public, max-age=0, must-revalidate'],
    ['/not-in-the-catalog/', 404, 'public, max-age=0, must-revalidate'],
    ['/assets/analytics.js?v=resource-links1', 200, 'public, max-age=31536000, immutable'],
    ['/assets/ct-mark.svg', 200, 'public, max-age=0, must-revalidate'],
    ['/assets/missing.js?v=1', 404, null],
    ['/api/analytics-policy', 200, 'private, no-store'],
    ['/lessons', 307, null]
  ]) {
    const request = new Request('https://mycybertutor.com' + path, {headers: {Origin:'https://example.org'}});
    const result = await worker.fetch(request, {});
    assert.equal(result.status, status, path);
    assert.equal(result.headers.get('Strict-Transport-Security'), 'max-age=31536000; includeSubDomains');
    assert.equal(result.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.equal(result.headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
    assert.equal(result.headers.get('Permissions-Policy'), 'camera=(), microphone=(), geolocation=()');
    assert.equal(result.headers.get('X-Frame-Options'), 'DENY');
    assert.match(result.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
    assert.equal(result.headers.has('Access-Control-Allow-Origin'), false);
    assert.equal(result.headers.get('Cache-Control'), cache, path);
  }
  const html = await worker.fetch(new Request('https://mycybertutor.com/lessons/', {
    headers: {'If-None-Match': '*'}
  }), {});
  assert.equal(html.status, 200);
  assert.equal(html.headers.has('ETag'), false);
});

test('the printed account map shortcut preserves the query and opens the Try exercise', async () => {
  for (const path of ['/account-map', '/account-map/']) {
    const request = new Request('https://mycybertutor.com' + path + '?from=short', {method: 'HEAD'});
    const response = await worker.fetch(request, {});
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('Location'), '/lessons/account-map/?from=short#account-map');
    assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  }
});
