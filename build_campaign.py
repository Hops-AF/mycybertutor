"""Pre-render campaign homepages; the hosted clock selects one per request."""
from datetime import datetime
from html import escape
from pathlib import Path
import json
import re
from lesson_videos import SIGN_SHORTS
from build_shorts import COVER_ALT
from home_covers import featured_cover

ROOT = Path(__file__).resolve().parent
FIELDS = {'eyebrow', 'intro', 'lessonButton', 'topicLabel', 'headlineLead', 'headlineAccent', 'caption', 'watchLabel', 'featureTitle', 'featureDescription', 'featureButton'}


def short_feature(short, eyebrow, lesson_button):
    return {
        'day': None,
        'featureId': short['key'],
        'releaseAt': short.get('releaseAt') or short['publishedAt'],
        'videoUrl': f'https://www.youtube.com/shorts/{short["video"]}',
        'lessonUrl': short['lessonUrl'],
        'thumbnailUrl': short.get('thumbnailUrl', f'/assets/shorts/{short["video"]}.jpg'),
        'fields': {
            'eyebrow': eyebrow,
            'featureTitle': short['title'],
            'featureDescription': short['description'],
            'featureButton': lesson_button,
            'watchLabel': 'Watch on YouTube',
        },
    }


def featured_shorts():
    catalog = json.loads((ROOT / 'dist/shorts/catalog.json').read_text())
    by_key = {short['key']: short for short in catalog}
    for number, key in enumerate(SIGN_SHORTS, start=1):
        yield short_feature(by_key[key], f'Featured Short · Part {number}', 'Try the free lesson')
    for short in catalog:
        if short.get('featured'):
            yield short_feature(short, 'Featured Short', short['lessonButton'])


def load_calendar():
    config = json.loads((ROOT / 'campaign.json').read_text())
    entries = config['entries']
    assert [e['day'] for e in entries] == list(range(22, 32)), 'Missing campaign day'
    features = [*featured_shorts(), *config.pop('standaloneFeatures', [])]
    config['featuredShorts'] = sorted(features, key=lambda item: datetime.fromisoformat(item['releaseAt']))
    schedule = [*entries, config['afterCampaign'], *config['featuredShorts']]
    dates = [datetime.fromisoformat(e['releaseAt']) for e in schedule]
    assert dates == sorted(dates) and len(set(dates)) == len(dates)
    for entry in schedule:
        assert re.fullmatch(r'https://www\.youtube\.com/shorts/[A-Za-z0-9_-]{11}', entry['videoUrl'])
        url = entry['lessonUrl']
        assert url in ['/#paths','/shorts/'] or re.fullmatch(r'/lessons/[a-z0-9-]+/(?:#[a-z0-9-]+)?', url)
        if url != '/#paths':
            path, _, fragment = url.partition('#')
            page = ROOT / 'dist' / path.strip('/') / 'index.html'
            assert page.is_file(), url
            if fragment:
                assert re.search(rf'\bid="{re.escape(fragment)}"', page.read_text()), url
        if 'thumbnailUrl' in entry:
            entry['thumbnailAlt'] = COVER_ALT[entry['featureId']]
            assert (ROOT / 'dist' / entry['thumbnailUrl'].lstrip('/')).is_file()
            video_id = entry['videoUrl'].rsplit('/', 1)[-1]
            entry['thumbnailSources'] = featured_cover(video_id, legacy=True)
            entry['optimizedThumbnailSources'] = featured_cover(video_id)
        else:
            assert set(entry['fields']) == FIELDS
    return config


def render(home, entry):
    for key in ('eyebrow', 'featureTitle', 'featureDescription', 'featureButton', 'watchLabel'):
        value = entry['fields'][key]
        pattern = rf'(<([a-z0-9]+)\b[^>]*\bdata-campaign-field="{key}"[^>]*>).*?(</\2>)'
        home, count = re.subn(pattern, lambda m: m[1] + escape(value) + m[3], home, flags=re.S)
        assert count, f'Missing campaign field: {key}'
    for key, url in [('lesson', entry['lessonUrl']), ('video', entry['videoUrl'])]:
        pattern = rf'<a\b[^>]*\bdata-campaign-link="{key}"[^>]*>'
        home, count = re.subn(pattern, lambda m: re.sub(r'href="[^"]*"', lambda _: 'href="' + escape(url, quote=True) + '"', m[0]), home)
        assert count, f'Missing campaign link: {key}'
    day = str(entry['day']) if entry['day'] is not None else 'evergreen'
    home = re.sub(r'data-campaign-day="[^"]*"', f'data-campaign-day="{day}"', home)
    hidden = ' hidden' if day == 'evergreen' and 'featureId' not in entry else ''
    home = re.sub(r'(<section id="homepage-short"[^>]*?)(?: hidden)?>', rf'\g<1>{hidden}>', home)
    def render_thumbnail(match):
        markup = re.sub(r' (src|srcset)="[^"]*"', '', match[0])
        alt = escape(entry.get('thumbnailAlt', ''), quote=True)
        markup = re.sub(r' alt="[^"]*"', lambda _: f' alt="{alt}"', markup)
        sources = entry.get('optimizedThumbnailSources', [])
        if not sources:
            return markup
        srcset = escape(', '.join(f'{source["url"]} {source["width"]}w' for source in sources), quote=True)
        src = escape(sources[1]['url'], quote=True)
        return markup[:-1] + f' src="{src}" srcset="{srcset}">'

    home = re.sub(r'<img data-campaign-thumbnail\b[^>]*>', render_thumbnail, home)
    return home


def build():
    config = load_calendar()
    home_path = ROOT / 'dist/index.html'
    home = home_path.read_text()
    target = ROOT / 'dist/_campaign'
    target.mkdir(exist_ok=True)
    pages = {}
    for entry in [*config['entries'], config['afterCampaign'], *config['featuredShorts']]:
        key = entry.get('featureId', str(entry['day']) if entry['day'] is not None else 'evergreen')
        name = f'day-{key}' if entry['day'] is not None else key
        pages[key] = render(home, entry)
        (target / (name + '.html')).write_text(pages[key])
    # A readable fallback for static previews; production chooses by server time.
    home_path.write_text(pages['evergreen'])
    generated = '// Generated from campaign.json by build_campaign.py.\nexport default ' + json.dumps(config, ensure_ascii=False, indent=2) + ';\n'
    (ROOT / 'campaign-data.mjs').write_text(generated)
    (ROOT / 'campaign-pages.mjs').write_text('// Generated homepage responses, served by the Worker clock.\nexport default ' + json.dumps(pages, ensure_ascii=False) + ';\n')
    print(f'Built {len(pages)} homepage variants.')


if __name__ == '__main__':
    build()
