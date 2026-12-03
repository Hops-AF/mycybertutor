"""Attach Field Guide styles after the existing page and activity styles."""

from pathlib import Path
import re

_START = "<!-- FIELD_GUIDE_START -->"
_END = "<!-- FIELD_GUIDE_END -->"
_BLOCK = re.compile(rf"\s*{_START}.*?{_END}\n?", re.S)
_SHELL = re.compile(r'(<html\b[^>]*?)\s+data-field-surface="[^"]+"')


_BRAND = re.compile(
    r'<a\b(?=[^>]*\bclass="[^"]*\b(?:brand|wordmark)\b)[^>]*>(?:(?!<a\b).)*?</a>', re.S
)
_FOOTER = re.compile(r'<footer\b[^>]*>.*?</footer>', re.S)
_LOGO = '/assets/home/ct-mark'
_LOGO_ALT = "MyCyberTutor's interlocking C and T monogram"
_FOOTER_LOGO_PAGES = {
    'games/index.html', 'games/packet-journey/index.html', 'games/soc-shift/index.html',
    'challenges/index.html', 'challenges/fake-recruiter/index.html',
}


def brand_link(lazy=False):
    srcset = ', '.join(f'{_LOGO}-{width}w-v1.webp {width}w' for width in (34, 68, 102))
    loading = ' loading="lazy" decoding="async"' if lazy else ''
    return (
        '<a class="brand site-brand" href="/" aria-label="MyCyberTutor home">'
        f'<span class="brand-mark"><img src="{_LOGO}-34w-v1.webp" srcset="{srcset}"'
        f' sizes="(max-width: 520px) 27px, 33px" width="34" height="26"{loading}'
        f' alt="{_LOGO_ALT}"></span>'
        '<span>mycybertutor<span class="brand-dot">.</span></span></a>'
    )


def standardize_brand(path, html):
    # Keep the existing navigation and footer controls on each surface.
    footer = _FOOTER.search(html)
    if footer:
        original = footer[0]
        if _BRAND.search(original):
            updated = _BRAND.sub(lambda _: brand_link(lazy=True), original)
        elif path in _FOOTER_LOGO_PAGES:
            start, end = original.split('>', 1)
            updated = f'{start}>\n<div class="site-footer-brand">{brand_link(lazy=True)}</div>{end}'
        else:
            updated = original
        return (_BRAND.sub(lambda _: brand_link(), html[:footer.start()])
                + updated + html[footer.end():])
    return _BRAND.sub(lambda _: brand_link(), html)


def apply(root: Path):
    dist = root / "dist"
    pages = [(dist / "index.html", "home"), (dist / "404.html", "utility")]
    pages.extend((page, "lesson") for page in (dist / "lessons").glob("*/index.html"))
    pages.extend((page, "catalog") for page in (dist / "careers").glob("*/index.html"))
    for folder in ("games", "challenges", "shorts"):
        pages.append((dist / folder / "index.html", "catalog"))
    for folder in ("games", "challenges"):
        pages.extend((page, "activity") for page in (dist / folder).glob("*/index.html"))
    pages.append((dist / "hero/index.html", "activity"))

    for path, surface in pages:
        html = _BLOCK.sub("\n", path.read_text())
        html = _SHELL.sub(r"\1", html, count=1)
        html = re.sub(r"<html\b", f'<html data-field-surface="{surface}"', html, count=1)
        styles = ["field-theme"]
        if surface == "home":
            styles.extend(("field-catalog", "field-home"))
        elif surface == "lesson":
            styles.append("field-lesson")
        elif surface == "catalog":
            styles.append("field-catalog")
        elif surface == "activity":
            styles.append("field-activities")
        additions = [
            f'  <link rel="stylesheet" href="/assets/{style}.css?v={"field4" if style == "field-home" else "field1"}">'
            for style in styles
        ]
        if surface == "home":
            additions.append('  <script src="/assets/field-home.js?v=links1" defer></script>')
        block = "\n".join([_START, *additions, _END, ""])
        head, closing, body = html.partition("</head>")
        if not closing:
            raise ValueError(f"Page has no closing head: {path}")
        path.write_text(head.rstrip() + "\n" + block + closing + body)

    for path in dist.rglob('*.html'):
        relative = path.relative_to(dist)
        if relative.parts[0] in {'client', 'server', '_campaign'}:
            continue
        html = path.read_text()
        updated = standardize_brand(relative.as_posix(), html)
        if updated != html:
            path.write_text(updated)



if __name__ == "__main__":
    apply(Path(__file__).resolve().parent)
