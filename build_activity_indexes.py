"""Readable landing pages for the two public activity folders."""
from html import escape

GROUPS = {
    'challenges': ('Cybersecurity challenges', 'A small decision. A useful habit.', 'Step into a fictional scenario, make a choice, and learn from what happens.', [
        ('CHALLENGE · ABOUT 1 MINUTE', 'Would you send the code?', 'A message from Sam asks Leo for a login code. Read the evidence, make your choice, and check with the real Sam.', '/challenges/code-chat/', 'Step into the chat'),
        ('CHALLENGE · ABOUT 1 MINUTE', 'Could you spot the fake recruiter?', 'Leo got a remote job offer. Then they asked for $300. Inspect the clues before deciding what to do.', '/challenges/fake-recruiter/', 'Check the offer'),
        ('CHALLENGE · ABOUT 2 MINUTES', 'Would you buy from this store?', 'An irresistible deal needs a closer look. Inspect three clues and decide whether the store deserves your trust.', '/challenges/fake-store/', 'Investigate the store'),
    ]),
    'games': ('Cybersecurity browser games', 'Pick your cyber adventure.', 'Trace a packet, step into a SOC shift, or join Leo and Sam for a cyber adventure.', [
        ('INTERACTIVE NETWORK · ABOUT 10 MINUTES', 'Packet Journey', 'Follow a request through a tiny 3D network. Inspect the devices, repair connectivity, DNS, VPN access, and firewall rules to bring the page home.', '/games/packet-journey/', 'Play Packet Journey'),
        ('FIVE INVESTIGATIONS · SOC DASHBOARD', 'SOC Shift', 'Work a fictional SOC dashboard: claim alerts, search events, build a timeline, verify response receipts, and write the next shift’s handoff.', '/games/soc-shift/', 'Start your SOC shift'),
        ('LEVEL 01 · PLAY AS LEO', 'Signal Run', 'Help Leo restore three systems. Verify a destination, collect two sign-in factors, and install a trusted update.', '/games/signal-run/', 'Play Signal Run'),
        ('LEVEL 02 · PLAY AS SAM', 'Data Rescue', 'Ride moving lifts, recover the protected backup, and test the restore before crossing the recovery bridge.', '/games/data-rescue/', 'Play Data Rescue'),
        ('COMMAND-LINE LAB · ABOUT 20 MINUTES', 'Firewall Lockout', 'Configure a simulated firewall from an IOS-style command line. Close three tickets, learn why rule order matters, and meet the deny line every access list hides.', '/games/firewall-lockout/', 'Open the firewall console'),
        ('CLOUD LAB · ABOUT 15 MINUTES', 'Leaky Bucket', 'Write the access policy for a cloud storage bucket. Fix broken images without leaking customer data, and learn why one Deny beats every Allow.', '/games/leaky-bucket/', 'Open the bucket policy'),
        ('LINUX COMMAND LINE · ABOUT 25 MINUTES', 'Persistence Hunt', 'Clean up a compromised Linux server. Kill a crypto-miner that keeps coming back, find the backdoor, and remove every foothold so it stays gone.', '/games/persistence-hunt/', 'Log in to the server'),
        ('LINUX COMMAND LINE · ABOUT 20 MINUTES', 'Permission Denied', 'Fix real permission problems on a Linux server: broken uploads, readable secrets and a shared team folder. Learn why chmod 777 is never the answer.', '/games/permission-denied/', 'Fix the permissions'),
    ]),
}

def generate_activity_indexes(root):
    for slug, (title, heading, intro, activities) in GROUPS.items():
        cards = ''.join(f'''<article class="activity-card" data-activity-id="{url.strip('/').split('/')[-1]}">
 <span class="activity-number" aria-hidden="true">{i + 1:02}</span>
 <div class="activity-card-copy"><p class="activity-meta">{escape(label)}</p><h2>{escape(name)}</h2><p>{escape(description)}</p><p class="activity-meta" data-activity-status hidden></p></div>
 <a class="button {'primary' if i == 0 else 'secondary'}" href="{url}"><span data-activity-label>{escape(action)}</span> <span aria-hidden="true">↗</span></a>
</article>''' for i, (label, name, description, url, action) in enumerate(activities))
        nav = ''.join(f'<a href="/{section}/"'+(' aria-current="page"' if slug == section else '')+f'>{section.capitalize()}</a>' for section in GROUPS)
        html = f'''<!doctype html>
<html lang="en">
<head>
 <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>{title} | MyCyberTutor</title>
 <meta name="description" content="{escape(intro, quote=True)} Free cybersecurity activities. No account needed.">
 <link rel="canonical" href="https://mycybertutor.com/{slug}/">
 <meta property="og:title" content="{title} | MyCyberTutor"><meta property="og:description" content="{escape(intro, quote=True)}">
 <meta property="og:url" content="https://mycybertutor.com/{slug}/"><meta property="og:type" content="website"><meta property="og:image" content="https://mycybertutor.com/assets/social-card.png">
 <meta name="theme-color" content="#194a3c"><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
 <link rel="stylesheet" href="/assets/styles.css?v=day4"><link rel="stylesheet" href="/assets/activity-index.css?v=1">
 <script src="/assets/content.js?v=journey1" defer></script><script src="/assets/analytics-config.js?v=footer1" defer></script><script src="/assets/analytics.js?v=packet1" defer></script><script src="/assets/missions.js?v=practice" defer></script><script src="/assets/activity-index.js?v=2" defer></script>
</head>
<body class="field-activity">
 <a class="skip-link" href="#main">Skip to activities</a>
 <header class="activity-header"><div class="container activity-header-inner"><a class="brand" href="/" aria-label="MyCyberTutor home"><img src="/assets/ct-mark.svg" width="37" height="29" alt="MyCyberTutor’s interlocking C and T monogram"><span>mycyber<span class="brand-light">tutor</span><span class="brand-dot">.</span></span></a><nav aria-label="Activities">{nav}<a href="/lessons/">Lessons</a></nav></div></header>
 <main id="main">
  <div class="activity-masthead"><div class="container activity-intro">
   <div><p class="activity-meta">{title.upper()}</p><h1>{heading}</h1><p>{intro}</p><p class="activity-reassurance">Free · No account needed · Progress saves when browser storage is available</p></div>
   <svg class="activity-plate" viewBox="0 0 220 138" fill="none" aria-hidden="true">
    <circle cx="124" cy="65" r="45"/><circle cx="124" cy="65" r="60"/>
    <path d="M124 0v138M0 65h220M14 113h46l35-35h30l30-30h44"/>
    <path class="activity-plate-route" d="M28 113h32l35-35h30l30-30h38"/>
    <circle class="activity-plate-point" cx="28" cy="113" r="4"/><circle class="activity-plate-point" cx="125" cy="78" r="4"/><circle class="activity-plate-point" cx="193" cy="48" r="4"/>
   </svg>
  </div></div>
  <div class="container activity-main"><div class="activity-grid">{cards}</div><p class="activity-footnote">{'Try different decisions. These are simulations, so you can learn safely and try again.' if slug == 'challenges' else 'Packet Journey includes a diagram view and motion controls. SOC Shift saves your case checkpoints and notes locally. Signal Run and Data Rescue include relaxed play, checkpoints, and pause controls.'}</p></div>
 </main>
 <footer class="site-footer activity-footer"><p>© 2026 MyCyberTutor · <a href="https://hiser.digital/">Made by Nicholas Hiser</a> · Cybersecurity, one small win at a time.</p><details id="activity-privacy"><summary>Privacy &amp; local progress</summary><p>Your learning progress stays in this browser. Use <a href="/#progress">My progress on the home page</a> to export, import, or reset it. Optional usage analytics follow the same privacy settings across the site.</p><p data-analytics-guidance hidden>Use the Usage analytics switch below to change your choice.</p><a href="/">Return to MyCyberTutor</a></details></footer>
</body>
</html>
'''
        destination = root / 'dist' / slug / 'index.html'
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(html)
    return ['/'+slug+'/' for slug in GROUPS] + ['/challenges/fake-store/']
