import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import vm from 'node:vm';
import { campaignAt } from '../campaign.mjs';
import worker, { handleRequest } from '../worker.mjs';
const root = new URL('../', import.meta.url);
const calendar = JSON.parse(await readFile(new URL('campaign.json', root), 'utf8'));
const featured = [
  ['2026-11-18T08:00:00-06:00', 'r_OtrUGgRlE', '/lessons/tech-warning-signs/', 'warning-signs-1', 'Featured Short · Part 1'],
  ['2026-11-19T08:00:00-06:00', 'UZKNGueFzLA', '/lessons/tech-warning-signs-2/', 'warning-signs-2', 'Featured Short · Part 2'],
  ['2026-11-19T10:52:00-06:00', 'IsvLmQ2xtss', '/lessons/passwords-and-multifactor-authentication/', 'grand-theft-account', 'Featured Short'],
  ['2026-11-20T08:00:00-06:00', '7ViraZXjt60', '/lessons/tech-warning-signs-3/', 'warning-signs-3', 'Featured Short · Part 3'],
  ['2026-11-29T20:52:16-08:00', 'GcOMeCUEi10', '/lessons/account-map/#account-map', 'business-of-one', 'Featured Short'],
];
const env = {ASSETS:{async fetch(request) {
  assert.equal(request.headers.get('If-None-Match'), null);
  const path = new URL(request.url).pathname;
  const html = await readFile(new URL('dist' + path, root), 'utf8');
  return new Response(request.method === 'HEAD' ? null : html, {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'public, max-age=86400', ETag:'old-page'}});
}}};

test('each release switches at its exact saved Central timestamp', () => {
  for (let i=1; i<calendar.entries.length; i++) {
    const entry = calendar.entries[i];
    const at = Date.parse(entry.releaseAt);
    assert.equal(campaignAt(at-1).active.day, calendar.entries[i-1].day);
    assert.equal(campaignAt(at).active.day, entry.day);
    assert.equal(campaignAt(at+1).active.videoUrl, entry.videoUrl);
  }
  assert.equal(calendar.entries.find(e=>e.day===27).releaseAt, '2026-10-27T03:06:00-05:00');
  assert.equal(calendar.entries.find(e=>e.day===30).releaseAt, '2026-10-30T02:57:00-05:00');
});

test('October ends with the evergreen library until the next scheduled Short', () => {
  const boundary = Date.parse(calendar.afterCampaign.releaseAt);
  assert.equal(campaignAt(boundary-1).active.day,31);
  assert.equal(campaignAt(boundary).active.day,null);
  assert.equal(campaignAt(boundary).active.featureId,null);
  assert.equal(campaignAt(boundary).nextAt,featured[0][0]);
  assert.throws(()=>campaignAt(NaN),TypeError);
});

test('each featured Short appears at its Studio release time with the matching thumbnail and lesson', async () => {
  const request = new Request('https://mycybertutor.com/');
  for (const [index, [date, videoId, lessonUrl, key]] of featured.entries()) {
    const time = Date.parse(date);
    const previous = campaignAt(time - 1);
    assert.equal(previous.nextAt, date);
    assert.equal(previous.active.featureId, featured[index - 1]?.[3] ?? null);
    const {active, nextAt} = campaignAt(time);
    assert.equal(active.featureId, key);
    assert.equal(nextAt, featured[index + 1]?.[0] ?? null);
    const response = await handleRequest(request, env, time);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'public, max-age=0, must-revalidate');
    const html = await response.text();
    const spotlight = html.match(/<section id="homepage-short"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(spotlight);
    assert.doesNotMatch(spotlight.split('>')[0], /\bhidden\b/);
    assert.ok(spotlight.includes('href="' + lessonUrl + '"'));
    assert.ok(spotlight.includes('href="https://www.youtube.com/shorts/' + videoId + '"'));
    assert.ok(spotlight.includes('src="/assets/shorts/home/' + videoId + '-162w-v2.webp"'));
    assert.ok(spotlight.includes('/assets/shorts/home/' + videoId + '-225w-v2.webp 225w'));
    assert.match(spotlight, /width="162" height="288"[^>]*loading="lazy"/);
    const lessonButtons = {
      'business-of-one': 'Open the account map',
      'grand-theft-account': 'Try the passwords and two-step sign-in lesson',
    };
    assert.ok(spotlight.includes(lessonButtons[key] ?? 'Try the free lesson'));
  }
  const before = await handleRequest(request, env, Date.parse(featured[0][0]) - 1);
  assert.match(await before.text(), /<section id="homepage-short"[^>]* hidden>/);
  assert.equal(campaignAt(Date.parse('2027-10-23T12:00:00Z')).active.featureId, 'business-of-one');
});

test('every scheduled homepage serves its video and lesson without browser JavaScript', async () => {
  for (const entry of [...calendar.entries,calendar.afterCampaign]) {
    const response = await handleRequest(new Request('https://mycybertutor.com/?utm_source=youtube', {headers:{'If-None-Match':'yesterday'}}),env,Date.parse(entry.releaseAt));
    assert.equal(response.status,200);
    assert.equal(response.headers.get('Cache-Control'),'public, max-age=0, must-revalidate');
    assert.equal(response.headers.get('ETag'),null);
    const html = await response.text();
    assert.ok(html.includes(entry.videoUrl));
    assert.ok(html.includes('href="'+entry.lessonUrl+'"'));
    assert.ok(html.includes('data-campaign-day="'+(entry.day??'evergreen')+'"'));
    assert.ok(html.includes('href="https://hiser.digital/">Made by Nicholas Hiser</a>'));
    assert.ok(!html.includes('data-short-release='));
  }
});

test('homepage HEAD, aliases, methods, and internal variants have safe behavior', async () => {
  const at=Date.parse('2026-10-24T08:14:00-05:00');
  const head=await handleRequest(new Request('https://mycybertutor.com/index.html',{method:'HEAD'}),env,at);
  assert.equal(head.headers.get('X-MyCT-Campaign-Day'),'24');
  assert.equal(await head.text(),'');
  assert.equal((await handleRequest(new Request('https://mycybertutor.com/',{method:'POST'}),env,at)).status,405);
  assert.equal((await handleRequest(new Request('https://mycybertutor.com/_campaign/day-30.html'),env,at)).status,404);
  assert.equal((await handleRequest(new Request('https://mycybertutor.com/api/campaign',{method:'POST'}),env,at)).status,405);
});

test('API and server homepage agree; URL parameters cannot override the schedule',async()=>{
  const at=Date.parse('2026-10-24T08:13:59-05:00');
  const response=await handleRequest(new Request('https://mycybertutor.com/api/campaign?day=31&date=2030-01-01'),env,at);
  const data=await response.json();
  assert.equal(data.active.day,23);
  assert.equal(data.nextAt,'2026-10-24T08:14:00-05:00');
  assert.equal(data.serverNow,'2026-10-24T13:13:59.000Z');
  assert.equal(response.headers.get('Cache-Control'),'no-store');
});

test('Worker receives a platform context without treating it as a clock',async()=>{
  const response=await worker.fetch(new Request('https://mycybertutor.com/api/campaign'),env,{waitUntil(){}});
  assert.equal(response.status,200);
  assert.ok(Number.isFinite(Date.parse((await response.json()).serverNow)));
});

test('existing region and opt-out policy stays intact',async()=>{
  for (const [country,gpc,expected] of [['US',null,'us-opt-out'],['US','1','opt-in'],['GB',null,'opt-in'],[null,null,'opt-in']]) {
    const headers={}; if(country)headers['CF-IPCountry']=country;if(gpc)headers['Sec-GPC']=gpc;
    const response=await handleRequest(new Request('https://mycybertutor.com/api/analytics-policy',{headers}),env);
    assert.equal((await response.json()).mode,expected);
  }
});

test('static-first hosting cannot bypass the homepage clock',async()=>{
  await assert.rejects(access(new URL('dist/client/index.html',root)),{code:'ENOENT'});
  await assert.rejects(access(new URL('dist/client/_campaign',root)),{code:'ENOENT'});
  const response=await handleRequest(new Request('https://mycybertutor.com/'),{ASSETS:{fetch:async()=>{throw new Error('Homepage must not request a static asset');}}},Date.parse('2026-10-28T15:00:00Z'));
  assert.equal(response.status,200);
  assert.match(await response.text(),/data-campaign-day="28"/);
  assert.equal(response.headers.get('Cache-Control'),'public, max-age=0, must-revalidate');
});

const clientCode = await readFile(new URL('dist/assets/campaign.js', root),'utf8');
function clientHarness(clock) {
  const hero={dataset:{campaignDay:'22'}}, field={dataset:{campaignField:'eyebrow'},textContent:'server-rendered'}, lesson={}, video={};
  const thumbnail={setAttribute(name,value){this[name]=value;},removeAttribute(name){delete this[name];}};
  const spotlight={hidden:true,querySelector:()=>thumbnail};
  const handlers={}, timers=new Map(); let id=0, calls=0;
  const document={hidden:false,getElementById:id=>id==='campaign-hero'?hero:spotlight,addEventListener:(type,fn)=>{handlers[type]=fn;},querySelectorAll:selector=>selector==='[data-campaign-field]'?[field]:selector.includes('lesson')?[lesson]:[video]};
  const context={document,window:{addEventListener:(type,fn)=>{handlers[type]=fn;}},AbortController,
    Date:class extends Date {static now(){return Date.parse('2040-01-01T00:00:00Z');}},
    setTimeout:(fn,delay)=>{timers.set(++id,{fn,delay});return id;},clearTimeout:id=>timers.delete(id),
    fetch:async(url,options)=>{calls++;assert.equal(url,'/api/campaign');assert.equal(options.cache,'no-store');if(clock.offline)throw new Error('offline');return {ok:true,json:async()=>campaignAt(clock.time)};}};
  vm.runInNewContext(clientCode,context);
  return {hero,field,lesson,video,spotlight,thumbnail,handlers,timers,document,get calls(){return calls;}};
}
const settle = () => new Promise(resolve=>setImmediate(resolve));

test('an open homepage reveals and rotates the featured Short without reloading', async () => {
  const clock = {time: Date.parse(featured[0][0]) - 1000}, h = clientHarness(clock);
  await settle();
  assert.equal(h.spotlight.hidden, true);
  for (const [date, id, lessonUrl, , eyebrow] of featured) {
    clock.time = Date.parse(date);
    await [...h.timers.values()][0].fn();
    assert.equal(h.spotlight.hidden, false);
    assert.equal(h.field.textContent, eyebrow);
    assert.equal(h.thumbnail.src, `/assets/shorts/home/${id}-162w-v2.webp`);
    assert.match(h.thumbnail.srcset, /-225w-v2\.webp 225w/);
    assert.equal(h.lesson.href, lessonUrl);
    assert.equal(h.video.href, `https://www.youtube.com/shorts/${id}`);
  }
});

test('an open homepage crosses a release using server time despite a wrong device clock',async()=>{
  const clock={time:Date.parse('2026-10-23T07:55:59-05:00')}, h=clientHarness(clock);
  await settle();
  assert.equal(h.hero.dataset.campaignDay,'22');
  assert.equal(h.timers.size,1);
  const pending=[...h.timers.values()][0];assert.equal(pending.delay,1250);
  clock.time=Date.parse('2026-10-23T07:56:00-05:00');await pending.fn();
  assert.equal(h.hero.dataset.campaignDay,'23');
  assert.match(h.field.textContent,/DAY 23/);
  assert.equal(h.lesson.href,'/lessons/data-breach-and-credit-freeze/');
  assert.equal(h.video.href,'https://www.youtube.com/shorts/w7AD6cUjRps');
});

test('returning to a background tab catches up and offline retries preserve the rendered day',async()=>{
  const clock={time:Date.parse('2026-10-22T15:00:00Z')}, h=clientHarness(clock);
  await settle();
  h.document.hidden=true;h.handlers.visibilitychange();assert.equal(h.timers.size,0);
  clock.time=Date.parse('2026-10-30T08:00:00Z');h.document.hidden=false;h.handlers.visibilitychange();await settle();
  assert.equal(h.hero.dataset.campaignDay,'30');
  const calls=h.calls;clock.offline=true;h.handlers.pageshow();await settle();
  assert.equal(h.calls,calls+1);assert.equal(h.hero.dataset.campaignDay,'30');
  assert.equal([...h.timers.values()][0].delay,60000);
});
