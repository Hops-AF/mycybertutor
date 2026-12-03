"""Finish the readable pages for local previews and the hosting build."""
from hashlib import sha256
import re
import shutil

from build_campaign import build as build_campaign
from build_footer_resources import apply as build_footer_resources
from build_navigation import apply as build_navigation
from build_sitemap import update_sitemap
from field_guide import apply as apply_field_guide


def version_asset_links(out):
    # An immutable URL must change whenever its linked stylesheet or script changes.
    link = re.compile(r'((?:src|href)="(?P<path>/?assets/[^"?#]+\.(?:m?js|css)))(?:\?v=[^"#&]+)(")')
    versions = {}

    def version(match):
        path = match['path'].lstrip('/')
        if path not in versions:
            versions[path] = sha256((out / path).read_bytes()).hexdigest()[:12]
        return f'{match[1]}?v={versions[path]}"'

    for page in out.rglob('*.html'):
        if page.relative_to(out).parts[0] not in {'client', 'server', '_campaign'}:
            original = page.read_text()
            updated = link.sub(version, original)
            if updated != original:
                page.write_text(updated)


def finalize_pages(root):
    out = root / 'dist'
    # The standalone hero remains a non-indexed preview route.
    shutil.copytree(root / 'hero', out / 'hero', dirs_exist_ok=True)
    build_navigation(root)
    build_footer_resources(root)
    apply_field_guide(root)
    version_asset_links(out)
    build_campaign()
    update_sitemap(out, root / 'sitemap-lastmod.json')
