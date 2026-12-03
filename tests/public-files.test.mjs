import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { after, before, test } from 'node:test';
import { isVersionedAsset } from '../asset-cache.mjs';

const media = Buffer.from('abcdefghij');
const digest = createHash('sha256').update(media).digest('hex');
const sharedCss = '.panel{color:#263225;background:#f6f4e9}';
const stylesheets = {
  '/lab.css': sharedCss + '.lab{display:grid}\n',
  '/lesson.css': sharedCss + '.lesson::after{content:"✓"}\n',
};
const root = new URL('../', import.meta.url);
let dir;
let serve;
const store = {
  async get(key, options) {
    assert.equal(key, 'media/' + digest);
    const r = options?.range;
    return {body: r ? media.subarray(r.offset, r.offset + r.length) : media};
  }
};
const request = (path, init = {}, bucket = store) =>
  serve(new Request('https://mycybertutor.com' + path, init), {BUCKET: bucket});

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'myct-public-files-'));
  await mkdir(join(dir, 'client', 'lessons'), {recursive: true});
  await writeFile(join(dir, 'client', 'lessons', 'index.html'), '<p>✓</p>');
  for (const [path, css] of Object.entries(stylesheets)) {
    await writeFile(join(dir, 'client', path), css);
  }
  await writeFile(join(dir, 'client', 'lesson.mp4'), media);
  await writeFile(join(dir, 'client', '_headers'), 'Internal configuration');
  const build = () => execFileSync('python3', ['-c',
    'from pathlib import Path; import sys; from build_public_files import build_public_files; d=Path(sys.argv[1]); build_public_files(d/"client", d/"server")', dir
  ], {cwd: root, stdio: 'pipe'});
  build();
  ({servePublicFile: serve} = await import(pathToFileURL(join(dir, 'server', 'public-files.mjs'))));
});
after(async () => { if (dir) await rm(dir, {recursive: true, force: true}); });

test('serves canonical HTML, redirects aliases with queries, and rejects unmapped files', async () => {
  for (const path of ['/lessons', '/lessons/index.html']) {
    const redirected = await request(path + '?a=%2B');
    assert.equal(redirected.status, 307);
    assert.equal(redirected.headers.get('location'), '/lessons/?a=%2B');
  }
  const response = await request('/lessons/');
  assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(await response.text(), '<p>✓</p>');
  assert.equal(response.headers.get('content-length'), String(Buffer.byteLength('<p>✓</p>')));
  assert.equal((await request('/lessons/', {method: 'HEAD'})).body, null);
  assert.equal((await request('/lessons/', {method: 'POST'})).status, 405);
  assert.equal((await request('/missing')).status, 404);
  assert.equal((await request('/_headers')).status, 404);
});

test('serves shared stylesheet fragments with the original bytes and metadata', async () => {
  for (const [path, css] of Object.entries(stylesheets)) {
    const response = await request(path);
    const etag = '"' + createHash('sha256').update(css).digest('hex') + '"';
    assert.equal(response.status, 200);
    assert.equal(await response.text(), css);
    assert.equal(response.headers.get('content-type'), 'text/css; charset=utf-8');
    assert.equal(response.headers.get('content-length'), String(Buffer.byteLength(css)));
    assert.equal(response.headers.get('etag'), etag);
    const head = await request(path, {method: 'HEAD'});
    assert.equal(head.body, null);
    assert.equal(head.headers.get('etag'), etag);
    assert.equal(head.headers.get('content-length'), response.headers.get('content-length'));
    assert.equal((await request(path, {headers: {'If-None-Match': etag}})).status, 304);
  }
});

test('reads full media, validates etags without a storage read, and handles storage outages', async () => {
  const response = await request('/lesson.mp4');
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'abcdefghij');
  assert.equal(response.headers.get('content-type'), 'video/mp4');
  const etag = '"' + digest + '"';
  assert.equal(response.headers.get('etag'), etag);
  for (const match of [etag, '*', 'W/' + etag, '"other", ' + etag]) {
    const fresh = await request('/lesson.mp4', {headers: {'If-None-Match': match}}, {});
    assert.equal(fresh.status, 304);
    assert.equal(fresh.body, null);
  }
  assert.equal((await request('/lesson.mp4', {method: 'HEAD'}, {})).status, 200);
  assert.equal((await request('/lesson.mp4', {}, {get: async () => null})).status, 503);
});

test('supports closed, open, suffix, unsatisfiable and If-Range media reads', async () => {
  for (const [range, expected, bounds] of [
    ['0-0','a','0-0'], ['2-4','cde','2-4'], ['8-','ij','8-9'],
    ['-2','ij','8-9'], ['8-20','ij','8-9'], ['-20','abcdefghij','0-9']
  ]) {
    const res = await request('/lesson.mp4', {headers:{Range: 'bytes=' + range, 'If-Range': '"' + digest + '"'}});
    assert.equal(res.status, 206);
    assert.equal(res.headers.get('content-range'), 'bytes ' + bounds + '/10');
    assert.equal(res.headers.get('content-length'), String(expected.length));
    assert.equal(await res.text(), expected);
  }
  for (const range of ['10-', '-0']) {
    const res = await request('/lesson.mp4', {headers: {Range: 'bytes=' + range}});
    assert.equal(res.status, 416);
    assert.equal(res.headers.get('content-range'), 'bytes */10');
    assert.equal(res.body, null);
  }
  const changed = await request('/lesson.mp4', {headers: {Range: 'bytes=4-5', 'If-Range': '"old"'}});
  assert.equal(changed.status, 200);
  assert.equal(await changed.text(), 'abcdefghij');
  assert.equal((await request('/lesson.mp4', {headers: {Range: 'bytes=0-1,8-9'}})).status, 200);
});

test('identifies versioned assets without mistaking font weights or video IDs for versions', () => {
  const versioned = ['/assets/analytics.js?v=resource-links1', '/assets/site.css?v=3', '/assets/module.67ab46cd.mjs', '/hero/vendor/three.r169.module.min.js', '/assets/lesson-clips/recovery-v2.webp', '/assets/logo.svg?v=ct2', '/assets/site.woff2?v=1.2.3'];
  const mutable = ['/index.html?v=2','/assets/analytics.js', '/assets/site.css?utm_source=v1', '/assets/site.css?v=latest', '/assets/site.css?v=1&v=2', '/hero/vendor/fonts/inter-latin-400-normal.woff2', '/assets/shorts/GNf-wmuoxc8.jpg'];
  for (const path of versioned) assert.equal(isVersionedAsset(new URL(path, 'https://mycybertutor.com')), true, path);
  for (const path of mutable) assert.equal(isVersionedAsset(new URL(path, 'https://mycybertutor.com')), false, path);
});
