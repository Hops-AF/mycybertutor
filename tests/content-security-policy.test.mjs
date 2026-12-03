import assert from 'node:assert/strict';
import test from 'node:test';
import {contentSecurityPolicy} from '../content-security-policy.mjs';

function directives(html) {
  return Object.fromEntries(contentSecurityPolicy(html).split('; ').map(entry => {
    const [name, ...values] = entry.split(' ');
    return [name, values];
  }));
}

test('HTML grants only the edge bot check a fresh inline-script nonce', () => {
  const a = directives(true);
  const b = directives(true);
  const nonce = a['script-src'].find(source => source.startsWith("'nonce-"));
  assert.match(nonce, /^'nonce-[A-Za-z0-9+/]{22}=='$/);
  assert.ok(!b['script-src'].includes(nonce));
  assert.deepEqual(a['script-src'].filter(value => value !== nonce), directives(false)['script-src']);
  assert.deepEqual(a['script-src-attr'], ["'none'"]);
  assert.deepEqual(a['style-src'], ["'self'"]);
  assert.deepEqual(a['frame-ancestors'], ["'none'"]);
});

test('GA4 exceptions are scoped to their specific resource types', () => {
  const policy = directives(false);
  assert.deepEqual(policy['script-src'], ["'self'", 'https://www.googletagmanager.com']);
  assert.deepEqual(policy['font-src'], ["'self'"]);
  assert.deepEqual(policy['media-src'], ["'self'"]);
  assert.ok(policy['connect-src'].includes('https://*.analytics.google.com/g/'));
  assert.doesNotMatch(contentSecurityPolicy(true), /unsafe-inline|unsafe-eval|doubleclick|youtube|https:\/\/\*\.google\.com(?:\s|;)/);
});
