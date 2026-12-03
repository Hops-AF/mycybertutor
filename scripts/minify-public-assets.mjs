import {readFileSync} from 'node:fs';
import {transform} from 'esbuild';

const sources = JSON.parse(readFileSync(0, 'utf8'));
const minified = await Promise.all(Object.entries(sources).map(async ([name, source]) => {
  const loader = name.endsWith('.css') ? 'css' : 'js';
  // Leave JS in its original script/module format. Page scripts share globals.
  const {code} = await transform(source, {
    sourcefile: name,
    loader,
    minify: true,
    charset: 'utf8',
    target: 'es2022'
  });
  return [name, Buffer.byteLength(code) < Buffer.byteLength(source) ? code : source];
}));
process.stdout.write(JSON.stringify(Object.fromEntries(minified)));
