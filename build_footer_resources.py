"""Publish the Field Guide's policy, source and learning reference pages."""
from html import escape
import json
from pathlib import Path
import re

RESOURCES = {
    'sources': 'Content & sources',
    'privacy': 'Privacy & local data',
    'analytics': 'Analytics & opt-out',
    'learning-guidelines': 'Learning guidelines',
}


def resource_link(slug):
    return f'<a class="footer-resource-link" href="/{slug}/">{escape(RESOURCES[slug])}</a>'


def footer_links(footer):
    for action, slug in [('sources', 'sources'), ('privacy', 'privacy'), ('terms', 'learning-guidelines')]:
        footer = re.sub(fr'<button data-action="{action}">[^<]*</button>', resource_link(slug), footer)
    footer = re.sub(r'<button data-analytics-settings>[^<]*</button>', resource_link('analytics'), footer)
    missing = [resource_link(slug) for slug in RESOURCES if f'href="/{slug}/"' not in footer]
    if missing:
        # Compact game and challenge footers retain their own local-storage instructions.
        footer = footer.replace('<summary>Privacy &amp; local data</summary>',
                                '<summary>Game progress on this device</summary>')
        links = ' · '.join(missing)
        footer = footer.replace('</footer>', f'<p class="footer-resources">{links}</p></footer>')
    return footer


def section(title, body):
    return f'<section><h2>{escape(title)}</h2>{body}</section>'


def source_catalog(sources):
    by_url = {}
    for ref in sorted(sources.values(), key=lambda entry: entry['title'].casefold()):
        by_url.setdefault(ref['url'], ref['title'])
    number_matching = sources['mfa-guidance']['url']
    by_url[number_matching] = 'CISA: Number matching to reduce MFA fatigue'
    entries = []
    for url, title in sorted(by_url.items(), key=lambda entry: entry[1].casefold()):
        note = ''
        if url == number_matching:
            note = ('<p>Number matching helps reduce push-fatigue attacks. For phishing-resistant sign-in, '
                    'use FIDO2 security keys or passkeys, which bind sign-in to the legitimate site.</p>')
        entries.append(f'<li><a href="{escape(url, quote=True)}">{escape(title)}</a>{note}</li>')
    return ('<p>Last reviewed <time datetime="2026-11-24">November 24, 2026</time>.</p>'
            + section('Course references', '<ul class="resource-sources">' + ''.join(entries) + '</ul>'))


def pages(sources):
    date_note = '<p>Last updated <time datetime="2026-11-24">November 24, 2026</time>.</p>'
    privacy = ('<p>Last updated <time datetime="2026-12-03">December 3, 2026</time>.</p>'
               + section('What this browser remembers', '''
<p>Your learning record includes the lessons you finish, where to resume, flashcards you know, recent quiz results and topics to revisit. It can also include challenge milestones, career exercises, portfolio drafts and self-review checklists. The three short challenges remember the step you reached and the clues you inspected. The standalone Suspicious Inbox remembers your reading step and earned completion. Your progress backup includes these records. Individual challenge answers stay in memory. In the three beginner lessons, this browser also remembers your section, the inbox clues you uncovered and the sign-in settings you tried. You can study without creating an account.</p>
<p>When you submit a quiz or lesson check-in, MyCyberTutor uses the question and selected option to return feedback. Your site progress and quiz scores are saved in this browser. Your answer is excluded from the analytics reports.</p>
<p>Some games keep their own checkpoints or settings. For example, SOC Shift keeps your case notes, searches, selected evidence and timeline on this device. Leaky Bucket saves your policy drafts and applied rules. Persistence Hunt saves the simulated server state and recent terminal history. Use fictional details in practice activities.</p>''') + section('Move or clear your progress', '''
<p>Open <a href="/#progress">My progress</a> to export a backup, merge one from another browser, or reset your learning record. The backup includes SOC Shift’s milestone; download the case report inside the game to keep its detailed notes. Unfinished Leaky Bucket and Persistence Hunt tickets stay in this browser and are separate from progress backups. Restarting a ticket inside either lab clears its saved run.</p>
<p>Progress stays in the browser and site where you earned it. Clearing that site’s browser data removes local records and preferences. If browser storage is unavailable, progress can last only for the current session. Exported files remain wherever you saved them.</p>''') + section('Your analytics choice', '''
<p><strong>The public edition ships with usage analytics turned off.</strong> Lessons and progress work with the switch off. If the site operator configures Google Analytics 4, the footer switch shows whether collection is active in this browser. <a href="/analytics/">See how the switch works</a>.</p>''') + section('How long data is kept', '''
<ul>
<li><strong>On this device.</strong> Progress stays in this browser until you reset it or clear site data. If analytics is configured, an opt-out stays saved until you change it or clear site data. An opt-in expires after 180 days.</li>
<li><strong>Optional analytics.</strong> A configured installation uses a 180-day analytics cookie that may renew on later visits. Its operator sets retention in their own Google Analytics account.</li>
</ul>''') + section('Hosting and sharing', '''
<p>The operator chooses where to host this installation. The host may keep request logs independently of the analytics switch.</p>
<p>If you share a progress card, the app you choose receives the caption, link or image you select. Review the card before sharing, especially if you added a name or score.</p>'''))
    analytics = '<p>Last updated <time datetime="2026-12-03">December 3, 2026</time>.</p><div data-analytics-panel></div>' + section('How the switch works', '''
<p><strong>The public edition ships with usage analytics turned off.</strong> The switch is available only on a host where the site operator has configured Google Analytics 4 (GA4).</p>
<p>On a configured host, with no saved choice, the switch starts On for a visit identified as coming from the United States. It starts Off elsewhere or when the country is unknown. Select Off to opt out in this browser. If collection was active, the page reloads and the site clears its analytics cookies. An opt-in lasts up to 180 days. An opt-out stays saved until you change it or clear site data.</p>''') + '''<section aria-labelledby="without-javascript">
<h2 id="without-javascript">Opt out without JavaScript</h2>
<p>GA4 remains off while JavaScript is disabled. To keep analytics off when JavaScript is enabled, turn on Global Privacy Control or Do Not Track in your browser if available. The application honors either signal.</p>
</section>''' + section('What is measured', '''
<p>When configured and active, GA4 uses analytics cookies to count visits and learning events such as starting a lesson or finishing a challenge. It can receive browser and device information and the referring site. Answers, quiz scores, case notes, portfolio text, form values and progress backups stay out of these reports. Advertising personalization and Google signals are disabled. <a href="https://policies.google.com/technologies/partner-sites">How Google uses data from partner sites</a>.</p>''') + section('Your learning record', '''
<p><a href="/privacy/">Privacy &amp; local data</a> explains what your browser saves and how to export or reset your progress.</p>''')
    guidelines = date_note + section('Practice with fictional information', '''
<p>Use the sample messages, accounts and evidence supplied in each activity. Keep real passwords, recovery codes, customer information and workplace case notes out of the exercises.</p>''') + section('Get permission before acting', '''
<p>Practice on the simulations here. Before testing a real system or making changes at work, confirm your authorization and follow the owner’s policies and response plan.</p>''') + section('Check the source', '''
<p>The activities are designed for independent, introductory study. Your progress records what you practiced. For a real decision, follow the original references in the lesson recap and the guidance for your particular service or organization. <a href="/sources/">Browse the sources</a>.</p>''')
    return {
        'privacy': ('See what this device saves, how to move your progress and how to manage optional analytics.', privacy),
        'analytics': ('Choose whether this browser shares usage analytics with MyCyberTutor.', analytics),
        'sources': ('Each lesson’s recap links to the references behind it. This index collects the original guidance used throughout the Field Guide.',
                    source_catalog(sources)),
        'learning-guidelines': ('Use these lessons, games and simulations to practice cybersecurity decisions safely.', guidelines),
    }


def resource_page(slug, description, body):
    title = escape(RESOURCES[slug])
    description = escape(description, quote=True)
    footer = ' · '.join(resource_link(key) for key in RESOURCES)
    return f'''<!doctype html>
<html lang="en" data-field-surface="catalog"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | MyCyberTutor</title><meta name="description" content="{description}">
<meta property="og:title" content="{title} | MyCyberTutor"><meta property="og:description" content="{description}">
<meta property="og:image" content="https://mycybertutor.com/assets/social-card.png">
<link rel="canonical" href="https://mycybertutor.com/{slug}/"><meta property="og:url" content="https://mycybertutor.com/{slug}/"><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/styles.css"><link rel="stylesheet" href="/assets/activity-index.css"><link rel="stylesheet" href="/assets/field-theme.css"><link rel="stylesheet" href="/assets/field-catalog.css"><link rel="stylesheet" href="/assets/footer-resources.css">
<script src="/assets/content.js" defer></script><script src="/assets/analytics-config.js" defer></script><script src="/assets/analytics.js?v=resource-links1" defer></script></head>
<body class="field-activity"><a class="skip-link" href="#main">Skip to content</a>
<header class="activity-header"><div class="container activity-header-inner"><a class="brand" href="/" aria-label="MyCyberTutor home"><img src="/assets/ct-mark.svg" width="37" height="29" alt="MyCyberTutor’s interlocking C and T monogram"><span>mycyber<span class="brand-light">tutor</span><span class="brand-dot">.</span></span></a>
<nav aria-label="Main navigation"><a href="/lessons/">Lessons</a><a href="/games/">Games</a></nav></div></header>
<main id="main"><div class="activity-masthead"><div class="container activity-intro"><div><h1>{title}</h1><p>{description}</p></div></div></div>
<article class="container activity-main resource-prose">{body}</article></main>
<footer class="site-footer activity-footer"><p>© 2026 MyCyberTutor · <a href="https://hiser.digital/">Made by Nicholas Hiser</a></p><p class="footer-resources">{footer}</p></footer>
</body></html>
'''


def apply(root):
    dist = Path(root) / 'dist'
    content = (dist / 'assets/content.js').read_text().split('window.MYCT_DATA = ', 1)[1]
    sources = json.loads(content.rstrip().removesuffix(';'))['sources']
    for slug, (description, body) in pages(sources).items():
        folder = dist / slug
        folder.mkdir(exist_ok=True)
        (folder / 'index.html').write_text(resource_page(slug, description, body))
    for path in dist.rglob('*.html'):
        if path.relative_to(dist).parts[0] in {'client', 'server', '_campaign'}:
            continue
        html = path.read_text()
        updated = re.sub(r'<footer\b[^>]*>.*?</footer>', lambda match: footer_links(match[0]), html, flags=re.S)
        # Existing pages use several analytics bundle aliases. Refresh all of them.
        updated = re.sub(r'(src="(?:/)?assets/analytics\.js)(?:\?v=[^"]*)?"', r'\1?v=resource-links1"', updated)
        if updated != html:
            path.write_text(updated)
