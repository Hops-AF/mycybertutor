"""Published and scheduled MyCyberTutor Shorts. Links only; no third-party loads."""
from html import escape as e
from pathlib import Path
from datetime import datetime, timezone
import json

HALLOWEEN_DISPLAY_TITLE = 'Spot a fake giveaway'
HALLOWEEN_DESCRIPTION = ('Watch Leo, Sam, and Rocco spot a fake candy prize that asks for a password. '
                         'Practice checking where a prize link leads before signing in.')
VIDEOS = {
 'grand-theft-account': ('IsvLmQ2xtss', 'Grand Theft Account: The Fake GTA VI Download'),
 'day22': ('zbmBjR_KBMk','Day 22: The Boss Needs Gift Cards? | Deepfake Scam'),
 'day19': ('qkFOyH15RFg',"Day 19: Wrong Number? Don't Reply. | Crypto Scam"),
 'day18': ('IjSgEotKFmo','Day 18: New Router? New Password. | Router Security'),
 'day20': ('EhHzOnz-4zU','Day 20: Need a Charge? Bring Your Own. | USB Charging Safety'),
 'day21': ('GNf-wmuoxc8','Day 21: Scary Pop-Up? Close It. | Fake Virus Alert'),
 'day23': ('w7AD6cUjRps','Day 23: Breach Letter? Freeze Your Credit. | Identity Protection'),
 'day11': ('YhG6yqj_qcY','Day 11: Run Proud. Share Smart. | Running Map Privacy'),
 'day16': ('TcPpeAahAiw','Day 16: Lock Your Number | Stop SIM-Swap Scams'),
 'day15': ('ILuB3MY7XK4',"Day 15: Don't Paste It | AI Chat Privacy"),
 'day13': ('ptFzAhBi4g4','Day 13: The Raise Is Automatic | Social Security Scam'),
 'day12': ('arpzhp_7rfY','Day 12: New Costume. Same Scam. | Spot the Impostor'),
 'day9': ('AMxtwrjLDXQ','Day 9: Caller ID Can Lie | Fake FBI Phone Scam'),
 'day8': ('a9K3a75xrf0','Day 8: Check Before You Add | Browser Extension Permissions'),
 'store': ('zsqOmjdmaik','Fake Online Store Scam: Check Before You Buy'),
 'voice': ('grgNUShYmRI','AI Voice Clone Scam: Hang Up and Call Back'),
 'captcha': ('QKmhte3UD3A','Fake CAPTCHA Scam: Never Paste Commands to Prove You’re Human'),
 'qr': ('gH9Wfa0eFA0','QR Code Scam at Parking Meters: Check Before You Scan'),
 'https': ('SW7HOykQgjI','What Does the HTTPS Padlock Really Mean?'),
 'mfa': ('_YdilMSEEnA','What Is MFA? Stop Hackers After a Stolen Password'),
 'phishing': ('TYOXyYMqdLI','Can You Spot These 3 Phishing Red Flags?'),
 'wifi': ('MpWd50jZnms','How to Spot Fake Public Wi-Fi Before You Connect'),
}
RELATED = {
 'essentials-20': [('day19','Follow Leo’s wrong-number conversation as it becomes a crypto pitch. Then practice pausing, spotting the request for money, and blocking and reporting.')],
 'essentials-16': [('day18','See why the router admin login and the Wi-Fi password protect different things. Then practice changing the admin password and update settings.')],
 'essentials-17': [('day20','A public USB connection asks for trust. Practice declining data access and choosing a power source you control.')],
 'essentials-18': [('day21','Watch Sam help Leo spot a fake virus warning. Remember the three steps: don’t call the number, close the browser, and use your trusted security app.')],
 'essentials-19': [('day23','Follow the breach notice with free freezes at all three bureaus, prompt password changes, and report checks.')],
 'essentials-15': [('day11','Celebrate the run, then review what its route and timing reveal. Practice choosing map visibility and a smaller audience.')],
 'essentials-14': [('day16','Follow Leo’s unexpected SIM-change alert. Then practice checking with the carrier and protecting the number behind text-message codes.')],
 'essentials-13': [('day15','See why Leo’s shared conversation can expose the details he pasted. Then practice using less information and checking the shared preview.')],
 'essentials-12': [('day13','Follow Grandma’s forwarded text, spot the activation fee, and see Leo choose the agency’s official website instead.')],
 'essentials-11': [('day22','Follow Sam’s independent callback when a convincing “boss” asks for gift cards. Pause, verify through a known contact, and follow the normal approval process.'),('day12','Watch the disguise change while the request for a password or login code stays the same. The same verification habit protects account secrets.')],
 'essentials-10': [('day9','See Leo end a fake FBI call and find an official contact himself. Then practice choosing an independent way to verify.')],
 'essentials-7': [('day8','Follow Leo’s free PDF tool decision, then compare the requested access with the job. Broad permissions are not proof of malware.')],
 'essentials-2': [('grand-theft-account', 'A free GTA VI download asks Leo for his login. Spot the game scam with Sam, then practice choosing a unique password and turning on two-step sign-in.'), ('mfa','A quick introduction to the extra check behind MFA.')],
 'essentials-3': [('phishing','Practice pausing when a message pressures you to act.'),('qr','The same verification habit applies to a QR code.'),('voice','A familiar-sounding voice still needs independent verification.')],
 'networks-3': [('store','Practice evaluating the seller behind an encrypted connection.'),('https','See why an encrypted connection is different from a trustworthy request.')],
 'networks-5': [('wifi','Before thinking about the tunnel, check the network you are joining.')],
 'soc-career-4': [('phishing','See the user-facing warning signs before investigating the report.')],
 'soc-career-9': [('captcha','See a scam that can persuade someone to run a command. Then use this lesson to investigate the resulting process activity.')],
 'iam-career-10': [('mfa','Refresh the basics before examining how approval prompts can be abused.')],
}
# Verified in the campaign's saved YouTube schedule, October 17, 2026.
RELEASES = {
 'day22': ('2026-10-22T07:31:00-05:00', 'October 22, 2026 at 7:31 a.m. Central'),
 'day18': ('2026-10-18T07:18:00-05:00', 'October 18, 2026 at 7:18 a.m. Central'),
 'day20': ('2026-10-20T07:09:00-05:00', 'October 20, 2026 at 7:09 a.m. Central'),
 'day23': ('2026-10-23T07:56:00-05:00', 'October 23, 2026 at 7:56 a.m. Central'),
}
SIGN_SHORTS = {
 'warning-signs-1': {
  'lesson': 'essentials-24',
  'video': 'r_OtrUGgRlE',
  'title': 'If You See This Sign, Stop | Browser Warnings & Login Codes #Shorts',
  'catalogTitle': 'Browser warnings, login codes, and inbox access',
  'releaseAt': '2026-11-18T08:00:00-06:00',
  'reason': 'Practice closing a browser warning, keeping a login code private, and declining unnecessary inbox access.',
 },
 'warning-signs-2': {
  'lesson': 'essentials-25',
  'video': 'UZKNGueFzLA',
  'title': 'If You See This Sign, Stop | QR Stickers & Leaked Passwords #Shorts',
  'catalogTitle': 'Broad extension access, QR stickers, and leaked passwords',
  'releaseAt': '2026-11-19T08:00:00-06:00',
  'reason': 'Review browser extension access, avoid a suspicious parking QR code, and replace an exposed password.',
 },
 'warning-signs-3': {
  'lesson': 'essentials-26',
  'video': '7ViraZXjt60',
  'title': 'If You See This Sign, Stop | Ransom Notes & Suspicious Invoices #Shorts',
  'catalogTitle': 'Ransom notes, suspicious invoices, and sign-in prompts',
  'releaseAt': '2026-11-20T08:00:00-06:00',
  'reason': 'Choose what to do when files are locked, an invoice asks to run macros, or a sign-in prompt appears unexpectedly.',
 },
}
for key, short in SIGN_SHORTS.items():
 VIDEOS[key] = (short['video'], short['title'])
 RELATED[short['lesson']] = [(key, short['reason'])]
 released = datetime.fromisoformat(short['releaseAt'])
 date = f"{released:%B} {released.day}, {released.year}"
 clock = released.strftime('%I:%M').lstrip('0')
 RELEASES[key] = (short['releaseAt'], f"{date} at {clock} {'a.m.' if released.hour < 12 else 'p.m.'} Central")

# The same saved release calendar drives homepage features and companion links.
for entry in json.loads((Path(__file__).parent / 'campaign.json').read_text())['entries']:
 key = 'day' + str(entry['day'])
 VIDEOS[key] = (entry['videoUrl'].rsplit('/', 1)[-1], entry['videoTitle'])
 released = datetime.fromisoformat(entry['releaseAt'])
 clock = released.strftime('%I:%M').lstrip('0')
 display = f"October {entry['day']}, 2026 at {clock} {'a.m.' if released.hour < 12 else 'p.m.'} Central"
 RELEASES[key] = (entry['releaseAt'], display)
 for lesson_id in entry['lessonIds']:
  links = RELATED.setdefault(lesson_id, [])
  if not any(item[0] == key for item in links):
   links.insert(0, (key, entry['videoReason']))
def render(id, now=None):
 if id not in RELATED: return ''
 now = now or datetime.now(timezone.utc)
 cards={}
 for key,reason in RELATED[id]:
  video,title=VIDEOS[key]
  availability = ''
  if key in RELEASES and datetime.fromisoformat(RELEASES[key][0]) > now:
   at, display = RELEASES[key]
   availability = f'<span class="lesson-video-availability" data-short-release="{at}">Short releases {display}. The lesson is available now.</span>'
  label = 'OCTOBER 19 · CYBERSECURITY AWARENESS MONTH' if key == 'day19' else 'MYCYBERTUTOR SHORT'
  display_title = title
  if key == 'day19':
   display_title = title.removeprefix('Day 19: ')
  elif key == 'day31':
   display_title = HALLOWEEN_DISPLAY_TITLE
   reason = HALLOWEEN_DESCRIPTION
  cards[key] = f'<a class="lesson-video-card" href="https://www.youtube.com/shorts/{video}" target="_blank" rel="noopener noreferrer"><span class="lesson-video-play" aria-hidden="true">▶</span><span class="lesson-video-copy"><span class="lesson-video-label">{label}</span><strong>{e(display_title)}</strong><span>{e(reason)}</span>{availability}<span class="lesson-video-action">Watch on YouTube <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span></span></span></a>'
 companion = '<p><a class="inline-link" href="/challenges/fake-store/">Try Leo’s 2-minute store challenge</a></p>' if id in ['networks-3','essentials-3'] else ''
 if id == 'essentials-11':
  companion = '<div class="outcome"><strong>Put the habit into practice.</strong><p>Sam’s familiar-looking chat asks for a sign-in code. Choose what Leo does next.</p><a class="button secondary" href="/challenges/code-chat/">Try the login-code chat challenge</a><p>Go deeper with <a class="inline-link" href="/lessons/passwords-and-multifactor-authentication/">passwords and multifactor authentication</a> or <a class="inline-link" href="/lessons/caller-id-and-phone-scams/">caller ID and phone scams</a>.</p></div>'
 if id == 'essentials-12':
  companion = '<div class="outcome"><strong>Use the same habit in the next situation.</strong><p>Keep learning with <a class="inline-link" href="/lessons/caller-id-and-phone-scams/">caller ID and phone scams</a> or <a class="inline-link" href="/lessons/impostor-scams-and-login-codes/">impostors asking for login codes</a>.</p><p><a class="inline-link" href="https://www.ssa.gov/scam/" target="_blank" rel="noopener noreferrer">Read SSA’s scam guidance</a> · <a class="inline-link" href="https://oig.ssa.gov/report" target="_blank" rel="noopener noreferrer">Report a Social Security scam<span class="sr-only"> (opens an official site in a new tab)</span></a></p></div>'
 if id == 'essentials-13':
  companion = '<div class="outcome"><strong>Keep the useful context. Leave the secrets out.</strong><p>Continue with <a class="inline-link" href="/lessons/confidentiality-integrity-availability/">what we are protecting</a> or <a class="inline-link" href="/lessons/protecting-api-keys-and-secrets/">protecting API keys and secrets</a>.</p><p><a class="inline-link" href="https://help.openai.com/en/articles/7925741-sharing-conversations-and-scheduled-tasks-in-chatgpt" target="_blank" rel="noopener noreferrer">Read the official shared-link privacy guidance<span class="sr-only"> (opens in a new tab)</span></a></p></div>'
 if id == 'essentials-14':
  companion = '<div class="outcome"><strong>Protect the number and the accounts behind it.</strong><p>Continue with <a class="inline-link" href="/lessons/passkeys-and-phishing-resistance/">passkeys and phishing resistance</a> or <a class="inline-link" href="/lessons/protecting-recovery-codes/">protecting your recovery codes</a>.</p><p><a class="inline-link" href="https://consumer.ftc.gov/consumer-alerts/2019/10/sim-swap-scams-how-protect-yourself" target="_blank" rel="noopener noreferrer">Read the FTC’s SIM-swap guidance<span class="sr-only"> (opens in a new tab)</span></a></p></div>'
 featured_keys = {'essentials-3': 'phishing', 'essentials-2': 'mfa'}
 if id in featured_keys:
  featured = cards.pop(featured_keys[id])
  more = ''.join(cards.values())
  return (f'<section class="lesson-videos" aria-label="Companion Short"><div class="lesson-video-list">{featured}</div>'
          f'<details class="lesson-page-sources"><summary>More examples</summary><div class="lesson-video-list">{more}</div>'
          f'{companion}<a class="inline-link" href="/shorts/">Explore the Shorts library</a></details></section>')
 return companion + f'<section class="lesson-videos" aria-labelledby="video-title-{id}"><div class="lesson-videos-heading"><h3 id="video-title-{id}">See it in a Short.</h3><p>Optional video companions from MyCyberTutor. Your lesson progress stays here. <a href="/shorts/">Explore the Shorts library</a></p></div><div class="lesson-video-list">{"".join(cards.values())}</div></section>'
