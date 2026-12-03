"""Responsive WebP files for the homepage's small portrait Shorts covers."""
import argparse
from pathlib import Path
import re
import subprocess

DIST = Path(__file__).resolve().parent / 'dist'
COVERS = '/assets/shorts/home'
SHELF_WIDTHS = (81, 117, 162, 243, 342)
FEATURED_WIDTHS = (117, 162, 225, 342, 468)
LEGACY_FEATURED_WIDTHS = (117, 162, 324, 477)


def image_url(video_id, width, version=2):
    return f'{COVERS}/{video_id}-{width}w-v{version}.webp'


def featured_cover(video_id, *, legacy=False):
    widths = LEGACY_FEATURED_WIDTHS if legacy else FEATURED_WIDTHS
    version = 1 if legacy else 2
    sources = [{'url': image_url(video_id, width, version), 'width': width} for width in widths]
    if legacy and any(not (DIST / source['url'].lstrip('/')).is_file() for source in sources):
        return featured_cover(video_id)
    for source in sources:
        if not (DIST / source['url'].lstrip('/')).is_file():
            raise FileNotFoundError(f"Missing {source['url']}. Run python3 home_covers.py {video_id}.")
    return sources


def encode(video_id, widths):
    if not re.fullmatch(r'[A-Za-z0-9_-]{11}', video_id):
        raise ValueError(f'Invalid YouTube video ID: {video_id}')
    source = DIST / 'assets/shorts' / f'{video_id}.jpg'
    for width in widths:
        target = DIST / image_url(video_id, width).lstrip('/')
        target.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['cwebp', '-quiet', '-preset', 'picture', '-q', '72', '-m', '6',
                        '-sharp_yuv', '-af', '-resize',
                        str(width), str(width * 16 // 9), str(source), '-o', str(target)],
                       check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('video_ids', nargs='+')
    parser.add_argument('--shelf', action='store_true', help='Create library shelf sizes instead of featured sizes.')
    args = parser.parse_args()
    for video_id in args.video_ids:
        encode(video_id, SHELF_WIDTHS if args.shelf else FEATURED_WIDTHS)
