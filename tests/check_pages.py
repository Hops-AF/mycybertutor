"""Validate the static documents Google and non-JavaScript visitors receive."""
from pathlib import Path
from html.parser import HTMLParser
from datetime import datetime, timezone
from urllib.parse import urlsplit
from xml.etree import ElementTree
import json
import re

ROOT = Path(__file__).resolve().parents[1] / 'dist'
raw = (ROOT/'assets/content.js').read_text().split('window.MYCT_DATA = ',1)[1]
data = json.loads(raw.rstrip().removesuffix(';'))

class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.tags=[]
        self.text=[]
        self.feed(html)
    def handle_starttag(self, tag, attrs): self.tags.append((tag,dict(attrs)))
    def handle_data(self, text): self.text.append(text)
    def attrs(self, tag): return [a for t,a in self.tags if t==tag]

sitemap = ElementTree.parse(ROOT/'sitemap.xml')
urls = [node.text for node in sitemap.findall('.//{*}loc')]
expected = ['https://mycybertutor.com/'] + ['https://mycybertutor.com'+l['url'] for l in data['lessons']] + ['https://mycybertutor.com/careers/'+p['slug']+'/' for p in data['paths'] if p.get('career')] + ['https://mycybertutor.com/games/signal-run/','https://mycybertutor.com/games/data-rescue/','https://mycybertutor.com/games/soc-shift/','https://mycybertutor.com/games/packet-journey/','https://mycybertutor.com/games/firewall-lockout/','https://mycybertutor.com/games/leaky-bucket/','https://mycybertutor.com/games/persistence-hunt/','https://mycybertutor.com/games/permission-denied/','https://mycybertutor.com/challenges/fake-recruiter/','https://mycybertutor.com/challenges/code-chat/','https://mycybertutor.com/challenges/','https://mycybertutor.com/games/','https://mycybertutor.com/shorts/']
expected.extend('https://mycybertutor.com'+url for url in ['/challenges/fake-store/', '/lessons/', '/paths/essentials/', '/paths/networks/', '/paths/cloud/', '/glossary/', '/practice/suspicious-inbox/', '/privacy/', '/analytics/', '/sources/', '/learning-guidelines/'])
assert set(urls) == set(expected) and len(urls) == len(expected)
home = Page((ROOT/'index.html').read_text())
home_links = {a.get('href') for a in home.attrs('a')}
titles, descriptions = set(), set()
for lesson in data['lessons']:
    assert lesson['url'] in home_links
    html = (ROOT/lesson['url'].strip('/')/'index.html').read_text()
    page = Page(html)
    assert len(page.attrs('h1')) == 1
    assert [a['data-lesson-panel'] for _,a in page.tags if 'data-lesson-panel' in a] == ['learn','try','recap']
    assert any(a.get('id') == 'lesson-checkin' for _,a in page.tags)
    visible = ' '.join(text for text in page.text if text != 'Show answer')
    for text in [lesson['title'],lesson['intro'],lesson['example'],lesson['takeaway']]: assert text in visible
    for heading,body in lesson['points']: assert heading in visible and body in visible
    figures = [a for a in page.attrs('figure') if 'lesson-visual' in a.get('class','').split()]
    assert len(figures) == 1, lesson['id']
    assert figures[0]['aria-labelledby'] == 'visual-title-'+lesson['id']
    assert lesson['visualHtml'] in html
    if lesson.get('labHtml'):
        assert lesson['labHtml'] in html
        assert any(a.get('data-foundation-lab') == lesson['id'] or a.get('data-safety-lab') or a.get('data-visual-lab') or 'data-sign-practice' in a or a.get('data-solo-lab') for _,a in page.tags)
    if lesson.get('interactiveVisual'):
        assert any(urlsplit(a.get('src', '')).path == '/assets/visual-labs.js' for a in page.attrs('script'))
        assert lesson['visualTeaserHtml'] in html
        if lesson.get('visualAssetsHtml'):
            without_versions = lambda text: re.sub(r'\?v=[^"#&]+', '', text)
            assert without_versions(lesson['visualAssetsHtml']) in without_versions(html)
    if lesson.get('motionHtml'): assert lesson['motionHtml'] in html
    if lesson.get('videoHtml'): assert lesson['videoHtml'] in html
    if lesson.get('lessonClipHtml'): assert lesson['lessonClipHtml'] in html
    ids = [a['id'] for _,a in page.tags if 'id' in a]
    assert len(ids) == len(set(ids)), lesson['id']
    question_id = 'visual-question-' + lesson['id']
    assert any(a.get('id') == question_id for a in page.attrs('p')), lesson['id']
    assert re.search(
        rf'<p class="lv-reflect-question" id="{question_id}">[^<]+</p>'
        rf'<details class="answer-reveal"><summary aria-describedby="{question_id}">Show answer</summary>'
        r'<p>[^<]+</p></details>',
        lesson['visualHtml']
    ), lesson['id']
    metas = {a.get('name',a.get('property')):a.get('content') for a in page.attrs('meta')}
    canonical = [a['href'] for a in page.attrs('link') if a.get('rel')=='canonical']
    assert canonical == ['https://mycybertutor.com'+lesson['url']]
    assert metas['og:url'] == canonical[0]
    expected_title = ('Who Is Responsible for Cloud Security? Shared Responsibility Explained'
                      if lesson['id'] == 'cloud-1' else lesson['title']+' | MyCyberTutor')
    assert metas['og:title'] == expected_title
    assert 'noindex' not in metas.get('robots','')
    titles.add(metas['og:title']); descriptions.add(metas['description'])
    for tag,attrs in page.tags:
        link = attrs.get('src') if tag in ['img','script','source','track'] else attrs.get('href')
        if not link or not link.startswith('/') or link.startswith('//'): continue
        path = urlsplit(link).path
        target = ROOT/path.lstrip('/')
        assert target.is_file() or (target/'index.html').is_file(), link
assert len(titles)==len(descriptions)==len(data['lessons'])
for track in [p for p in data['paths'] if p.get('career')]:
    url='/careers/'+track['slug']+'/'
    page=Page((ROOT/url.strip('/')/'index.html').read_text())
    assert len(page.attrs('h1'))==1
    assert [a['href'] for a in page.attrs('link') if a.get('rel')=='canonical']==['https://mycybertutor.com'+url]
    links={a.get('href') for a in page.attrs('a')}
    for anchor in ['foundation','track-lessons','exercises','project']: assert '#'+anchor in links
    assert f"{sum(l['path']==track['id'] for l in data['lessons'])} career lessons" in ' '.join(page.text)
    for lesson in data['lessons']:
        if lesson['path']==track['id'] or lesson['id'] in data['foundation']:
            assert f"{lesson['url']}?career={track['id']}" in links
    assert len([a for a in page.attrs('button') if a.get('data-career-action')=='exercise'])==3
    assert len([a for a in page.attrs('button') if a.get('data-career-action')=='project'])==1
assert 'Sitemap: https://mycybertutor.com/sitemap.xml' in (ROOT/'robots.txt').read_text()
for slug in ['signal-run','data-rescue']:
    html=(ROOT/'games'/slug/'index.html').read_text()
    page=Page(html)
    assert '<a href="/lessons/">read the cyber lessons</a>' in html
    if slug == 'data-rescue':
        assert '<a href="/lessons/backups-and-restore-tests/">text-based backup lesson</a>' in html
    assert len(page.attrs('h1'))==1
    assert [a['href'] for a in page.attrs('link') if a.get('rel')=='canonical']==[f'https://mycybertutor.com/games/{slug}/']
    ids=[a['id'] for _,a in page.tags if 'id' in a]
    assert len(ids)==len(set(ids))
    links={a.get('href') for a in page.attrs('a')}
    assert {'/games/signal-run/','/games/data-rescue/'}<=links
    for tag,attrs in page.tags:
        link=attrs.get('src') if tag in ['img','script','source','track'] else attrs.get('href')
        if not link or not link.startswith('/') or link.startswith('//'): continue
        target=ROOT/urlsplit(link).path.lstrip('/')
        assert target.is_file() or (target/'index.html').is_file(),link
lockout_url = '/games/firewall-lockout/'
lockout = Page((ROOT/'games/firewall-lockout/index.html').read_text())
assert {'/assets/firewall-core.js', '/assets/firewall-lockout.js'} <= {
    urlsplit(a.get('src', '')).path for a in lockout.attrs('script')
}
for entry in ['games/index.html', 'lessons/understanding-firewall-rules/index.html']:
    assert lockout_url in {a.get('href') for a in Page((ROOT/entry).read_text()).attrs('a')}, entry
for slug, scripts, lesson in [('leaky-bucket', {'/assets/bucket-core.js', '/assets/leaky-bucket.js'}, 'private-cloud-storage'),
                              ('persistence-hunt', {'/assets/persistence-core.js', '/assets/persistence-hunt.js'}, 'incident-response-basics'),
                              ('permission-denied', {'/assets/permission-core.js', '/assets/permission-denied.js'}, 'users-groups-and-permissions')]:
    lab = Page((ROOT/'games'/slug/'index.html').read_text())
    assert scripts <= {urlsplit(a.get('src', '')).path for a in lab.attrs('script')}, slug
    for entry in ['games/index.html', f'lessons/{lesson}/index.html']:
        assert f'/games/{slug}/' in {a.get('href') for a in Page((ROOT/entry).read_text()).attrs('a')}, (slug, entry)
for url in urls:
    page=Page((ROOT/urlsplit(url).path.lstrip('/')/'index.html').read_text())
    assert len(page.attrs('h1')) == 1, url
    assert [a['href'] for a in page.attrs('link') if a.get('rel')=='canonical'] == [url], url
    for a in page.attrs('a'):
        link=a.get('href','')
        if not link.startswith('/') or link.startswith('//'): continue
        target=ROOT/urlsplit(link).path.lstrip('/')
        assert target.is_file() or (target/'index.html').is_file(), (url, link)
print(f'PASS: {len(data["lessons"])} readable lessons, unique metadata, canonicals, internal links, assets and all {len(urls)} sitemap URLs.')

def social_tags(html):
    return {a.get('property', a.get('name')): a.get('content') for a in Page(html).attrs('meta')}

for slug in ['privacy', 'analytics', 'learning-guidelines', 'sources']:
    html = (ROOT / slug / 'index.html').read_text()
    tags = social_tags(html)
    assert tags['og:title'] == Page(re.search(r'<title>(.*?)</title>', html)[1]).text[0], slug
    assert tags['og:description'] == tags['description'], slug
    assert tags['og:image'] == 'https://mycybertutor.com/assets/social-card.png', slug
tags = social_tags((ROOT / 'challenges/fake-store/index.html').read_text())
assert tags['og:description'] == tags['description']

inbox_html = (ROOT / 'practice/suspicious-inbox/index.html').read_text()
inbox = Page(inbox_html)
assert [a['value'] for a in inbox.attrs('input') if a.get('name') == 'inbox-verdict'] == ['real', 'phishing']
result, = [a for a in inbox.attrs('details') if 'data-lab-result' in a]
assert 'hidden' in result and 'open' not in result
assert 'data-lab-next="verify"' not in inbox_html
assert 'data-lab-next="evidence"' not in inbox_html
assert {a.get('href') for a in inbox.attrs('a')} >= {'#lab-evidence', '#lab-verify'}
assert 'aria-describedby="inbox-verdict-help"' in inbox_html
assert 'Link preview only' not in inbox_html

shorts=json.loads((ROOT/'shorts/catalog.json').read_text())
assert len(shorts)==len({s['video'] for s in shorts})==33
lesson_lookup={l['id']:l for l in data['lessons']}
shorts_html=(ROOT/'shorts/index.html').read_text()
assert '<iframe' not in shorts_html
assert social_tags(shorts_html)['og:title'] == re.search(r'<title>(.*?)</title>', shorts_html)[1]
published = [datetime.fromisoformat(short['publishedAt']) for short in shorts]
assert published == sorted(published, reverse=True)
shorts_page = Page(shorts_html)
cards = [a['id'] for a in shorts_page.attrs('article') if a.get('class') == 'short-card']
assert cards == [short['key'] for short in shorts]
watch_names = {link.get('aria-label') for link in shorts_page.attrs('a') if link.get('class') == 'short-image'}
assert watch_names == {f"YouTube Short: {short['title']} (opens a new tab)" for short in shorts}
assert '<a href="/lessons/">Lessons</a>' in shorts_html
published_on_page = {item['datetime'] for item in shorts_page.attrs('time')}
now = datetime.now(timezone.utc)
assert all(short['publishedAt'] in published_on_page
           for short, date in zip(shorts, published) if date <= now)
assert ('Scheduled for ' not in shorts_html) or any(
    datetime.fromisoformat(short['releaseAt']) > now for short in shorts if 'releaseAt' in short)
halloween = next(short for short in shorts if short['key'] == 'day31')
assert halloween['title'] == 'Spot a fake giveaway' and halloween['video'] == 'dmqmuj1Zmmw'
phishing_html = (ROOT / 'lessons/recognize-and-avoid-phishing/index.html').read_text()
assert halloween['description'] in phishing_html
assert 'day 31 recap' not in phishing_html.lower()
for short in shorts:
    link = urlsplit(short['lessonUrl'])
    assert link.path == lesson_lookup[short['lessonId']]['url']
    if link.fragment:
        lesson_page = Page((ROOT/link.path.strip('/')/'index.html').read_text())
        assert any(a.get('id') == link.fragment for _, a in lesson_page.tags), short['lessonUrl']
    if thumb := short.get('thumbnailUrl'):
        cover = (ROOT/thumb.lstrip('/')).read_bytes()
        assert cover[:4] == b'RIFF' and cover[8:12] == b'WEBP'
    else:
        assert (ROOT/'assets/shorts'/(short['video']+'.jpg')).read_bytes().startswith(bytes.fromhex('ffd8'))
    assert ('id="'+short['key']+'"') in shorts_html
account_map = shorts[0]
assert account_map['key'] == 'business-of-one' and account_map['video'] == 'GcOMeCUEi10'
account_card = re.search(r'<article class="short-card" id="business-of-one".*?</article>', shorts_html, re.S)[0]
assert 'href="/lessons/account-map/#account-map"' in account_card
assert 'Open the account map' in account_card
assert 'zsqOmjdmaik' not in shorts_html
series = {s['key']: s for s in shorts if s['key'].startswith('warning-signs-')}
for episode, video in enumerate(['r_OtrUGgRlE', 'UZKNGueFzLA', '7ViraZXjt60'], 1):
    slug = 'tech-warning-signs' + (f'-{episode}' if episode > 1 else '')
    short = series[f'warning-signs-{episode}']
    assert short['video'] == video and short['lessonUrl'] == f'/lessons/{slug}/'
    assert short['releaseAt'] == f'2026-11-{episode + 17}T08:00:00-06:00'
    pending = datetime.fromisoformat(short['releaseAt']) > datetime.now(timezone.utc)
    assert (f'<time datetime="{short["releaseAt"]}">' in shorts_html) == pending
    lesson = lesson_lookup[short['lessonId']]
    assert f'https://www.youtube.com/shorts/{video}' in lesson['videoHtml']
    assert (f'data-short-release="{short["releaseAt"]}"' in lesson['videoHtml']) == pending
    assert len(lesson['points']) == 3 and lesson['labHtml'].count('<summary>') == 2
    assert lesson['recapHtml'].count('/lessons/') == 3
wrong_number = lesson_lookup['essentials-20']
assert 'October 19 Cybersecurity Awareness Month Short' in wrong_number['example']
assert 'OCTOBER 19 · CYBERSECURITY AWARENESS MONTH' in wrong_number['videoHtml']
assert 'Day 19:' not in wrong_number['videoHtml']
assert all(not lesson['title'].casefold().startswith('free lesson:') for lesson in lesson_lookup.values())
print(f'PASS: {len(shorts)} Shorts in publication order with local thumbnails and valid companion lessons.')
