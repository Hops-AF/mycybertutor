"""Prepare the browser assets and HTML sent by the Worker. Keep authored files editable."""
from base64 import b64encode
from hashlib import sha256
import json
from pathlib import Path
import posixpath
import re
import subprocess
from urllib.parse import urlsplit

from build_minify import minify_sources, public_js_sources

HOME_CSS_RUNNER = Path(__file__).resolve().parent / 'scripts/extract-home-css.mjs'
STYLESHEET = re.compile(r'<link\b(?=[^>]*\brel="stylesheet")(?=[^>]*\bhref="([^"]+)")[^>]*>')
SCRIPT = re.compile(r'(<script\b[^>]*\bsrc=")([^"]+)(")')
CSS_URL = re.compile(r'''url\(\s*(["']?)([^"'\s)]+)\1\s*\)''', re.I)
OPTIONAL_STYLES = {
    'foundation-labs.css': 'data-foundation-lab=',
    'visual-labs.css': 'data-visual-lab=',
    'safety-labs.css': 'data-safety-lab=',
    'lesson-motion.css': 'class="lesson-motion"',
    'soc-shift-entry.css': 'class="soc-home-callout"',
    'recruiter.css': 'class="challenge-header"',
    'code-chat.css': 'data-code-chat-root',
}
OPTIONAL_SCRIPTS = {
    name.replace('.css', '.js'): marker
    for name, marker in OPTIONAL_STYLES.items()
    if name in {'foundation-labs.css', 'safety-labs.css', 'lesson-motion.css'}
}
SCRIPT_TAG = re.compile(r'<script\b[^>]*\bsrc="([^"]+)"[^>]*>\s*</script>')

APPLY_HOME_STYLES = """const css = document.querySelector('[data-home-styles]');
if (css.sheet) css.media = 'all';
else css.addEventListener('load', () => { css.media = 'all'; }, {once: true});"""


def local_file(path, href):
    url = urlsplit(href)
    if url.scheme or url.netloc or not url.path:
        return None
    return posixpath.normpath(posixpath.join(posixpath.dirname(path), url.path)).lstrip('/')


def selected_styles(head, body, path):
    styles = []
    for link in STYLESHEET.finditer(head):
        local = local_file(path, link[1])
        if not local:
            continue
        name = posixpath.basename(local)
        marker = OPTIONAL_STYLES.get(name)
        # The standalone Code Chat uses a different, dedicated HTML shell.
        if not marker or marker in body or (name == 'code-chat.css' and path.startswith('challenges/code-chat/')):
            styles.append(local)
    return tuple(dict.fromkeys(styles))


def stylesheet_source(dist, styles):
    chunks = []
    for path in styles:
        css = (dist / path).read_text(encoding='utf-8')
        # Rebase font or image URLs before moving the stylesheet into /assets/.
        def rebase(match):
            file = local_file(path, match[2])
            return f'url("/{file}")' if file else match[0]
        chunks.append(CSS_URL.sub(rebase, css))
    return '\n'.join(chunks)


def home_styles(css, html):
    command = subprocess.run(['node', str(HOME_CSS_RUNNER)],
                             input=json.dumps({'css': css, 'html': html}),
                             text=True, capture_output=True, check=True)
    return json.loads(command.stdout)


def prepare_delivery(dist, homepages):
    docs = {
        file.relative_to(dist).as_posix(): file.read_text(encoding='utf-8')
        for file in dist.rglob('*.html')
        if file.relative_to(dist).parts[0] not in {'client', 'server', '_campaign', 'assets'}
    }
    pages = {**docs, **{f'_campaign/{key}.html': html for key, html in homepages.items()}}
    entries = {}
    styles = {}
    home_paths = {'index.html', *(f'_campaign/{key}.html' for key in homepages)}
    for path, html in pages.items():
        head, separator, body = html.partition('</head>')
        home = path in home_paths
        document_path = 'index.html' if home else path
        signature = selected_styles(head, body, document_path)
        # Keep the base reusable across lessons and games without changing cascade order.
        groups = (signature[:1], signature[1:]) if not home and signature[:1] == ('assets/styles.css',) else (signature,)
        bundle_keys = []
        for group in filter(None, groups):
            key = (home, group)
            bundle_keys.append(key)
            if key not in styles:
                source = stylesheet_source(dist, group)
                if home:
                    home_css = home_styles(source, docs['index.html'])
                    source = home_css['full']
                styles[key] = (f'page-{len(styles)}.css', source)
        entries[path] = (head, separator, body, home, bundle_keys)

    source_js = public_js_sources(dist)
    css_sources = {name: source for name, source in styles.values()}
    minified = minify_sources({**source_js, **css_sources,
                               'critical.css': home_css['critical'],
                               'apply-home-styles.js': APPLY_HOME_STYLES})
    critical = minified['critical.css']
    style_hash = b64encode(sha256(critical.encode()).digest()).decode()
    assets = {path: minified[path] for path in source_js}
    fingerprints = {path: sha256(text.encode()).hexdigest()[:12] for path, text in assets.items()}

    def add_asset(stem, extension, content):
        digest = sha256(content.encode()).hexdigest()[:12]
        path = f'assets/{stem}-{digest}.{extension}'
        assets[path] = content
        return '/' + path

    bundle_urls = {key: add_asset('page', 'css', minified[style[0]]) for key, style in styles.items()}
    loader = add_asset('apply-home-styles', 'js', minified['apply-home-styles.js'])

    def render(path, entry):
        head, separator, body, home, bundle_keys = entry
        document_path = 'index.html' if home else path
        if bundle_keys:
            hrefs = [bundle_urls[key] for key in bundle_keys]
            bundle = ''.join(f'<link rel="stylesheet" href="{href}">' for href in hrefs)
            if home:
                (href,) = hrefs
                bundle = (f'<style>{critical}</style>'
                          f'<link rel="stylesheet" href="{href}" media="print" data-home-styles>'
                          f'<script src="{loader}" async></script>'
                          f'<noscript><link rel="stylesheet" href="{href}"></noscript>')
            rendered = False

            def replace_link(match):
                nonlocal rendered
                if local_file(document_path, match[1]) is None:
                    return match[0]
                if rendered:
                    return ''
                rendered = True
                return bundle

            head = STYLESHEET.sub(replace_link, head)

        def remove_unused_script(match):
            local = local_file(document_path, match[1]) or ''
            marker = OPTIONAL_SCRIPTS.get(posixpath.basename(local))
            return '' if marker and marker not in body else match[0]

        def version_script(match):
            local = local_file(document_path, match[2])
            if local not in fingerprints:
                return match[0]
            url = '/' + local if home else urlsplit(match[2]).path
            return f'{match[1]}{url}?v={fingerprints[local]}{match[3]}'

        page = SCRIPT_TAG.sub(remove_unused_script, head + separator + body)
        return SCRIPT.sub(version_script, page)

    optimized = {path: render(path, entry) for path, entry in entries.items()}
    assets.update({path: optimized[path] for path in docs})
    return assets, {key: optimized[f'_campaign/{key}.html'] for key in homepages}, style_hash


def write_homepages(path, pages):
    # The calendar variants share almost all markup, including inline styles.
    positions = {}
    page_lines = {}
    for key, html in pages.items():
        page_lines[key] = [positions.setdefault(line, len(positions))
                           for line in html.splitlines(keepends=True)]
    path.write_text(
        'const lines = ' + json.dumps(list(positions), ensure_ascii=False) + ';\n'
        + 'const pages = ' + json.dumps(page_lines) + ';\n'
        + "export default Object.fromEntries(Object.entries(pages).map(([key, indexes]) => "
          "[key, indexes.map(index => lines[index]).join('')]));\n",
        encoding='utf-8',
    )
