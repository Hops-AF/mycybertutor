"""Permanent Shorts directory, derived from the existing companion catalog."""
from pathlib import Path
from datetime import datetime, timezone
from html import escape as e
import json,re
from home_covers import image_url
from lesson_videos import (VIDEOS, RELATED, RELEASES, SIGN_SHORTS,
                           HALLOWEEN_DISPLAY_TITLE, HALLOWEEN_DESCRIPTION)
ROOT=Path(__file__).parent
# Public timestamps from the MyCyberTutor YouTube feed and video datePublished metadata.
PUBLISHED_AT = json.loads((ROOT / 'shorts_publications.json').read_text())
# Cover art used on the homepage and in the permanent Shorts library.
COVER_ALT = {
 'business-of-one': 'A portrait of Leo beside a diagram linking his locked business inbox to the storefront and invoicing app.',
 'grand-theft-account': 'Sam warns Leo as he holds a locked phone in front of a neon VI and the words “Grand Theft Account.”',
 'day22': 'Leo and Sam compare a video call stamped “Deepfake” with a call back to a known contact.',
 'day19': 'Leo and Sam review a wrong-number chat that turns into a crypto pitch stamped “Scam.”',
 'day18': 'Leo and a friend look at a router with factory credentials and automatic updates turned off.',
 'day20': 'Leo questions a free charging station after the connected phone asks “Trust This Computer?”',
 'day21': 'Leo and Sam examine a fake virus alert that urges the viewer to call a phone number.',
 'day23': 'Leo reads a data breach notice beside a glowing padlock and the words “Freeze your credit.”',
 'day11': 'Leo studies a running map with the start of the route circled by his front door.',
 'day16': 'Leo sees a carrier alert about a SIM change beside a caller pretending to be him at a phone store.',
 'day15': 'Leo warns against pasting personal details into an AI chat shown above him.',
 'day13': 'Leo points out an activation fee and a non-government link in a Social Security text forwarded by Grandma.',
 'day12': 'Leo sees an impostor in a different costume on a video call still asking for a login code.',
 'day9': 'Leo studies a phone showing an incoming “FBI Field Office” call beneath the words “Caller ID can lie.”',
 'day8': 'Leo eyes a Quick PDF browser extension asking for access to all websites.',
 'voice': 'Leo holds a phone with a red hang-up button beside a voice waveform and the words “Hang up. Call back.”',
 'captcha': 'Leo stands below a fake CAPTCHA that asks for keyboard commands, with a red stop sign next to the instructions.',
 'qr': 'Leo stands near a parking meter with a QR sticker beneath the warning “Don’t scan it… yet!”',
 'https': 'Leo stands beneath a diagram showing a padlock between a laptop and an online shop.',
 'mfa': 'Leo points to a sign-in diagram where a stolen password passes and the second check blocks the attempt.',
 'phishing': 'Leo circles a $1.99 redelivery fee on a delivery notice propped against a parcel.',
 'wifi': 'Leo examines a Wi-Fi list with a suspicious hotspot marked “Fake.”',
 'warning-signs-1': 'Sam signals Leo to stop when a chat bubble asks “Send me the code?”',
 'warning-signs-2': 'Sam points to a QR sticker on a parking meter while Leo holds his phone.',
 'warning-signs-3': 'Sam and Leo stare at a glowing locked folder on a red laptop beneath “Your files are locked.”',
 'day24': 'Leo and a friend examine a free-coins offer that asks for a password beneath the words “Free doesn’t need your password.”',
 'day25': 'Leo and Sam stand below a fake sign-in page that reads “No passkey for this site.”',
 'day26': 'Sam points to a checked backup folder while a friend holds a drive icon on his phone.',
 'day27': 'Leo and a friend inspect a gift card with a sticker covering the original barcode.',
 'day28': 'Leo and Sam question a fake Chirp sign-in page opened from a friend’s “Is this you?” message.',
 'day29': 'Leo and a friend examine a stranger’s half-price ticket offer, with the ticket stamped “Fake.”',
 'day30': 'Leo watches a flashlight app ask for contact access while a character beside it holds a data vacuum.',
 'day31': 'Leo and friends in Halloween costumes spot a fake candy giveaway login stamped “Trick!”',
}
TOPICS={'scams':('Spot a scam','?'),'accounts':('Protect your accounts','✓'),'privacy':('Keep it private','◌'),'devices':('Secure your devices','⌘'),'networks':('Understand connections','↔')}
# Standalone entries can point directly to an exercise within a companion lesson.
ACCOUNT_MAP_SHORT = {
 'key': 'business-of-one',
 'video': 'GcOMeCUEi10',
 'title': 'If You Lose Your Business Inbox, What Breaks?',
 'topic': 'accounts',
 'description': 'Leo loses access to his print shop inbox. See how it affects orders and sign-in recovery, then try the same account map.',
 'lessonId': 'essentials-27',
 'fragment': 'account-map',
 'lessonButton': 'Open the account map',
 'featured': True,
}

GROUPS={'accounts':['grand-theft-account','mfa','day16','day23','day24','day25'],'privacy':['day8','day11','day15','day30'],'devices':['captcha','day18','day20','day21','day26'],'networks':['https','wifi']}

def generate(data, root, now=None):
 now = now or datetime.now(timezone.utc)
 lessons={l['id']:l for l in data['lessons']}
 records=[]
 for key,(video,title) in VIDEOS.items():
  if key=='store': continue # Original upload is unavailable; retain its lesson separately.
  related=[(lessons[lid],reason) for lid,items in RELATED.items() if lid in lessons for k,reason in items if k==key]
  assert related,key
  lesson,reason=related[0]
  topic=next((t for t,keys in GROUPS.items() if key in keys),'scams')
  clean=re.sub(r'^Day \d+:\s*','',title).split(' | ')[0]
  record=dict(key=key,video=video,title=clean,originalTitle=title,topic=topic,description=reason,lesson=lesson['title'],lessonId=lesson['id'],lessonUrl=lesson['url'],minutes=lesson['minutes'])
  if key in SIGN_SHORTS:
   record['title'] = SIGN_SHORTS[key]['catalogTitle']
  elif key == 'day31':
   record.update(title=HALLOWEEN_DISPLAY_TITLE,
                 description=HALLOWEEN_DESCRIPTION)
  if video in PUBLISHED_AT:
   record['publishedAt'] = PUBLISHED_AT[video]
  if key in RELEASES:
   record['releaseAt'] = RELEASES[key][0]
  records.append(record)

 extra = ACCOUNT_MAP_SHORT
 lesson = lessons[extra['lessonId']]
 records.append(dict(
  extra, originalTitle=extra['title'], lesson=lesson['title'], minutes=lesson['minutes'],
  lessonUrl=lesson['url'] + '#' + extra['fragment'], publishedAt=PUBLISHED_AT[extra['video']],
  thumbnailUrl=image_url(extra['video'], 342),
 ))

 def date_key(record):
  timestamp = record.get('publishedAt') or record.get('releaseAt')
  return datetime.fromisoformat(timestamp) if timestamp else datetime.min.replace(tzinfo=timezone.utc)

 records.sort(key=date_key, reverse=True)
 out=root/'dist/shorts';out.mkdir(exist_ok=True)
 (out/'catalog.json').write_text(json.dumps(records,ensure_ascii=False,indent=2))
 cards=[]
 for r in records:
  topic,label=TOPICS[r['topic']]
  thumb=r.get('thumbnailUrl', f'/assets/shorts/{r["video"]}.jpg')
  width,height=(342,608) if r.get('thumbnailUrl') else (480,360)
  image=f'<img src="{thumb}" alt="{e(COVER_ALT[r["key"]],quote=True)}" width="{width}" height="{height}" loading="lazy" decoding="async">' if (root/'dist'/thumb.lstrip('/')).is_file() else f'<span class="short-fallback" aria-hidden="true">{label}</span>'
  lesson_cta=e(r.get('lessonButton', r['lesson']))
  lesson_button=' class="button secondary"' if r.get('lessonButton') else ''
  release = ''
  if at := r.get('publishedAt'):
   date = datetime.fromisoformat(at)
   if date <= now:
    display = f'{date:%B} {date.day}, {date.year}'
    release = f'<p class="short-topic"><time datetime="{at}">{display}</time></p>'
  if not release and 'releaseAt' in r and datetime.fromisoformat(r['releaseAt']) > now:
   at, display = RELEASES[r['key']]
   release = f'<p class="short-topic">Scheduled for <time datetime="{at}">{e(display)}</time></p>'
  cards.append(f'''<article class="short-card" id="{r['key']}" data-topic="{r['topic']}" data-lesson-id="{r['lessonId']}" data-search="{e((r['title']+' '+r['originalTitle']+' '+topic+' '+r['description']+' '+r['lesson']).lower(),quote=True)}"><a class="short-image" href="https://www.youtube.com/shorts/{r['video']}" target="_blank" rel="noopener noreferrer" aria-label="YouTube Short: {e(r['title'],quote=True)} (opens a new tab)">{image}<span class="short-play" aria-hidden="true">▶</span><span class="short-platform">YOUTUBE SHORT</span></a><div class="short-copy"><p class="short-topic">{topic}</p><h2 tabindex="-1">{e(r['title'])}</h2><p class="short-description">{e(r['description'])}</p>{release}<div class="short-lesson"><span class="short-status">TRY THE LESSON · {r['minutes']} MIN</span><a href="{e(r['lessonUrl'],quote=True)}"{lesson_button}>{lesson_cta} <span aria-hidden="true">↗</span></a></div><a class="short-watch" href="https://www.youtube.com/shorts/{r['video']}" target="_blank" rel="noopener noreferrer">Watch {e(r['title'])} on YouTube <span aria-hidden="true">↗</span><span class="sr-only"> (opens a new tab)</span></a></div></article>''')
 filters=''.join(f'<button type="button" data-topic-filter="{key}" aria-pressed="false">{label}</button>' for key,(label,_) in TOPICS.items())
 page_title='Cybersecurity Shorts Library | MyCyberTutor'
 html=f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{page_title}</title><meta name="description" content="Small stories. Useful cyber habits. Browse {len(records)} MyCyberTutor Shorts about scams, passwords, privacy, devices, and networks. Follow every video with a free lesson."><link rel="canonical" href="https://mycybertutor.com/shorts/"><meta property="og:title" content="{page_title}"><meta property="og:description" content="A permanent library of cybersecurity Shorts, each paired with a free beginner lesson."><meta property="og:url" content="https://mycybertutor.com/shorts/"><meta property="og:type" content="website"><meta property="og:image" content="https://mycybertutor.com/assets/social-card.png"><link rel="icon" href="/assets/favicon.svg"><link rel="stylesheet" href="/assets/styles.css?v=shorts1"><link rel="stylesheet" href="/assets/shorts.css?v=1"><script src="/assets/content.js?v=oct22-calendar1" defer></script><script src="/assets/analytics-config.js?v=footer1" defer></script><script src="/assets/analytics.js?v=shorts1" defer></script><script src="/assets/shorts.js?v=1" defer></script></head><body class="field-shorts"><a class="skip-link" href="#main">Skip to Shorts</a><header class="short-header"><div class="container short-header-inner"><a class="brand" href="/" aria-label="MyCyberTutor home"><img src="/assets/ct-mark.svg" width="37" height="29" alt="MyCyberTutor’s interlocking C and T monogram"><span>mycyber<span class="brand-light">tutor</span><span class="brand-dot">.</span></span></a><nav aria-label="Site navigation"><a href="/lessons/">Lessons</a><a href="/games/">Games</a><a href="/#progress">My progress</a></nav></div></header><main id="main"><section class="short-hero"><div class="container short-hero-inner"><div><p class="eyebrow">SMALL STORIES. EVERYDAY CYBER SKILLS.</p><h1>The Shorts <br><em>library.</em></h1><p>Watch a Short, then try its free lesson. No account needed.</p><div class="short-stats"><span><strong>{len(records)}</strong> Shorts to explore</span><span>Free lessons<br>No account needed</span></div></div><div class="short-hero-art"><img src="/assets/leo-home.png" width="1254" height="1254" alt="Leo beside a phone, ready for another small lesson."><span>FROM A QUICK WATCH<br>TO A REAL-WORLD HABIT</span></div></div></section><div class="container"><section class="short-browser" aria-label="Browse Shorts"><div class="short-toolbar" id="short-controls" hidden><div class="short-search-area"><label for="short-search">Search Shorts<input type="search" id="short-search" placeholder="Search scams, passkeys, Wi-Fi…" maxlength="100"></label><button type="button" id="short-show-results" hidden>Go to results</button></div><div class="short-filters" role="group" aria-label="Filter by topic"><button type="button" data-topic-filter="all" aria-pressed="true">All topics</button>{filters}</div></div><div class="short-results"><p id="short-count" role="status" aria-live="polite">{len(records)} Shorts · each with a next step</p><p>Watch on YouTube. Practice here.</p></div><p id="short-empty" hidden>No Shorts match that search. <button type="button" id="short-all-matches" hidden></button> <button type="button" id="short-reset">Clear search and filters</button></p><div class="short-grid">{''.join(cards)}</div></section><section class="short-outro"><div><p class="eyebrow">READY TO TRY IT YOURSELF?</p><h2>Turn that “aha” into practice.</h2><p>Follow a packet, investigate an alert, or choose your first learning path.</p></div><a class="button primary" href="/games/">Explore the practice games →</a></section><p class="short-note">This collection grew out of Cybersecurity Awareness Month. The original videos may mention campaign days or seasonal stories; the lessons are here all year. Thumbnails are hosted here. Opening a video takes you to YouTube, where its privacy settings apply. Watching a video does not mark a lesson complete.</p></div></main><footer class="site-footer container short-footer"><p>© 2026 MyCyberTutor · <a href="https://hiser.digital/">Made by Nicholas Hiser</a></p><a href="https://www.youtube.com/@MyCyberTutor" target="_blank" rel="noopener noreferrer">Visit the YouTube channel ↗</a><button data-analytics-settings>Analytics &amp; opt-out</button></footer></body></html>'''
 (out/'index.html').write_text(html)
 return records
if __name__=='__main__':
 raw=(ROOT/'dist/assets/content.js').read_text().split('window.MYCT_DATA = ',1)[1]
 generate(json.loads(raw.rstrip().removesuffix(';')),ROOT)
