"""Index the site's finished canonical pages and retain their lastmod dates."""
from datetime import date
from hashlib import sha256
from html.parser import HTMLParser
import json
import re
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape

NAMESPACE = 'http://www.sitemaps.org/schemas/sitemap/0.9'
ORIGIN = 'https://mycybertutor.com'
# Cache-busting a shared script or stylesheet does not revise each page's content.
ASSET_VERSION = re.compile(r'(\b(?:src|href)="/?assets/[^"?#]+\.(?:css|m?js))\?v=[^"&#]+(?=")')


def page_digest(html):
    return sha256(ASSET_VERSION.sub(r'\1', html).encode('utf-8')).hexdigest()


class PageIndex(HTMLParser):
    def __init__(self, head):
        super().__init__()
        self.canonicals = []
        self.noindex = False
        self.feed(head)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'link' and 'canonical' in (attrs.get('rel') or '').lower().split():
            self.canonicals.append(attrs.get('href'))
        if tag == 'meta' and (attrs.get('name') or '').lower() == 'robots':
            self.noindex |= 'noindex' in re.split(r'[\s,]+', (attrs.get('content') or '').lower())


def indexable_pages(dist):
    pages = {}
    for document in sorted(dist.rglob('*.html')):
        path = document.relative_to(dist)
        if path.parts[0] in {'assets', 'client', 'server', '_campaign', '_appgen_meta'}:
            continue
        html = document.read_text()
        head, closing, _ = html.partition('</head>')
        if not closing:
            raise ValueError(f'Cannot index {path}: missing document head')
        metadata = PageIndex(head)
        if metadata.noindex:
            continue
        route = '/' + path.as_posix()
        if path.name == 'index.html':
            route = route.removesuffix('index.html')
        canonical = ORIGIN + route
        if metadata.canonicals != [canonical]:
            raise ValueError(f'Cannot index {path}: expected canonical {canonical}')
        pages[canonical] = html
    return pages


def update_sitemap(dist, state_path, today=None):
    today = (today or date.today()).isoformat()
    previous = json.loads(state_path.read_text())
    sitemap = dist / 'sitemap.xml'
    discovered = indexable_pages(dist)
    prior_urls = [loc.text for loc in ET.parse(sitemap).findall(f'.//{{{NAMESPACE}}}loc')] if sitemap.exists() else []
    # Keep the established order and append newly published pages deterministically.
    urls = dict.fromkeys([url for url in prior_urls if url in discovered] + sorted(discovered))
    pages = {}
    entries = []
    for url in urls:
        route = urlsplit(url).path
        digest = page_digest(discovered[url])
        prior = previous.get(route)
        lastmod = prior['lastmod'] if prior and prior['sha256'] == digest else today
        pages[route] = {'lastmod': lastmod, 'sha256': digest}
        entries.append(f'  <url><loc>{escape(url)}</loc><lastmod>{lastmod}</lastmod></url>\n')
    state_path.write_text(json.dumps(pages, indent=2, sort_keys=True) + '\n')
    sitemap.write_text('<?xml version="1.0" encoding="UTF-8"?>\n'
                       f'<urlset xmlns="{NAMESPACE}">\n' + ''.join(entries) + '</urlset>\n')
