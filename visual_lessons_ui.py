"""Visual practice entry points. All exercises use fictional local data."""
from html import escape as e

LABS = {
    'systems-7': ('signature', 'Change the file. Check the signature.', 'Verify the original file, change its amount, then try a different public key. Watch which combinations still verify.'),
    'networks-8': ('email', 'Trace the sender behind the message.', 'Inspect three messages. Compare the visible sender with the domains used by the mail checks, including a lookalike that passes.'),
    'web-7': ('grants', 'See what an app can still reach.', 'Trim a planner’s permissions, close the app, and test its access. Then remove the connection and test again.'),
    'networks-3': ('tls', 'See what the connection protects.', 'Send a fictional request over HTTP and HTTPS. Compare what a network observer sees, then test a lookalike site and a certificate mismatch.'),
    'essentials-5': ('backups', 'Delete a folder. Recover the work.', 'Change a practice file, compare a sync mirror with an isolated backup, and open a restored copy to check what came back.'),
    'networks-2': ('segmentation', 'Build a boundary that still works.', 'Change the rules between a storefront and its database. Run two connection tests to keep the shop working while blocking direct database access.'),
    'essentials-3': ('phishing', 'Inspect the message. Verify the request.', 'Look behind the sender name, preview the destination without opening it, and check a saved account portal before deciding what to do.'),
    'essentials-2': ('identity', 'Watch a stolen password meet your defenses.', 'Compare reused and unique passwords, then add different sign-in checks. See what each protection stops and what counts as another factor.'),
}

EXTRA_ASSETS = {'networks-3': 'tls', 'essentials-5': 'backups', 'networks-2': 'segmentation', 'essentials-3': 'phishing', 'essentials-2': 'identity'}

def assets(id):
    """Load larger practice workbenches only on the lesson that uses them."""
    kind = EXTRA_ASSETS.get(id)
    if not kind:
        return ''
    return (f'<link rel="stylesheet" href="/assets/visual-{kind}.css?v=1">\n'
            f'<script src="/assets/visual-{kind}.js?v=1" defer></script>\n')

def render_lab(id):
    if id not in LABS:
        return ''
    kind, title, task = LABS[id]
    return (f'<section class="visual-lab" data-visual-lab="{kind}" aria-label="{e(title)}">'
            f'<p class="eyebrow">INTERACTIVE VISUAL · FICTIONAL PRACTICE</p><h3>{e(title)}</h3><p>{e(task)}</p>'
            '<p>Enable JavaScript to use the diagram controls. No real accounts or files are accessed. '
            'The illustrated explanation and recap remain available without JavaScript.</p></section>')

def teaser(id):
    if id not in LABS or id in ('essentials-2', 'essentials-3', 'essentials-5', 'networks-2', 'networks-3', 'web-7'):
        return ''
    _, title, task = LABS[id]
    return f'<div class="vl-try-link"><div><strong>{e(title)}</strong><p>{e(task)}</p></div><div class="lesson-stage-actions" hidden><button class="button secondary" data-lesson-stage="try">Open the visual lab <span aria-hidden="true">↗</span></button></div></div>'

def art(kind):
    """Small conceptual illustrations used by the discovery cards, with text beside them."""
    if kind == 'email':
        drawing = '<rect x="25" y="34" width="100" height="66" rx="9"/><path d="m28 40 47 32 47-32M28 95l30-26m64 26-30-26"/><path class="vl-art-accent" d="M141 67h39"/><rect x="191" y="22" width="112" height="94" rx="10"/><path d="m206 44 4 4 8-10m-12 27 4 4 8-10m-12 27 4 4 8-10M230 44h55m-55 22h55m-55 22h55"/>'
    elif kind == 'signature':
        drawing = '<path d="M52 20h62l24 25v72H52zM114 20v25h24M69 62h48m-48 16h28m-28 16h48"/><path class="vl-art-accent" d="M155 68h37"/><circle cx="245" cy="65" r="36"/><path d="m226 65 13 13 27-30M224 99l-8 23 28-10 25 10-5-23"/>'
    else:
        drawing = '<rect x="28" y="42" width="82" height="58" rx="12"/><path d="M45 61h48m-48 18h30M111 71h48V30h49m-49 41h49m-49 0v41h49"/><rect class="vl-art-accent" x="210" y="13" width="94" height="32" rx="7"/><rect x="210" y="55" width="94" height="32" rx="7"/><rect x="210" y="97" width="94" height="32" rx="7"/><path d="M225 29h62m-62 42h62m-62 42h62"/>'
    return '<svg class="vl-card-art" viewBox="0 0 330 145" aria-hidden="true" focusable="false">'+drawing+'</svg>'

def hub(data):
    cards = []
    labels = {'email':'Follow the sender', 'signature':'Break the signature', 'grants':'Cut the connection'}
    for id in ('networks-8', 'systems-7', 'web-7'):
        lesson = next(l for l in data['lessons'] if l['id'] == id)
        kind, _, task = LABS[id]
        cards.append(f'<a class="vl-discovery-card" href="{e(lesson["url"], quote=True)}">{art(kind)}<div><span class="vl-card-meta">VISUAL LAB · ABOUT 4 MIN</span><h3>{labels[kind]}</h3><p>{e(task)}</p><span class="inline-link">Explore the lesson <span aria-hidden="true">↗</span></span></div></a>')
    older = []
    for id, label, description in (
        ('essentials-3', 'Investigate the message', 'Inspect first. Verify through a trusted route.'),
        ('essentials-2', 'Protect the sign-in', 'Try unique passwords and another factor.'),
        ('networks-3', 'Look inside HTTPS', 'Who can read the request?'),
        ('essentials-5', 'Recover the folder', 'Can your backup bring it back?'),
        ('networks-2', 'Set the boundaries', 'Keep the shop working. Limit access.'),
    ):
        lesson = next(l for l in data['lessons'] if l['id'] == id)
        older.append(f'<a href="{e(lesson["url"], quote=True)}"><span><strong>{label}</strong><small>{description}</small></span><span aria-hidden="true">↗</span></a>')
    return '<section class="vl-discovery" aria-labelledby="visual-lessons-heading"><div class="vl-discovery-heading"><p class="eyebrow">LEARN BY CHANGING SOMETHING</p><h2 id="visual-lessons-heading">See it. Try it. Make it click.</h2><p>Short lessons with diagrams you can put to the test.</p></div><div class="vl-discovery-grid">'+''.join(cards)+'</div><div class="vl-more-labs"><p class="eyebrow">MORE HANDS-ON FOUNDATIONS</p><div>'+''.join(older)+'</div></div></section>'
