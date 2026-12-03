"""Audit the SEO URLs in the static pages and the actual staged Worker deployment."""
from base64 import b64encode
from datetime import date
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
ORIGIN = 'https://mycybertutor.com'


def check_absolute_link(value, location):
    parsed = urlsplit(value)
    host = parsed.hostname or ''
    is_site = (host == 'mycybertutor.com' or host.endswith('.mycybertutor.com') or
               (host.startswith('mycybertutor.') and host.endswith('.chatgpt.site')))
    if is_site:
        assert (parsed.scheme, parsed.netloc) == ('https', 'mycybertutor.com'), (location, value)


class Page(HTMLParser):
    def __init__(self, content, location):
        super().__init__()
        self.location = location
        self.canonical = []
        self.og = []
        self.og_titles = []
        self.titles = []
        self.in_title = False
        self.indexable = True
        self.in_head = False
        self.feed(content)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'head':
            self.in_head = True
        if self.in_head and tag == 'title':
            self.in_title = True
        if self.in_head and tag == 'link' and 'canonical' in attrs.get('rel', '').lower().split():
            self.canonical.append(attrs.get('href'))
        if self.in_head and tag == 'meta':
            if attrs.get('property') == 'og:url':
                self.og.append(attrs.get('content'))
            if attrs.get('property') == 'og:title':
                self.og_titles.append(attrs.get('content'))
            if attrs.get('name') == 'robots' and 'noindex' in attrs.get('content', '').lower():
                self.indexable = False
        for name in ('href', 'src', 'action', 'formaction', 'poster'):
            if attrs.get(name):
                check_absolute_link(attrs[name], self.location)

    def handle_data(self, text):
        if self.in_title:
            self.titles.append(text)

    def handle_endtag(self, tag):
        if tag == 'head':
            self.in_head = False
        if tag == 'title':
            self.in_title = False


def embedded_json(path):
    return json.loads(path.read_text().split('export default ', 1)[1].strip().removesuffix(';'))


def delivered_body(document):
    # The release changes stylesheet and script references. Compare the
    # remaining body independently so generated content must stay intact.
    body = document.split('</head>', 1)[1]
    return re.sub(r'(<script[^>]* src="[^"?]+)\?v=[^"]+', r'\1', body)


def audit():
    expected_urls = set()
    public_files = set()
    home_variants = {}
    manifest_file = DIST / 'server/public-file-data.mjs'
    manifest = manifest_file.read_text()
    fragments = json.loads(manifest.split('export const publicFileFragments = ', 1)[1]
                           .split('\n', 1)[0].removesuffix(';'))
    staged = embedded_json(manifest_file)
    for file in staged.values():
        if 'parts' in file:
            file['text'] = ''.join(fragments[part] if isinstance(part, int) else part
                                   for part in file['parts'])
        if 'text' in file:
            data = file['text'].encode('utf-8')
            assert len(data) == file['size'] and sha256(data).hexdigest() == file['sha256']
    for file in DIST.rglob('*.html'):
        path = file.relative_to(DIST)
        if path.parts[0] in ('client', 'server'):
            continue
        html = file.read_text()
        is_variant = path.parts[0] == '_campaign'
        public_path = '/' + path.as_posix().removesuffix('index.html')
        if is_variant:
            public_path = '/'
            home_variants[file.stem.removeprefix('day-')] = html
        elif public_path == '/404.html':
            public_path = '/404'
        page = Page(html, path)
        url = ORIGIN + public_path
        assert page.canonical == [url] and page.og == [url], (path, page.canonical, page.og, url)
        if public_path in {'/challenges/code-chat/', '/challenges/fake-recruiter/'}:
            assert page.og_titles == [''.join(page.titles)], path
        if not is_variant and page.indexable:
            expected_urls.add(url)
        if not is_variant and path != Path('index.html'):
            public_files.add(path)
            shipped = staged['/' + path.as_posix()]['text']
            assert delivered_body(shipped) == delivered_body(html), f'Stale staged page {path}'
            delivered_page = Page(shipped, path)
            assert delivered_page.canonical == page.canonical and delivered_page.og == page.og
            assert delivered_page.titles == page.titles and delivered_page.og_titles == page.og_titles
    assert public_files == {Path(key.lstrip('/')) for key in staged if key.endswith('.html') and key != '/index.html'}
    assert not (DIST / 'client').exists()
    deployed_home = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e',
         "import pages from './dist/server/campaign-pages.mjs'; console.log(JSON.stringify(pages));"],
        cwd=ROOT, text=True
    ))
    assert set(home_variants) == set(deployed_home)
    for key in home_variants:
        assert delivered_body(home_variants[key]) == delivered_body(deployed_home[key]), key
    critical_hash = re.search(r'export const homeStyleHash = "([^"]+)";', manifest)[1]
    for html in deployed_home.values():
        head, _, _ = html.partition('</head>')
        style = re.search(r'<style>(.*?)</style>', head, re.S)[1]
        assert b64encode(sha256(style.encode()).digest()).decode() == critical_hash
        assert len(re.findall(r'<link rel="stylesheet"[^>]*data-home-styles>', head)) == 1
        assert re.search(r'<noscript><link rel="stylesheet"[^>]+></noscript>', head)
    for route, file in staged.items():
        if not route.endswith('.html') or route == '/index.html':
            continue
        head = file['text'].split('</head>', 1)[0]
        hrefs = re.findall(r'<link rel="stylesheet" href="([^"]+)"', head)
        assert len(hrefs) <= 2 and all(href in staged for href in hrefs), route
    assert delivered_body((DIST / '404.html').read_text()) == delivered_body(embedded_json(DIST / 'server/not-found-page.mjs'))
    assert ORIGIN + '/404' not in expected_urls and ORIGIN + '/hero/' not in expected_urls
    entries = ElementTree.parse(DIST / 'sitemap.xml').findall('.//{*}url')
    urls = [entry.findtext('{*}loc') for entry in entries]
    state = json.loads((ROOT / 'sitemap-lastmod.json').read_text())
    assert set(state) == {urlsplit(url).path for url in urls}
    for url, entry in zip(urls, entries):
        dates = entry.findall('{*}lastmod')
        assert len(dates) == 1
        assert dates[0].text == state[urlsplit(url).path]['lastmod']
        assert date.fromisoformat(dates[0].text) <= date.today(), url
    assert len(urls) == len(set(urls)) and set(urls) == expected_urls, set(urls) ^ expected_urls
    robots = (DIST / 'robots.txt').read_text()
    assert re.findall(r'^sitemap:\s*(\S+)\s*$', robots, re.I | re.M) == [ORIGIN + '/sitemap.xml']
    for name in ('robots.txt', 'sitemap.xml'):
        assert staged['/' + name]['text'] == (DIST / name).read_text()
    print(f'PASS: {len(expected_urls)} indexable URLs, two noindex pages, '
          f'{len(home_variants)} homepage variants, sitemap, robots and staged files.')


if __name__ == '__main__':
    audit()
