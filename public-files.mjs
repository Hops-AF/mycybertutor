import files, {publicFileFragments} from './public-file-data.mjs';

function notFound() {
  return new Response(null, {status: 404});
}

function unavailable() {
  return new Response(null, {status: 503, headers: {'Cache-Control': 'no-store'}});
}

// A malformed or multi-part range can be ignored. A valid, unsatisfiable
// single range receives 416 and the object's total length.
function byteRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value ?? '');
  if (!match || (!match[1] && !match[2])) return null;
  const first = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const last = !match[1] || !match[2] ? size - 1 : Math.min(size - 1, Number(match[2]));
  if (first > last || first >= size) return {unsatisfiable: true};
  return {offset: first, length: last - first + 1};
}

export async function servePublicFile(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  let route = path;
  let redirect = null;
  if (path.endsWith('/')) {
    route += 'index.html';
  } else if (path.endsWith('/index.html') && Object.hasOwn(files, path)) {
    redirect = path.slice(0, -'index.html'.length);
  } else if (Object.hasOwn(files, path + '/index.html')) {
    redirect = path + '/';
  } else if (path.endsWith('.html') && Object.hasOwn(files, path)) {
    redirect = path.slice(0, -'.html'.length);
  } else if (Object.hasOwn(files, path + '.html')) {
    route += '.html';
  }

  if (!redirect && !Object.hasOwn(files, route)) return notFound();
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, {status: 405, headers: {Allow: 'GET, HEAD'}});
  }
  if (redirect) return new Response(null, {status: 307, headers: {Location: redirect + url.search}});

  const file = files[route];
  const etag = '"' + file.sha256 + '"';
  const headers = new Headers({'Content-Type': file.type, ETag: etag});
  const receivedTags = request.headers.get('If-None-Match');
  // HTML gets a fresh CSP nonce and a complete representation on revalidation.
  if (!file.type.startsWith('text/html') && receivedTags?.split(',').some(value => {
    const tag = value.trim();
    return tag === '*' || tag.replace(/^W\//, '') === etag;
  })) {
    return new Response(null, {status: 304, headers});
  }

  headers.set('Content-Length', String(file.size));
  if (file.parts) {
    const body = request.method === 'HEAD' ? null
      : file.parts.map(part => typeof part === 'number' ? publicFileFragments[part] : part).join('');
    return new Response(body, {headers});
  }
  if (Object.hasOwn(file, 'text')) {
    return new Response(request.method === 'HEAD' ? null : file.text, {headers});
  }
  if (file.encoded) {
    const bytes = request.method === 'HEAD' ? null : Uint8Array.from(atob(file.encoded), char => char.charCodeAt(0));
    return new Response(bytes, {headers});
  }
  headers.set('Accept-Ranges', 'bytes');
  if (request.method === 'HEAD') return new Response(null, {headers});

  const ifRange = request.headers.get('If-Range');
  const range = !ifRange || ifRange === etag ? byteRange(request.headers.get('Range'), file.size) : null;
  if (range?.unsatisfiable) {
    headers.set('Content-Range', 'bytes */' + file.size);
    headers.set('Content-Length', '0');
    return new Response(null, {status: 416, headers});
  }
  const key = 'media/' + file.sha256;
  try {
    const object = await env.BUCKET.get(key, range ? {range} : undefined);
    if (!object?.body) return unavailable();
    if (range) {
      const last = range.offset + range.length - 1;
      headers.set('Content-Range', 'bytes ' + range.offset + '-' + last + '/' + file.size);
      headers.set('Content-Length', String(range.length));
    }
    return new Response(object.body, {status: range ? 206 : 200, headers});
  } catch (error) {
    console.error('Public media read failed', route, error.message);
    return unavailable();
  }
}
