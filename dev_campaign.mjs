// Serve the built Worker on loopback, using the checkout as its media store.
import {createReadStream} from 'node:fs';
import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {fileURLToPath} from 'node:url';
import {handleRequest} from './dist/server/index.js';
import files from './dist/server/public-file-data.mjs';

const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  if (index === -1) return fallback;
  const value = args[index + 1];
  if (!value || value.startsWith('--')) throw new Error('Missing value for ' + name);
  return value;
}
const port = Number(option('--port', '8798'));
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid preview port');
const at = option('--at', null);
const fixedTime = at === null ? null : Date.parse(at);
if (at !== null && !Number.isFinite(fixedTime)) throw new Error('Invalid preview date');

const byKey = new Map();
for (const [route, file] of Object.entries(files)) {
  if (!('text' in file || 'encoded' in file || 'parts' in file)) {
    byKey.set('media/' + file.sha256, fileURLToPath(new URL('./dist' + route, import.meta.url)));
  }
}
const env = {
  BUCKET: {
    async get(key, {range} = {}) {
      const path = byKey.get(key);
      if (!path) return null;
      const options = range ? {start: range.offset, end: range.offset + range.length - 1} : {};
      return {body: Readable.toWeb(createReadStream(path, options))};
    }
  }
};

async function readBody(request, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({destroyOnReturn: false})) {
    size += chunk.length;
    if (size > maxBytes) {
      request.resume();
      return null;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

const server = createServer(async (req, res) => {
  try {
    const init = {method: req.method, headers: req.headers};
    if (req.method === 'POST') {
      const body = await readBody(req, 512);
      if (body === null) {
        res.writeHead(413, {Connection: 'close'}).end();
        return;
      }
      init.body = body;
    }
    const url = 'http://127.0.0.1:' + server.address().port + req.url;
    const response = await handleRequest(new Request(url, init), env, fixedTime ?? Date.now());
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) await pipeline(Readable.fromWeb(response.body), res);
    else res.end();
  } catch (error) {
    if (res.destroyed) return;
    console.error('Preview request failed:', error.message);
    if (!res.headersSent) res.writeHead(500).end('Preview error');
    else res.destroy();
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log('Local: http://127.0.0.1:' + server.address().port + '/' + (at ? ' (' + at + ')' : ''));
});
