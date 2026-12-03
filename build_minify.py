"""Minify release assets without rewriting their editable sources."""

import json
from pathlib import Path
import subprocess

RUNNER = Path(__file__).resolve().parent / 'scripts' / 'minify-public-assets.mjs'


def minify_sources(sources: dict[str, str]) -> dict[str, str]:
    result = subprocess.run(
        ['node', str(RUNNER)], input=json.dumps(sources), text=True,
        stdout=subprocess.PIPE, check=True,
    )
    return json.loads(result.stdout)


def public_js_sources(dist: Path) -> dict[str, str]:
    sources = {}
    for folder in ('assets', 'hero'):
        for path in sorted((dist / folder).rglob('*')):
            route = path.relative_to(dist)
            if 'vendor' not in route.parts and path.is_file() and path.suffix in {'.js', '.mjs'}:
                sources[route.as_posix()] = path.read_text(encoding='utf-8')
    return sources
