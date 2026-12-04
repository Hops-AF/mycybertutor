"""Generate readable, canonical lesson documents from the existing curriculum."""
from pathlib import Path
from html import escape
import re

from solo_business_content import ASSETS as SOLO_ASSETS, LESSONS as SOLO_LESSONS, SERIES as SOLO_SERIES

ORIGIN = 'https://mycybertutor.com'
# Stable public paths. Keep these when renaming lesson titles.
SLUGS = {
 'essentials-1':'confidentiality-integrity-availability',
 'essentials-2':'passwords-and-multifactor-authentication',
 'essentials-3':'recognize-and-avoid-phishing',
 'essentials-4':'software-security-updates',
 'essentials-5':'backups-and-restore-tests',
 'networks-1':'how-dns-works',
 'networks-2':'network-segmentation',
 'networks-3':'https-and-tls',
 'networks-4':'understanding-firewall-rules',
 'networks-5':'vpn-tunnels-and-limits',
 'cloud-1':'cloud-shared-responsibility',
 'cloud-2':'least-privilege-access',
 'cloud-3':'protecting-api-keys-and-secrets',
 'cloud-4':'private-cloud-storage',
 'cloud-5':'workload-identities',
 'soc-1':'reading-security-logs',
 'soc-2':'security-alert-triage',
 'soc-3':'incident-response-basics',
 'soc-4':'building-incident-timelines',
 'soc-5':'prioritizing-vulnerabilities',
}

# The three beginner lessons share a short practice prompt and a three-step recap.
BEGINNER_LESSON_UI = {
    'essentials-3': (
        'Inspect the message', 'Both sample messages are optional practice.',
        [('Pause', 'Give yourself time to check the sender, destination, and request.'),
         ('Verify', 'Open a known app, use a saved bookmark, or call a trusted number.'),
         ('Report', 'Use your email provider’s report control or follow your workplace process.')]),
    'essentials-2': (
        'Test a sign-in', 'Experimenting with the sign-in settings is optional.',
        [('Use a unique password', 'Let a password manager generate and save a different password for each account.'),
         ('Add a second factor', 'Pair your password with a security key or a code from an authenticator app.'),
         ('Check the request', 'Open the official app yourself. Decline unexpected prompts and keep sign-in codes private.')]),
    'essentials-8': (
        'Choose a recovery plan', 'Imagine your phone is missing. Which recovery plan would you choose?',
        [('Get your codes', 'While signed in, open the service’s security settings and generate backup codes if it offers them.'),
         ('Keep a reachable copy', 'Store a protected copy somewhere you can reach without your phone or the locked account.'),
         ('Recover through the service', 'Enter a code only on the official sign-in screen. After you regain access, review your sign-in methods.')]),
}

# Worked examples and takeaways can duplicate the correct choice in a check-in.
# Keep the original copy, with the situation visible before its resolution.
CHECKIN_ANSWER_PASSAGES = {
    'soc-career-10': {
        'Build a supported conclusion': 'HTTPS and port 443 do not prove legitimacy, but repetition alone does not prove an attack either.',
        'example': 'Investigate the second pattern by reviewing its process history, destination context, and permitted business use.',
        'takeaway': 'Combine timing, destination, process, and context. No single traffic pattern tells the whole story.',
    },
    'cloud-4': {
        'example': 'Instead of making the export bucket public to fix a download error, the team checks the application’s permissions. Only the intended service receives the access it needs.',
    },
    'cloud-3': {
        'Treat exposure as a response task': 'Revoke or rotate an exposed credential, check for misuse, and address every place it was copied.',
        'example': 'Revoke it and investigate usage.',
    },
}

LESSON_PAGE_TITLES = {
    'cloud-1': 'Who Is Responsible for Cloud Security? Shared Responsibility Explained',
}

QUICK_ANSWERS = {
    'essentials-1': (
        ('Someone changes a student’s grade without permission. Which part of the CIA triad is affected?',
         'Integrity.', 'The grade was altered without authorization.'),
        ('A website goes offline and visitors can’t reach it. Which part of the triad is affected?',
         'Availability.', 'People who should be able to use the site can’t access it.'),
        ('Medical records leak to people who aren’t allowed to see them. Which part of the triad is affected?',
         'Confidentiality.', 'Private information was disclosed to unauthorized people.'),
        ('Which security goal does full-disk encryption help protect if a locked laptop is stolen?',
         'Confidentiality.', 'Encryption helps keep files unreadable without the decryption key.'),
        ('A download’s hash differs from the trusted hash for the same version. Which security goal should you check?',
         'Integrity.', 'The mismatch tells you the download differs from the expected file.'),
    ),
    'networks-1': (
        ('Which DNS record gives you an IPv6 address for a website?',
         'An AAAA record.', 'DNS uses AAAA records for IPv6 addresses and A records for IPv4 addresses.'),
        ('Which DNS server can look up a name on your device’s behalf?',
         'A recursive resolver.', 'It answers from its cache when it can and asks other DNS servers when it needs a fresh answer.'),
        ('Which server publishes the official DNS records for a domain?',
         'An authoritative DNS server.', 'It answers from the DNS records configured for that domain.'),
        ('A site moves to a new IP address, but some visitors still get the old one. Why might that happen?',
         'They may be getting a cached answer.', 'A resolver can reuse an earlier answer while its time to live (TTL) is still valid.'),
        ('Which DNS record tells a sender where to deliver email for a domain?',
         'An MX record.', 'A mail exchange (MX) record names a server that accepts incoming email for the domain.'),
    ),
    'networks-2': (
        ('An intruder gains access to one laptop and then reaches another internal system. What is that movement called?',
         'Lateral movement.', 'The intruder is using access to one system to reach another inside the network.'),
        ('Which control can enforce traffic limits between two network zones?',
         'A firewall or another traffic filter.', 'Rules at the boundary let approved connections through and block the rest.'),
        ('Where might a company put a public web server to separate it from the internal network?',
         'In a demilitarized zone (DMZ).', 'A DMZ gives the public server its own network segment with controlled access to internal systems.'),
        ('A router freely forwards traffic between two virtual local area networks (VLANs). What would restrict that traffic?',
         'Add filtering between the VLANs.', 'The VLANs separate local traffic, and filtering controls which connections can cross the router.'),
        ('What two kinds of connection should an approved segmentation test cover?',
         'Connections that should work and connections that should be blocked.', 'Testing both shows whether the boundary enforces the intended rules.'),
    ),
    'networks-3': (
        ('Someone records HTTPS traffic on public Wi-Fi. What helps keep the page data unreadable?',
         'Encryption.', 'The browser and server use session keys to protect the contents they exchange.'),
        ('Which part of TLS detects changes to data while it travels between the browser and server?',
         'Integrity protection.', 'The receiving side verifies the protected data before accepting it.'),
        ('A certificate only covers shop.example, but you open pay.example. What should your browser flag?',
         'A certificate hostname mismatch.', 'The browser checks that the certificate covers the name in the address bar.'),
        ('When do the browser and server establish the keys for an HTTPS connection?',
         'During the TLS handshake.', 'Both sides derive session keys from the information they exchange during setup.'),
        ('Which protection keeps an uploaded file encrypted after the server saves it?',
         'Encryption at rest.', 'TLS protects the upload in transit, and storage encryption protects the saved copy.'),
    ),
    'networks-4': (
        ('A monitoring server sends a request to a router. Which device is the source of that request?',
         'The monitoring server.', 'The source sends the request, and the destination receives it.'),
        ('A rule allows TCP on port 53. Does that rule also allow UDP on port 53?',
         'That rule matches TCP only.', 'The protocol and port both have to match.'),
        ('A connection matches no firewall rule. What happens under a default-deny policy?',
         'The firewall blocks it.', 'Traffic needs explicit permission to pass.'),
        ('How can a stateful firewall tell that a reply belongs to a connection it already allowed?',
         'It tracks the connection’s state.', 'The firewall checks the reply against its record of active connections.'),
        ('A temporary firewall rule is still enabled months after a project ends. What should you check first?',
         'Check whether any approved traffic still depends on the rule.', 'Knowing what still uses the rule helps you remove an unneeded exception safely.'),
    ),
}


def lesson_opener(lesson_id):
    if quick_answers := QUICK_ANSWERS.get(lesson_id):
        questions = '\n'.join(
            f'<li><details class="answer-reveal"><summary>{escape(question)}</summary>'
            f'<p><strong>{escape(answer)}</strong></p><p>{escape(why)}</p></details></li>'
            for question, answer, why in quick_answers
        )
        return f'''<section class="example-box field-specimen" aria-labelledby="quick-answers">
                <div><h3 id="quick-answers">Quick answers</h3>
                  <ol class="lesson-quick-answers">{questions}</ol>
                </div>
              </section>'''
    if lesson_id == 'cloud-1':
        return '''<section class="cloud-responsibility" aria-labelledby="cloud-responsibility-heading">
                <h3 id="cloud-responsibility-heading">Who handles what?</h3>
                <table class="lv-table" aria-labelledby="cloud-responsibility-heading">
                  <thead><tr><th scope="col">Service</th><th scope="col">Provider</th><th scope="col">Customer</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">IaaS<br><small>Infrastructure as a service</small></th><td>Datacenters, physical networks, and virtualization.</td><td>Virtual machine’s operating system, apps, network rules, data, and access.</td></tr>
                    <tr><th scope="row">PaaS<br><small>Platform as a service</small></th><td>Infrastructure, operating system, and managed runtime.</td><td>Your app code, service settings, data, and access.</td></tr>
                    <tr><th scope="row">SaaS<br><small>Software as a service</small></th><td>Infrastructure, platform, and hosted app.</td><td>Data, user access, and settings such as sharing.</td></tr>
                  </tbody>
                </table>
                <p>Check your provider’s documentation for the specific service you use.</p>
              </section>'''
    return ''


def lesson_passage(lesson_id, section, body, css_class=''):
    class_attr = f' class="{css_class}"' if css_class else ''

    def paragraph(text):
        return f'<p{class_attr}>{escape(text.strip())}</p>' if text.strip() else ''

    answer = CHECKIN_ANSWER_PASSAGES.get(lesson_id, {}).get(section)
    if not answer:
        return paragraph(body)
    before, match, after = body.partition(answer)
    if not match:
        raise ValueError(f'{lesson_id}: no matching answer in {section}')
    return (paragraph(before)
            + '<details class="answer-reveal"><summary>Show answer</summary>'
            + paragraph(match) + '</details>' + paragraph(after))


def generate(data, root):
    out = root / 'dist'
    home = (out / 'index.html').read_text()
    from visual_lessons_ui import hub as visual_hub
    visual_section = '<!-- VISUAL_LESSONS_START -->'+visual_hub(data)+'<!-- VISUAL_LESSONS_END -->'
    if '<!-- VISUAL_LESSONS_START -->' in home:
        home = re.sub(r'<!-- VISUAL_LESSONS_START -->.*?<!-- VISUAL_LESSONS_END -->', lambda _: visual_section, home, flags=re.S)
    from build_careers import hub, generate_career_pages
    home = re.sub(r'<!-- CAREER_HUB_START -->.*?<!-- CAREER_HUB_END -->', lambda _: '<!-- CAREER_HUB_START -->'+hub(data)+'<!-- CAREER_HUB_END -->', home, flags=re.S)
    groups = []
    for path in data['paths']:
        links = ''.join(f'<li><a href="{l["url"]}">{escape(l["title"])}</a></li>'
                        for l in data['lessons'] if l['path'] == path['id'])
        groups.append(f'<section><h3>{escape(path["name"])}</h3><ol>{links}</ol></section>')
    directory = ('<!-- LESSON_DIRECTORY_START -->\n'
                 '<details class="lesson-directory" id="lesson-directory"><summary>Browse all '
                 f'{len(data["lessons"])} lessons</summary><div class="lesson-directory-grid">'
                 + ''.join(groups) + '</div></details>\n<!-- LESSON_DIRECTORY_END -->')
    if '<!-- LESSON_DIRECTORY_START -->' in home:
        home = re.sub(r'<!-- LESSON_DIRECTORY_START -->.*?<!-- LESSON_DIRECTORY_END -->',
                      lambda _: directory, home, flags=re.S)
    else:
        home, count = re.subn(r'<div class="path-footnote">',
                             lambda m: directory + '\n' + m[0], home, count=1)
        assert count == 1, 'Missing homepage directory insertion point'
    home = re.sub(r'(data-path-total>)\d+', lambda m: m[1]+str(len(groups)), home)
    home = re.sub(r'(data-career-count>)\d+', lambda m: m[1]+str(sum(bool(p.get('career')) for p in data['paths'])), home)
    home = re.sub(r'(data-curriculum-count="lessons">)\d+', lambda m: m[1]+str(len(data['lessons'])), home)
    home = re.sub(r'(data-curriculum-count="flashcards">)\d+', lambda m: m[1]+str(len(data['flashcards'])), home)
    (out / 'index.html').write_text(home)
    before, rest = home.split('  <main', 1)
    _, after = rest.split('  </main>', 1)
    for lesson in data['lessons']:
        lesson_id = lesson['id']
        path = next(p for p in data['paths'] if p['id'] == lesson['path'])
        solo = SOLO_LESSONS.get(lesson_id)
        siblings = ([l for l in data['lessons'] if l['id'] in SOLO_LESSONS] if solo
                    else [l for l in data['lessons'] if l['path'] == lesson['path']])
        collection_name = SOLO_SERIES if solo else path['name']
        position = siblings.index(lesson)
        series_prefix = f'{SOLO_SERIES} · ' if solo else ''
        canonical = ORIGIN + lesson['url']
        page_title = LESSON_PAGE_TITLES.get(lesson_id, lesson['title'] + ' | MyCyberTutor')
        description = lesson['takeaway']
        head = re.sub(r'<title>.*?</title>', f'<title>{escape(page_title)}</title>', before)
        for attr, key, value in [('name','description',description), ('property','og:title',page_title),
                                  ('property','og:description',description), ('property','og:url',canonical)]:
            head = re.sub(rf'(<meta {attr}="{key}" content=")[^"]*(">)',
                          lambda m: m[1]+escape(value,quote=True)+m[2], head)
        head = re.sub(r'<link rel="canonical" href="[^"]+">',
                      f'<link rel="canonical" href="{canonical}">', head)
        head = head.replace('<body>', f'<body class="field-lesson" data-lesson="{lesson["id"]}">')
        if lesson.get('interactiveVisual'):
            head = head.replace('</head>', '<script src="/assets/visual-labs.js?v=3" defer></script>\n'+lesson.get('visualAssetsHtml', '')+'</head>')
        if solo:
            head = head.replace('</head>', SOLO_ASSETS + '</head>')
        head = re.sub(r'<noscript>.*?</noscript>', '', head, flags=re.S)
        points = ''.join(f'<section class="lesson-point"><span class="field-point-number" aria-hidden="true">{n:02}</span>'
                         f'<div><h3>{escape(h)}</h3>{lesson_passage(lesson_id, h, b)}</div></section>'
                         for n, (h, b) in enumerate(lesson['points'], 1))
        refs = ''.join(f'<li><a href="{escape(data["sources"][ref]["url"],quote=True)}" target="_blank" rel="noopener noreferrer">{escape(data["sources"][ref]["title"])}</a></li>'
                       for ref in lesson['sources'])
        neighbors = []
        if position:
            prev = siblings[position-1]
            neighbors.append(f'<a href="{prev["url"]}" rel="prev"><small>Previous lesson</small>{escape(prev["title"])}</a>')
        if position+1 < len(siblings):
            nxt = siblings[position+1]
            neighbors.append(f'<a href="{nxt["url"]}" rel="next"><small>Next lesson</small>{escape(nxt["title"])}</a>')
        career_link = f'<a class="inline-link" href="/careers/{path["slug"]}/">Back to career exercises and project</a>' if path.get('career') else ''
        contents = ''.join(f'<li><a href="{l["url"]}"'+ (' aria-current="page"' if l['id']==lesson['id'] else '')+f'>{escape(l["title"])}</a></li>' for l in siblings)
        next_action = f'<a class="button primary" href="{siblings[position+1]["url"]}">Next lesson: {escape(siblings[position+1]["title"])}</a>' if position+1 < len(siblings) else (f'<a class="button primary" href="/careers/{path["slug"]}/#exercises">Continue to the guided exercises</a>' if path.get('career') else '<a class="button primary" href="/#careers">Explore a career track</a>')
        if solo and position == len(siblings) - 1:
            next_action = '<a class="button primary" href="/lessons/backups-and-restore-tests/">Practice testing a backup</a>'
        example_link = (
            '<a class="inline-link" href="#router-exercise">Give this router a fresh start</a>'
            if lesson['id'] == 'essentials-16' else ''
        )
        packet_link = '<section class="example-box"><h2>Follow it in Packet Journey</h2><p>Watch a request cross a 3D network, then fix five network problems. A free ten-minute activity with a diagram view.</p><a class="inline-link" href="/games/packet-journey/">Play Packet Journey →</a></section>' if lesson['id'] in ['networks-1','networks-3','networks-4','networks-5'] else ''
        if lesson_id == 'networks-4':
            packet_link += '\n              <section class="example-box"><h2>Write the rules yourself in Firewall Lockout</h2><p>Configure a simulated firewall from an IOS-style command line. Find out what the implicit deny does to your own connection, fix a rule that never fires, and add an explicit deny that leaves evidence.</p><a class="inline-link" href="/games/firewall-lockout/">Open the firewall console →</a></section>'
        if lesson_id == 'cloud-4':
            packet_link += ('\n              ' if packet_link else '') + '<section class="example-box"><h2>Write the policy yourself in Leaky Bucket</h2><p>Fix a cloud storage bucket from its access policy. See what <code>"Principal": "*"</code> really exposes, why one Deny beats every Allow, and how to guard backups against ransomware.</p><a class="inline-link" href="/games/leaky-bucket/">Open the bucket policy →</a></section>'
        if lesson_id == 'soc-3':
            packet_link += ('\n              ' if packet_link else '') + '<section class="example-box"><h2>Clean up a server in Persistence Hunt</h2><p>Investigate a simulated compromised Linux server from the command line. Find out why killing the malware isn’t enough, and remove every way the attacker can get back in.</p><a class="inline-link" href="/games/persistence-hunt/">Log in to the server →</a></section>'
        if lesson_id == 'systems-3':
            packet_link += ('\n              ' if packet_link else '') + '<section class="example-box"><h2>Fix it yourself in Permission Denied</h2><p>Repair permissions on a simulated Linux server from the command line. Get uploads working without <code>chmod 777</code>, share a secret with exactly one app, and set up a team folder with groups and setgid.</p><a class="inline-link" href="/games/permission-denied/">Fix the permissions →</a></section>'
        title_words = lesson['title'].split()
        accent_at = max(1, len(title_words) - 2)
        if ': ' in lesson['title']:
            title_lead, title_accent = lesson['title'].split(': ', 1)
            title_lead += ':'
        else:
            title_lead = ' '.join(title_words[:accent_at])
            title_accent = ' '.join(title_words[accent_at:])
        title_html = escape(title_lead) + (f' <em>{escape(title_accent)}</em>' if title_accent else '')
        is_phishing = lesson['id'] == 'essentials-3'
        icon = 'mail' if is_phishing else path['icon']
        path_url = '/careers/'+path['slug']+'/' if path.get('career') else '/#paths'
        learn_title = 'Read the request.' if is_phishing else 'Learn the concept.'
        try_title = 'Investigate the inbox.' if is_phishing else ('Put it to the test.' if lesson.get('interactiveVisual') else 'Make a decision.')
        recap_title = 'A safer next move.' if is_phishing else 'Take this with you.'
        example_title = '“Is this you in this video?”' if is_phishing else 'Put it in context'
        recap_steps = ''
        try_label = 'Try the visual lab' if lesson.get('interactiveVisual') else ('Try the practice' if lesson.get('recapHtml') else 'Try the check-in')
        try_hint = 'Explore the diagram, then check your understanding.' if lesson.get('interactiveVisual') else ('A short practice, then one check-in question.' if lesson.get('recapHtml') else 'One question. Feedback that explains why.')
        if solo:
            try_label, try_hint = solo['try_label'], solo['try_hint']
        beginner = lesson_id in BEGINNER_LESSON_UI
        if beginner:
            try_label, try_hint, rules = BEGINNER_LESSON_UI[lesson['id']]
            try_title = try_label + '.'
            items = '\n                '.join(f'<li class="lesson-point"><span class="field-point-number" aria-hidden="true">{n:02}</span>'
                            f'<div><h3>{escape(label)}</h3><p>{escape(detail)}</p></div></li>'
                            for n, (label, detail) in enumerate(rules, 1))
            recap_steps = f'<ol class="lesson-points field-recap-rules">\n                {items}\n              </ol>'
        learn_clip = lesson.get('lessonClipHtml', '')
        recap_clip = ''
        if lesson['id'] == 'essentials-8':
            recap_clip, learn_clip = learn_clip, ''
        learn_intro = lesson_passage(lesson_id, 'intro', lesson['intro'], 'lesson-page-intro')
        if opener := lesson_opener(lesson_id):
            learn_intro += '\n              ' + opener
        stage_action = f'          <div class="lesson-stage-actions" hidden><button class="button primary" data-lesson-stage="try">{try_label} <span aria-hidden="true">→</span></button><span>{try_hint}</span></div>'
        example_label = 'Field example'
        media_label = ''
        if beginner:
            # Put the named activity before the long read; the anchor also works without scripts.
            practice_action = 'Try the inbox' if lesson_id == 'essentials-3' else try_label
            learn_intro += f'<p class="beginner-try-link"><a class="button primary" data-lesson-stage="try" href="#try">{escape(practice_action)} <span aria-hidden="true">→</span></a></p>'
            stage_action = ''
            example_label = 'Optional example'
            media_label = '<h3 class="optional-lesson-heading">Optional illustrated example</h3>'
        try_intro = 'Answer the check-in correctly to complete this lesson.'
        if beginner:
            try_intro = f'{escape(try_hint)} {try_intro}'
            if lesson.get('labHtml'):
                try_intro += ' <a class="inline-link" href="#lesson-checkin">Go to the check-in</a>'
        elif lesson.get('labHtml'):
            try_intro = 'Explore the practice space below. ' + try_intro
        path_progress = '' if solo else f'<p class="path-local-progress" data-path-progress="{path["id"]}"></p>'
        main = f'''  <main id="main" class="lesson-page">
    <header class="field-lesson-masthead">
      <div class="container field-lesson-head">
        <div class="field-lesson-title">
          <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Field index</a><span aria-hidden="true">/</span><a href="{path_url}">{escape(path['name'])}</a></nav>
          <p class="eyebrow" id="lesson-position">{series_prefix}Lesson {position+1} of {len(siblings)} · About {lesson['minutes']} minutes</p>
          <h1>{title_html}</h1>
        </div>
        <div class="field-lesson-plate" aria-hidden="true">
          <svg viewBox="0 0 216 116" fill="none">
            <circle class="field-plate-line" cx="117" cy="55" r="41"/><circle class="field-plate-line" cx="117" cy="55" r="54"/>
            <path class="field-plate-line" d="M117 0v116M2 55h212M12 96h39l24-24h15m64-29h13l20-20h27"/>
            <rect class="field-plate-glyph" x="87" y="30" width="60" height="50" rx="2"/>
            <use href="#i-{escape(icon, quote=True)}" x="99" y="37" width="36" height="36"/>
            <circle class="field-plate-dot" cx="51" cy="96" r="3"/><circle class="field-plate-dot" cx="187" cy="23" r="3"/>
          </svg>
          <div><span>Field note {position+1:02}</span><span>{lesson['minutes']} min</span></div>
        </div>
      </div>
    </header>
    <nav class="lesson-steps" aria-label="Lesson stages" hidden>
      <div class="container field-stage-links">
        <button type="button" data-lesson-stage="learn" aria-controls="learn" aria-current="step"><span>01</span><strong>Learn</strong><small>Read the concept</small></button>
        <button type="button" data-lesson-stage="try" aria-controls="try"><span>02</span><strong>Try</strong><small>Put it into practice</small></button>
        <button type="button" data-lesson-stage="recap" aria-controls="recap"><span>03</span><strong>Recap</strong><small>Take it with you</small></button>
      </div>
    </nav>
    <div class="container lesson-page-layout">
      <article>
        <section id="learn" data-lesson-panel="learn" aria-labelledby="learn-heading">
          <div class="field-learn-grid">
            <div class="lesson-content">
              <h2 id="learn-heading" class="stage-heading" tabindex="-1">{learn_title}</h2>
              {learn_intro}
              <div class="lesson-points">{points}</div>
            </div>
            <section class="example-box field-specimen"><p class="eyebrow"><span>{example_label}</span><span>{position+1:02} / A</span></p><div><h3>{escape(example_title)}</h3>{lesson_passage(lesson_id, 'example', lesson['example'])}{example_link}</div></section>
          </div>
          <div class="field-lesson-media">{media_label}{learn_clip}{lesson.get('motionHtml','')}{lesson.get('visualHtml','')}{lesson.get('visualTeaserHtml','')}</div>
{stage_action}
        </section>
        <section id="try" data-lesson-panel="try" aria-labelledby="try-heading">
          <h2 id="try-heading" class="stage-heading" tabindex="-1">{try_title}</h2>
          <p class="stage-description">{try_intro}</p>
          {lesson.get('labHtml','')}
          <div id="lesson-checkin" tabindex="-1"><noscript><p>Enable JavaScript for this check-in and local progress tracking.</p></noscript></div>
          <div class="lesson-stage-actions" hidden><button class="inline-link" data-lesson-stage="learn">Revisit the explanation</button></div>
        </section>
        <section id="recap" data-lesson-panel="recap" aria-labelledby="recap-heading">
          <div class="field-recap-grid">
            <div>
              <h2 id="recap-heading" class="stage-heading" tabindex="-1">{recap_title}</h2>
              {lesson_passage(lesson_id, 'takeaway', lesson['takeaway'], 'lesson-takeaway')}
              {recap_steps}
              {lesson.get('recapHtml','')}
              <div id="lesson-recap-actions" class="dialog-actions" hidden><a class="button primary" href="#lesson-checkin">Go to the check-in</a></div>
              <p id="page-lesson-status" role="status" aria-live="polite"></p>
              <template id="lesson-next-action">{next_action}</template>
            </div>
            <div class="field-recap-extras">
              {recap_clip}{lesson.get('videoHtml','')}{packet_link}
              <details class="lesson-page-sources"><summary>Read the original sources</summary><ul>{refs}</ul></details>
            </div>
          </div>
        </section>
        <nav class="lesson-neighbors" aria-label="Adjacent lessons">{''.join(neighbors)}</nav>
      </article>
      <aside class="lesson-page-path" aria-label="Lessons in this path">
        <details><summary>{escape(collection_name)}</summary>{path_progress}<ol>{contents}</ol></details>
        {career_link}<a class="inline-link" href="/lessons/">Explore all lessons</a>
      </aside>
    </div>
  </main>'''
        tail = re.sub(r'<noscript>.*?</noscript>', '', after, flags=re.S)
        html = head + main + tail
        html = re.sub(r'((?:src|href)=")assets/', r'\1/assets/', html)
        for fragment in ['', 'paths','practice','resources','about','careers']:
            html = html.replace(f'href="#{fragment}"', f'href="/#{fragment}"')
        # Share the common homepage shell while keeping skip-to-content local.
        html = html.replace('href="/#main"', 'href="#main"')
        dest = out / lesson['url'].strip('/') / 'index.html'
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(html)
    generate_career_pages(data, root, before, after)
    from build_activity_indexes import generate_activity_indexes
    generate_activity_indexes(root)
    from build_shorts import generate as generate_shorts
    generate_shorts(data, root)
    print(f'Generated {len(data["lessons"])} lesson pages.')
