"""Build the Worker resource index from the public files shipped in this checkout."""
from base64 import b64encode
from collections import Counter
from hashlib import sha256
import json
import mimetypes
from pathlib import Path
import re
import shutil

SOURCE = Path(__file__).resolve().parent
TEXT_TYPES = {
    '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript',
    '.json': 'application/json', '.license': 'text/plain', '.md': 'text/markdown',
    '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.txt': 'text/plain',
    '.vtt': 'text/vtt', '.xml': 'application/xml',
}


def share_stylesheet_fragments(files):
    """Store repeated CSS across bundles without changing any response bytes."""
    parts = {route: re.split(r'(?<=})', file['text'])
             for route, file in files.items()
             if file['type'].startswith('text/css') and 'text' in file}
    counts = Counter(part for entry in parts.values() for part in entry if part)
    fragments = [part for part, count in counts.items() if count > 1]
    indices = {part: index for index, part in enumerate(fragments)}
    for route, entry in parts.items():
        if not any(part in indices for part in entry):
            continue
        files[route]['parts'] = [indices.get(part, part) for part in entry if part]
        del files[route]['text']
    return fragments


def build_public_files(client: Path, server: Path, delivery=None, home_style_hash=''):
    files = {}
    delivery = delivery or {}
    for path in sorted(client.rglob('*')):
        parts = path.relative_to(client).parts
        if not path.is_file() or any(part.startswith('.') for part in parts):
            continue
        if parts[0] in {'_headers', '_redirects', '_campaign', '_appgen_meta', 'server', 'client'}:
            continue
        route = '/' + '/'.join(parts)
        delivered = delivery.get('/'.join(parts))
        data = path.read_bytes() if delivered is None else delivered.encode('utf-8')
        digest = sha256(data).hexdigest()
        kind = TEXT_TYPES.get(path.suffix.lower())
        entry = {'sha256': digest, 'size': len(data)}
        if (route.startswith('/assets/shorts/home/') or route.startswith('/assets/home/')) and path.suffix == '.webp':
            # Keep the small responsive homepage derivatives with the release.
            entry.update(type='image/webp', encoded=b64encode(data).decode('ascii'))
        elif not kind:
            entry['type'] = kind or mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
        else:
            entry['text'] = data.decode('utf-8')
            entry['type'] = kind + '; charset=utf-8'
        files[route] = entry

    for name, text in delivery.items():
        route = '/' + name
        if route not in files:
            data = text.encode('utf-8')
            files[route] = {'sha256': sha256(data).hexdigest(), 'size': len(data),
                            'type': TEXT_TYPES[Path(name).suffix] + '; charset=utf-8', 'text': text}

    server.mkdir(parents=True, exist_ok=True)
    fragments = share_stylesheet_fragments(files)
    module = f'export const homeStyleHash = {json.dumps(home_style_hash)};\n'
    module += 'export const publicFileFragments = ' + json.dumps(fragments, ensure_ascii=False, separators=(',', ':')) + ';\n'
    module += 'export default ' + json.dumps(files, separators=(',', ':'), ensure_ascii=False) + ';\n'
    (server / 'public-file-data.mjs').write_text(module, encoding='utf-8')
    shutil.copy2(SOURCE / 'public-files.mjs', server / 'public-files.mjs')
