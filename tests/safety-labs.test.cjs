const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const {createLab}=require('../dist/assets/safety-labs.js');

test('run privacy needs both controls and the routine clue; endpoints alone are not a promise',()=>{
  const lab=createLab('location');
  lab.dispatch('photo'); assert.equal(lab.complete,false);
  lab.dispatch('endpoints'); assert.match(lab.message,/still leave clues/);
  lab.dispatch('routine','distance'); assert.equal(lab.snapshot().routine,false);
  lab.dispatch('followers'); assert.match(lab.message,/followers can still see/);
  assert.equal(lab.complete,false);
  lab.dispatch('routine','time'); assert.equal(lab.complete,true);
  lab.dispatch('followers'); assert.equal(lab.complete,false);
});

test('router changes are independent and recognize WPA2-AES as a compatible fallback',()=>{
  const lab=createLab('router');
  assert.equal(lab.snapshot().security,'wpa2');
  lab.dispatch('security','wpa2'); assert.match(lab.message,/acceptable fallback/);
  lab.dispatch('admin'); lab.dispatch('updates'); assert.equal(lab.complete,false);
  lab.dispatch('security','wep'); assert.match(lab.message,/outdated/);
  lab.dispatch('security','wpa3'); assert.equal(lab.complete,true);
  lab.dispatch('updates'); assert.equal(lab.complete,false);
});

test('both owned charging sources work and trusting a public computer is not required',()=>{
  for(const source of ['wall','bank']){
    const lab=createLab('charging');
    lab.dispatch('supply','kiosk'); assert.match(lab.message,/not proof of malware/);
    lab.dispatch('trust','allow'); assert.equal(lab.complete,false);
    lab.dispatch('supply',source); assert.equal(lab.complete,false);
    lab.dispatch('trust','decline'); assert.equal(lab.complete,true);
    lab.dispatch('supply','kiosk'); assert.equal(lab.complete,false);
  }
});

test('fake alert requires three clues and the learner chooses a trusted app after closing',()=>{
  const lab=createLab('alerts');
  lab.dispatch('close'); lab.dispatch('scan'); assert.equal(lab.snapshot().closed,false);
  lab.dispatch('call'); assert.match(lab.message,/Do not call/);
  lab.dispatch('flag','phone'); lab.dispatch('flag','timer');
  lab.dispatch('close'); assert.equal(lab.snapshot().closed,false);
  lab.dispatch('flag','pressure'); lab.dispatch('close'); assert.equal(lab.complete,false);
  lab.dispatch('scan'); assert.equal(lab.complete,true);
});

test('freeze plan covers all three bureaus; lender outcome requires them and can be replayed',()=>{
  const lab=createLab('freeze');
  lab.dispatch('plan','passwords'); assert.match(lab.message,/good idea.*overlap/);
  assert.deepEqual(lab.snapshot().plan,[]);
  for(const step of ['freeze','passwords','reports']) lab.dispatch('plan',step);
  lab.dispatch('bureau','Equifax'); lab.dispatch('bureau','Experian');
  lab.dispatch('lender'); assert.equal(lab.snapshot().tested,false);
  lab.dispatch('bureau','TransUnion'); assert.equal(lab.complete,false);
  lab.dispatch('lender'); assert.equal(lab.complete,true); assert.match(lab.message,/does not block existing-account/);
  lab.dispatch('bureau','Equifax'); assert.equal(lab.complete,false);
  lab.dispatch('lender'); assert.equal(lab.snapshot().tested,false);
});

test('exercises reset independently and reject unknown commands and out-of-scope values',()=>{
  for(const kind of ['location','router','charging','alerts','freeze','messages']){
    const lab=createLab(kind),before=lab.snapshot();
    lab.dispatch('__proto__','admin');lab.dispatch('bureau','Unknown bureau');
    assert.deepEqual(lab.snapshot(),before);
    const snapshot=lab.snapshot();snapshot.mutated=true;
    assert.equal(lab.snapshot().mutated,undefined);
    lab.dispatch('reset');assert.deepEqual(lab.snapshot(),before);assert.equal(lab.complete,false);
  }
  assert.throws(()=>createLab('unknown'));
  const one=createLab('location'),two=createLab('location');one.dispatch('endpoints');
  assert.equal(two.snapshot().hidden,false);
});

test('wrong-number practice allows a safe exit after replying and does not treat a test payout as verification',()=>{
  const lab=createLab('messages');
  lab.dispatch('first','reply');assert.match(lab.message,/does not mean your phone is hacked/);
  lab.dispatch('pitch','hobby');assert.equal(lab.snapshot().pitch,false);
  lab.dispatch('pitch','money');assert.equal(lab.snapshot().pitch,true);
  lab.dispatch('report','deposit');assert.match(lab.message,/bait for a bigger deposit/);
  assert.equal(lab.complete,false);
  lab.dispatch('first','stop');lab.dispatch('report','block');assert.equal(lab.complete,true);
  assert.match(lab.message,/does not submit a report/);
  lab.dispatch('first','unknown');assert.equal(lab.complete,true);
  lab.dispatch('reset');assert.equal(lab.complete,false);
});

test('five new lessons preserve requested titles, stable routes, recap steps, and source coverage',()=>{
  const context={window:{}};
  vm.runInNewContext(readFileSync(join(__dirname,'../dist/assets/content.js'),'utf8'),context);
  const D=context.window.MYCT_DATA;
  const rows=[
    ['essentials-15','location privacy','location-privacy-and-run-maps','run_research'],
    ['essentials-16','secure home Wi-Fi','secure-home-wifi-and-routers','router_upskill'],
    ['essentials-17','charge safely','public-charging-safety','charging_fcc'],
    ['essentials-18','fake virus alerts','fake-virus-alerts-and-tech-support-scams','tech_support_ic3'],
    ['essentials-19','freeze your credit','data-breach-and-credit-freeze','freeze_ftc_2025'],
  ];
  for(const [id,title,slug,source] of rows){
    const l=D.lessons.find(l=>l.id===id);
    assert.equal(l.title,title[0].toUpperCase()+title.slice(1));assert.equal(l.minutes,4);
    assert.equal(l.url,`/lessons/${slug}/`);assert.ok(l.sources.includes(source));
    assert.match(l.labHtml,/data-safety-lab=/);assert.equal((l.recapHtml.match(/<li>/g)||[]).length,3);
    assert.ok(l.practice);assert.ok(l.visualHtml);
  }
  const first=D.lessons.find(l=>l.id==='essentials-15');assert.match(first.videoHtml,/YhG6yqj_qcY/);
  const day21=D.lessons.find(l=>l.id==='essentials-18');
  assert.match(day21.videoHtml,/https:\/\/www.youtube.com\/shorts\/GNf-wmuoxc8/);
  assert.doesNotMatch(day21.videoHtml,/data-short-release|Short releases/);
  for(const [id,video,date] of [['essentials-16','IjSgEotKFmo','2026-10-18'],['essentials-17','EhHzOnz-4zU','2026-10-20'],['essentials-19','w7AD6cUjRps','2026-10-23']]){
    const l=D.lessons.find(l=>l.id===id);assert.ok(l.videoHtml.includes(`https://www.youtube.com/shorts/${video}`));
    const released = Date.now() >= Date.parse(date+'T23:59:59-05:00');
    if (released) assert.doesNotMatch(l.videoHtml, new RegExp(`data-short-release="${date}T`));
  }
});

test('scheduled-video notes are visible before release and clear when a returning tab reaches release time',()=>{
  let now=Date.parse('2026-10-17T12:00:00Z');
  const notes=[{dataset:{shortRelease:'2026-10-18T07:18:00-05:00'},hidden:false},
    {dataset:{shortRelease:'2026-10-23T07:56:00-05:00'},hidden:false}];
  const listeners={};
  const context={window:{},Date:class extends Date {static now(){return now;}},document:{hidden:false,
    querySelectorAll:selector=>selector==='[data-short-release]'?notes:[],
    addEventListener:(name,fn)=>{listeners[name]=fn;}}};
  vm.runInNewContext(readFileSync(join(__dirname,'../dist/assets/safety-labs.js'),'utf8'),context);
  assert.deepEqual(notes.map(n=>n.hidden),[false,false]);
  now=Date.parse('2026-10-18T12:19:00Z');listeners.visibilitychange();
  assert.deepEqual(notes.map(n=>n.hidden),[true,false]);
  now=Date.parse('2026-10-24T12:00:00Z');listeners.visibilitychange();
  assert.deepEqual(notes.map(n=>n.hidden),[true,true]);
});
