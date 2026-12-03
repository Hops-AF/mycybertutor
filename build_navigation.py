"""Render the lesson catalog, foundation paths, glossary, and standalone inbox."""
import json
import re
from html import escape

PATHS = ('essentials', 'networks', 'cloud')
INBOX = '/practice/suspicious-inbox/'
LESSON_SEARCH_ALIASES = {
    'essentials-2': ('two-factor authentication', 'two-step verification', '2-step verification', 'mfa', 'password manager'),
    'essentials-3': ('phishing', 'suspicious email', 'suspicious text', 'scam email', 'fake email', 'scam text',
                     'phishing email', 'phishing text', 'smishing', 'clicked a link', 'clicked a suspicious link',
                     'clicked a phishing link', 'fake login page', 'entered a password on a fake site'),
    'essentials-8': ('account recovery', 'locked out', 'locked out of my account', 'lost access to my account',
                     'can’t sign in', 'can’t log in', 'forgot password', 'password reset', 'reset my password',
                     'lost phone', 'backup codes'),
    'essentials-10': ('scam call', 'caller ID spoofing'),
    'essentials-18': ('virus pop-up', 'tech support scam'),
    'essentials-20': ('wrong number', 'wrong number text', 'unexpected text from a stranger', 'crypto scam'),
    'essentials-29': ('business email recovery', 'locked out of business email', 'hacked business email'),
}
SUGGESTED_LESSONS = ('essentials-3', 'essentials-2', 'essentials-8')


def document(shell, route, title, intro, contents, inbox=False):
    before, remainder = shell.split('  <main', 1)
    _, after = remainder.split('  </main>', 1)
    name = escape(title + ' | MyCyberTutor', quote=True)
    about = escape(intro, quote=True)
    url = 'https://mycybertutor.com' + route
    before = re.sub(r'<title>.*?</title>', f'<title>{name}</title>', before)
    for key, value in [('name="description"', about), ('property="og:description"', about),
                       ('property="og:title"', name), ('property="og:url"', url)]:
        before = re.sub(rf'(<meta {key} content=")[^"]*(">)', lambda m: m[1] + value + m[2], before)
    before = re.sub(r'(<link rel="canonical" href=")[^"]*(">)', lambda m: m[1] + url + m[2], before)
    before = re.sub(r' data-lesson="[^"]+"', '', before)
    before = re.sub(r'<!-- FIELD_GUIDE_START -->.*?<!-- FIELD_GUIDE_END -->', '', before, flags=re.S)
    before = re.sub(r'<html(?: data-field-surface="[^"]+")?', '<html data-field-surface="lesson"', before)
    styles = ['field-theme', 'field-lesson']
    if inbox:
        styles.append('field-home')
    extras = ''.join(f'<link rel="stylesheet" href="/assets/{style}.css?v=field1">\n' for style in styles)
    scripts = ('field-home.js?v=inbox2', 'inbox-verdict.js?v=1') if inbox else ('catalog-navigation.js?v=1',)
    script_tags = ''.join(f'<script defer src="/assets/{script}"></script>\n' for script in scripts)
    before = before.replace('</head>', f'{extras}<link rel="stylesheet" href="/assets/catalog-navigation.css?v=1">\n{script_tags}</head>')
    parent = '<a href="/lessons/">Lessons</a>' if route.startswith('/paths/') else '<a href="/">Field index</a>'
    main = f'''  <main id="main" class="lesson-page field-directory">
    <header class="field-lesson-masthead"><div class="container field-lesson-head"><div class="field-lesson-title">
    <nav class="breadcrumb" aria-label="Breadcrumb">{parent}</nav><h1>{escape(title)}</h1></div></div></header>
    <div class="container directory-content"><p class="lesson-page-intro">{about}</p>{contents}</div>
  </main>'''
    return before + main + after


def search_control(label, placeholder=''):
    hint = f' placeholder="{escape(placeholder, quote=True)}"' if placeholder else ''
    return (f'<div data-directory-tools hidden><label class="search-box"><span>{escape(label)}</span>'
            f'<input type="search" data-directory-search autocomplete="off" maxlength="150"{hint}></label>'
            '<div class="directory-search-status"><p class="dialog-note" role="status" data-directory-count></p>'
            '<button class="inline-link" type="button" data-directory-clear hidden>Clear search</button></div></div>')


def lesson_list(lessons, short_titles=None):
    rows = []
    for number, lesson in enumerate(lessons, 1):
        metadata = summary = ''
        if short_titles is not None:
            aliases = '|'.join((*LESSON_SEARCH_ALIASES.get(lesson['id'], ()), *short_titles.get(lesson['id'], ())))
            if aliases:
                metadata = f' data-directory-aliases="{escape(aliases, quote=True)}"'
            summary = '<span class="directory-summary"></span>'
        rows.append(f'<a class="lesson-row" data-directory-item href="{lesson["url"]}"{metadata}>'
                    f'<span class="lesson-number" aria-hidden="true">{number:02}</span><span>'
                    f'<strong>{escape(lesson["title"])}</strong><small>{lesson["minutes"]} min'
                    f'<span data-done="{escape(lesson["id"])}" hidden> · Completed</span></small>{summary}</span></a>')
    return '<div class="lesson-list">' + ''.join(rows) + '</div>'


def beginner_route_start():
    return ('<section aria-labelledby="beginner-path-heading"><h2 id="beginner-path-heading">The beginner route</h2>'
            '<p>Start with three short lessons on phishing, sign-ins, and account recovery.</p>'
            '<a class="button primary" data-beginner-route-start data-start-label="Start the beginner route" '
            'href="/lessons/recognize-and-avoid-phishing/?route=beginner"><span>Start the beginner route</span> '
            '<span aria-hidden="true">→</span></a></section><h2>All essentials lessons</h2>')


def apply(root):
    dist = root / 'dist'
    data = json.loads((dist/'assets/content.js').read_text().split('window.MYCT_DATA = ', 1)[1].strip().removesuffix(';'))
    shell = (dist/'lessons/confidentiality-integrity-availability/index.html').read_text()

    def write(route, title, intro, contents, inbox=False):
        destination = dist / route.strip('/') / 'index.html'
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(document(shell, route, title, intro, contents, inbox))

    lessons_by_id = {lesson['id']: lesson for lesson in data['lessons']}
    suggestions = ''.join(f'<li><a class="inline-link" href="{lesson["url"]}">{escape(lesson["title"])}</a></li>'
                          for lesson in (lessons_by_id[lesson_id] for lesson_id in SUGGESTED_LESSONS))
    short_titles = {}
    for short in json.loads((dist / 'shorts/catalog.json').read_text()):
        short_titles.setdefault(short['lessonId'], []).append(short['title'])
    jumps = ''.join(f'<li><a href="#topic-{escape(path["id"])}">{escape(path["name"])}</a></li>'
                    for path in data['paths'])
    catalog = [
        '<p class="directory-related"><a class="inline-link" href="/#resources">More learning resources</a></p>',
        search_control('Search lessons', 'Try “phishing” or “locked out”'),
        '<details class="directory-topics" data-directory-topics><summary>Browse by topic</summary>'
        '<nav aria-label="Lesson topics"><ul>' + jumps + '</ul></nav></details>',
        '<div class="lesson-list" data-directory-results hidden></div>',
        '<div class="directory-suggestions" data-directory-suggestions hidden>'
        '<h2>Start with one of these lessons</h2><ul>' + suggestions + '</ul></div>',
    ]
    for path in data['paths']:
        lessons = [lesson for lesson in data['lessons'] if lesson['path'] == path['id']]
        catalog.append(f'<section data-directory-group><h2 id="topic-{escape(path["id"])}" tabindex="-1">{escape(path["name"])}</h2>'
                       f'{lesson_list(lessons, short_titles)}</section>')
        if path['id'] in PATHS:
            listing = lesson_list(lessons)
            if path['id'] == 'essentials':
                listing = beginner_route_start() + listing
            write(f'/paths/{path["id"]}/', path['name'], path['description'], listing)
    write('/lessons/', 'Lesson catalog', 'Find a lesson by topic or explore a learning path.', ''.join(catalog))

    cards = []
    for card in sorted(data['flashcards'], key=lambda item: item['term'].casefold()):
        lesson = lessons_by_id[card['lesson']]
        cards.append(f'<article class="glossary-item" data-directory-item><h2>{escape(card["term"])}</h2>'
                     f'<p>{escape(card["definition"])}</p><a class="inline-link" href="{lesson["url"]}">'
                     f'{escape(lesson["title"])}</a></article>')
    write('/glossary/', 'Cybersecurity glossary', 'Look up a term or definition, then open its lesson to see it in context.',
          search_control('Search terms and definitions') + '<div class="glossary-list">' + ''.join(cards) + '</div>')

    home = (dist/'index.html').read_text()
    # Reuse the homepage exercise so both entry points always present the same clues.
    lab = re.search(r'<section class="field-lab app-frame".*?data-lab-status.*?</section>', home, re.S)[0]
    lab = lab.replace('data-field-lab ', 'data-field-lab data-inbox-page ')
    # The home card advances inline; the dedicated exercise also works without JS.
    lab = lab.replace('Optional beginner practice', 'Beginner practice')
    lab = re.sub(r'<p class="lab-intro">.*?</p>', '', lab)
    lab = re.sub(r'<noscript>.*?</noscript>', '', lab, flags=re.S)
    lab = re.sub(
        r'<button class="button primary" type="button" data-lab-next="evidence">.*?</button>',
        '<a class="button primary" href="#lab-evidence">Inspect evidence</a>', lab,
    )
    lab = lab.replace('href="/practice/suspicious-inbox/#lab-evidence"', 'href="#lab-evidence"')
    lab = re.sub(
        r'<button class="button primary" type="button" data-lab-next="verify">.*?</button>',
        '<a class="button primary" href="#lab-verify">Choose your verdict</a>', lab,
    )
    lab = re.sub(
        r'(<h3 id="verify-title"[^>]*>).*?(</h3>)',
        r'\1Make your call, then check the portal.\2', lab,
    )
    lab = lab.replace('<span>03</span> Verify', '<span>03</span> Decide &amp; verify')
    lab = lab.replace('<span class="panel-note">Link preview only</span>', '')
    decision = ('<p id="inbox-verdict-help" class="evidence-note">Choose an answer to reveal what the fictional store’s saved portal says. No real website is opened.</p>'
                '<fieldset data-inbox-decision aria-describedby="inbox-verdict-help"><legend>Did Harbor Books send this email?</legend>'
                '<label><input type="radio" name="inbox-verdict" value="real" autocomplete="off"> Yes, it’s from the store</label> '
                '<label><input type="radio" name="inbox-verdict" value="phishing" autocomplete="off"> No, it’s phishing</label>'
                '</fieldset><p data-inbox-feedback role="status" aria-live="polite"></p>'
                '<noscript><p class="inbox-static-wrong">This was phishing. Harbor Books sent no password request. Check the portal below, then try again.</p>'
                '<p class="inbox-static-correct">Correct. This was phishing. The saved portal confirms the store sent no password request.</p></noscript>')
    lab, outcomes = re.subn(
        r'(<div class="route-map".*?<p class="evidence-note">.*?</p>)',
        decision + r'<details class="answer-reveal" data-lab-result hidden><summary>Saved portal result</summary>\1</details>',
        lab, flags=re.S,
    )
    assert outcomes == 1, 'Expected one inbox verification result'
    # Without scripts, show all steps and let the radio choice unlock the native disclosure.
    lab = lab.replace('aria-labelledby="evidence-title" hidden', 'aria-labelledby="evidence-title"')
    lab = lab.replace('aria-labelledby="verify-title" hidden', 'aria-labelledby="verify-title"')
    no_js = '<noscript><link rel="stylesheet" href="/assets/inbox-noscript.css"></noscript>'
    write(INBOX, 'The suspicious inbox', 'A beginner practice exercise: inspect a fictional message, choose real or phishing, then reveal the saved portal’s answer.', no_js + lab, inbox=True)
