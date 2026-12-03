"""Career cards and readable roadmaps derived from the current curriculum."""
from html import escape as e
import re


def linklesson(l, n, track):
 return f'<a class="lesson-row" href="{l["url"]}?career={track}" data-career-context="{track}"><span class="lesson-number" data-lesson-marker="{l["id"]}">{n:02}</span><span><strong>{e(l["title"])}</strong><small>{l["minutes"]} min · <span data-career-lesson="{l["id"]}">Ready to learn</span></small></span></a>'


def emblem(t):
 label={'soc-career':'Investigate','grc-career':'Connect the evidence','iam-career':'Decide who gets access'}[t['id']]
 return f'<div class="career-emblem {t["color"]}" aria-hidden="true"><svg class="icon"><use href="#i-{t["icon"]}"/></svg><span>{label}</span></div>'


def hub(data):
 cards=[]
 for t in [p for p in data['paths'] if p.get('career')]:
  project=data['projects'][t['id']]
  cards.append(f'''<article class="career-card">{emblem(t)}<div class="career-card-content"><p class="eyebrow">{e(t['label'])}</p><h3>{e(t['name'])}</h3><p>{e(t['description'])}</p><p class="career-fit">{e(t['fit'])}</p><div class="career-work-sample"><span>YOUR WORK SAMPLE</span><strong>{e(project['title'])}</strong></div><p class="career-meta">{sum(l['path']==t['id'] for l in data['lessons'])} lessons · {len(data['exercises'][t['id']])} exercises · 1 project</p><p class="career-status" data-career-status="{t['id']}">Start with {len(data['foundation'])} shared foundation lessons</p><a class="button secondary" href="/careers/{t['slug']}/">Explore {e(t['name'])}</a></div></article>''')
 return f'''<section id="careers" class="career-section section-pad"><div class="container"><div class="section-heading"><div><p class="eyebrow">FROM CURIOUS TO CAREER-FOCUSED</p><h2>Find work you want to learn.</h2><p>Three career tracks for U.S. beginners and career changers. Explore a role, practice its decisions, and build a work sample.</p></div></div><div class="career-grid">{''.join(cards)}</div><div class="career-foundation"><strong>A shared starting point.</strong><p>{len(data['foundation'])} foundation lessons cover security goals, identity, phishing, DNS, HTTPS, and least privilege. Your completed lessons count across all three tracks.</p><a class="inline-link" href="/careers/soc-analyst/#foundation">See the foundation</a></div><p class="dialog-note">These introductory tracks support further practice and career exploration. Completion is a learning milestone, not a professional credential or a guarantee of employment.</p></div></section>'''


def generate_career_pages(data,root,before,after):
 urls=[]
 by_id={l['id']:l for l in data['lessons']}
 for t in [p for p in data['paths'] if p.get('career')]:
  id=t['id'];url=f'/careers/{t["slug"]}/';urls.append(url)
  foundation=[by_id[k] for k in data['foundation']]
  curriculum=[l for l in data['lessons'] if l['path']==id]
  head=re.sub(r'<title>.*?</title>',f'<title>{e(t["name"])} career track | MyCyberTutor</title>',before)
  for attr,key,value in [('name','description',t['description']),('property','og:title',t['name']+' career track | MyCyberTutor'),('property','og:description',t['description']),('property','og:url','https://mycybertutor.com'+url)]:
   head=re.sub(rf'(<meta {attr}="{key}" content=")[^"]*(">)',lambda m:m[1]+e(value,quote=True)+m[2],head)
  head=re.sub(r'<link rel="canonical" href="[^"]+">',f'<link rel="canonical" href="https://mycybertutor.com{url}">',head)
  head=re.sub(r'[ \t]*<noscript>.*?</noscript>[ \t]*', '', head, flags=re.S)
  head=head.replace('<body>',f'<body data-career="{id}">')
  tail=re.sub(r'[ \t]*<noscript>.*?</noscript>[ \t]*', '', after, flags=re.S)
  exercises=''.join(f'<li><button class="button secondary" data-career-action="exercise" data-id="{x["id"]}">{e(x["title"])}</button><span data-exercise-status="{x["id"]}">3 guided decisions</span></li>' for x in data['exercises'][id])
  project=data['projects'][id]
  fmin=sum(l['minutes'] for l in foundation);cmin=sum(l['minutes'] for l in curriculum)
  time_range=f'{(fmin+cmin+60)//60}–{(fmin+cmin+90+59)//60}'
  phases=[('foundation','Foundation',len(foundation),f'{fmin} min of lessons'),('track-lessons','Career lessons',len(curriculum),f'{cmin} min of lessons'),('exercises','Guided exercises',len(data['exercises'][id]),'About 15–30 min'),('project','Work sample',1,'About 45–60 min')]
  roadmap=''.join(f'<li data-roadmap-step="{id}:{anchor}"><a href="#{anchor}"><span class="roadmap-number">{n:02}</span><span><strong>{label}</strong> <small>{timing}</small></span> <span class="roadmap-state" data-roadmap-count="{id}:{anchor}">{total} {"step" if total == 1 else "steps"}</span></a></li>' for n,(anchor,label,total,timing) in enumerate(phases,1))
  main=f'''<main id="main" class="career-page"><div class="career-masthead"><nav class="container breadcrumb" aria-label="Breadcrumb"><a href="/#careers">Career tracks</a><span aria-hidden="true">/</span><span>{e(t['name'])}</span></nav>
<div class="container career-page-header"><div><p class="eyebrow">BEGINNER CAREER TRACK · U.S. FOCUS</p><h1>{e(t['name'])}</h1><p class="dialog-lead">{e(t['description'])}</p><p>{e(t['fit'])}</p><p class="track-time">About {time_range} hours, one small step at a time.</p><p class="career-status" data-career-status="{id}" aria-live="polite"></p><a class="button primary" data-career-next="{id}" href="{foundation[0]['url']}?career={id}">Start the foundation</a><a class="button text-button" href="#project">Preview your work sample</a></div><aside class="career-project-preview">{emblem(t)}<p class="eyebrow">WHAT YOU’LL BUILD</p><h2>A portfolio work sample</h2><p>{e(t['outcome'])}</p><span class="pill">A fictional case · Your reasoning</span></aside></div></div>
<div class="container career-page-content"><section class="career-roadmap" aria-labelledby="roadmap-heading"><div><p class="eyebrow">YOUR ROUTE</p><h2 id="roadmap-heading">Four stages. A useful work sample.</h2><p>{fmin+cmin} minutes of lessons, plus exercises and project time. Estimates are a guide; take the time you need.</p></div><ol>{roadmap}</ol></section>
<div class="career-page-grid"><div><section id="foundation" class="career-stage"><p class="eyebrow">01 · SHARED FOUNDATION</p><h2>Start with what connects everything.</h2><p>Complete these once for all three tracks. Already comfortable? Revisit the check-ins or explore a career lesson now.</p><div class="lesson-list">{''.join(linklesson(l,n,id) for n,l in enumerate(foundation,1))}</div></section><section id="track-lessons" class="career-stage"><p class="eyebrow">02 · THE ROLE IN PRACTICE</p><h2>Build the skills, step by step.</h2><div class="lesson-list">{''.join(linklesson(l,n,id) for n,l in enumerate(curriculum,1))}</div></section><section id="exercises" class="career-stage"><p class="eyebrow">03 · GUIDED EXERCISES</p><h2>Make a decision. Explain why.</h2><p>Each fictional case has three decisions with feedback. Correct each step to record the exercise as complete.</p><ul class="career-exercises">{exercises}</ul></section><section id="project" class="career-stage"><p class="eyebrow">04 · YOUR PORTFOLIO PROJECT</p><h2>{e(project['title'])}</h2><p>{e(project['brief'])}</p><details class="review-row"><summary>Read the case evidence</summary><p>{e(project['evidence'])}</p></details><p>Write five short sections, compare your work with the review checklist, and download your work sample. Drafts save in this browser and are included in your progress backup.</p><button class="button primary" data-career-action="project" data-id="{id}">Open my project</button><p class="career-status" data-project-status="{id}">Not started</p></section><section class="career-stage"><p class="eyebrow">KEEP BUILDING EXPERIENCE</p><h2>Take your practice further.</h2><p>{e(t['next'])}</p><p>Use only authorized training environments. You can explore entry certifications such as Security+ or ISC2 CC alongside hands-on practice; this track is not official exam preparation.</p></section></div><aside class="career-outline"><strong>Your route</strong><a href="#foundation">{len(foundation)} foundation lessons</a><a href="#track-lessons">{len(curriculum)} career lessons</a><a href="#exercises">{len(data['exercises'][id])} guided exercises</a><a href="#project">1 work sample</a><button class="inline-link" data-action="progress">My saved progress</button><details class="career-role-note"><summary>About the role</summary><h3>Job titles to explore</h3><ul>{''.join('<li>'+e(r)+'</li>' for r in t['roles'])}</ul><h3>Before you apply</h3><p>{e(t['reality'])}</p><p>Requirements vary by employer. This track is introductory preparation, not a job qualification on its own.</p></details><a href="/#careers">Explore another career</a></aside></div><noscript><p>Lessons and project briefs are readable here. Enable JavaScript for exercises, project editing, check-ins, and saved progress.</p></noscript></div></main>'''
  html=head+main+tail
  html=re.sub(r'((?:src|href)=")assets/',r'\1/assets/',html)
  for fragment in ['', 'paths','practice','resources','about','careers']:
   html=html.replace(f'href="#{fragment}"',f'href="/#{fragment}"')
  dest=root/'dist'/url.strip('/')/'index.html';dest.parent.mkdir(parents=True,exist_ok=True);dest.write_text(html)
 return urls
