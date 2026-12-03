import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {fresh,step,diagnose,guideStep,normalize,recordProgress,LEARN} from '../dist/assets/packet-core.mjs';

const enter=()=>step(fresh(),'try');
function repairLink(){let s=enter();s=step(s,'inspect','laptop');s=step(s,'link',true);return step(s,'test');}
test('a disconnected local link prevents DNS, TLS and website traffic',()=>{
 const s=step(enter(),'test');assert.equal(s.trace.outcome,'link');assert.equal(s.trace.rows.length,1);assert.deepEqual(s.solved,[]);assert.deepEqual(s.trace.path,['laptop']);
 assert.equal(step(s,'next'),s);assert.equal(step(s,'recap'),s);
});
test('restoring the link requires a successful test for checkpoint credit',()=>{
 let s=step(enter(),'link',true);assert.deepEqual(s.solved,[]);s=step(s,'test');assert.equal(s.trace.outcome,'success');assert.deepEqual(s.solved,[0]);
 s=step(s,'inspect','laptop');s=step(s,'test');assert.deepEqual(s.solved,[0]);
 const next=step(s,'next');assert.equal(next.level,1);assert.equal(next.port,'80');assert.equal(next.link,true);assert.deepEqual(next.inspected,[]);
});
test('wrong destination port permits DNS but stops before TLS or page data',()=>{
 const s=step(step(repairLink(),'next'),'test');assert.equal(s.trace.outcome,'port');assert.equal(s.trace.rows.at(-1).node,'router');assert.equal(s.trace.rows.some(x=>x.node==='website'),false);assert.deepEqual(s.solved,[0]);
});
test('broad access can connect but is not a completed least-access repair',()=>{
 for(const rule of [{port:'all',scope:'website'},{port:'443',scope:'any'},{port:'all',scope:'any'}]){
  let s=step(repairLink(),'next');s=step(s,'inspect','router');s=step(s,'rule',rule);s=step(s,'test');assert.equal(s.trace.outcome,'broad');assert.ok(s.trace.rows.some(x=>x.title==='HTTPS response: 200 OK'));assert.deepEqual(s.solved,[0]);assert.equal(step(s,'recap'),s);
 }
});
test('two original repairs unlock DNS without marking a curriculum lesson complete',()=>{
 let s=step(repairLink(),'next');s=step(s,'inspect','router');s=step(s,'rule',{port:'443',scope:'website'});assert.deepEqual(s.solved,[0]);s=step(s,'test');assert.deepEqual(s.solved,[0,1]);assert.equal(step(s,'next').level,2);assert.equal(step(s,'recap'),s);
 const progress=recordProgress(null,'complete');assert.deepEqual(progress.completed,[]);assert.equal(progress.missions['packet-journey'],'complete');
});
test('invalid commands cannot alter firewall state or skip checkpoint order',()=>{
 const s=enter();assert.equal(step(s,'rule',{port:'22',scope:'any'}),s);assert.equal(step(s,'rule',{port:'443',scope:'arbitrary'}),s);assert.equal(step(s,'inspect','unknown'),s);assert.equal(step(s,'link','true'),s);assert.equal(step(s,'next'),s);
});
test('saved state is bounded and evidence is recalculated rather than trusted',()=>{
 const s=normalize({version:1,mode:'recap',learn:999,level:1,solved:[1],link:false,port:'evil',scope:'evil',inspected:['laptop','laptop','<script>'],trace:{outcome:'success',rows:['untrusted']},attempts:Infinity});
 assert.equal(s.mode,'learn');assert.equal(s.level,0);assert.equal(s.learn,4);assert.deepEqual(s.solved,[]);assert.deepEqual(s.inspected,['laptop']);assert.equal(s.trace,null);assert.equal(s.port,'443');assert.equal(s.attempts,0);
 const r=normalize({...enter(),version:2,trace:{outcome:'success',rows:['untrusted']}});assert.equal(r.trace.outcome,'link');assert.doesNotMatch(JSON.stringify(r),/untrusted/);
 assert.deepEqual(normalize({version:99}),fresh());
});
test('saving and replaying preserve other lesson data and never downgrade completed activity credit',()=>{
 const prior={version:1,completed:['essentials-1'],known:['card-1'],missions:{'soc-shift':'started','packet-journey':'complete'},career:{name:'preserved'}};
 const next=recordProgress(prior,'started');assert.equal(next.missions['packet-journey'],'complete');assert.equal(next.missions['soc-shift'],'started');assert.deepEqual(next.completed,prior.completed);assert.deepEqual(next.career,prior.career);assert.notEqual(next.missions,prior.missions);assert.equal(recordProgress({version:2},'started'),null);
});
test('homepage export/import includes the new milestone',()=>{
 const context=vm.createContext({window:{}});vm.runInContext(readFileSync('dist/assets/missions.js','utf8'),context);const m=context.window.MYCT_MISSIONS;
 assert.equal(m.clean({'packet-journey':'complete'})['packet-journey'],'complete');assert.equal(m.merge({'packet-journey':'complete'},{'packet-journey':'started'})['packet-journey'],'complete');assert.match(m.summary({missions:{'packet-journey':'complete'}}),/Revisit Packet Journey<\/a><span>Completed/);
});
test('guided journey resolves the address before connecting, protects then requests',()=>{
 assert.equal(LEARN[1].node,'dns');assert.equal(LEARN[2].node,'router');assert.match(LEARN[3].text,/Transport Layer Security/);assert.match(LEARN[4].text,/encrypted HTTPS request/);
 const working=diagnose({...enter(),link:true});assert.equal(working.outcome,'success');assert.deepEqual(working.rows.map(x=>x.node),['laptop','dns','router','website','laptop']);
});

function advanceToDNS(){let s=step(repairLink(),'next');s=step(s,'rule',{port:'443',scope:'website'});return step(step(s,'test'),'next');}
const network=(s,v)=>step(s,'network',{dns:s.dns,vpn:s.vpn,route:s.route,...v});
test('DNS failure stops before TCP; automatic DNS repairs the public-network case',()=>{
 let s=advanceToDNS();assert.equal(s.level,2);assert.equal(step(s,'test').trace.outcome,'dns');assert.equal(step(s,'test').trace.rows.some(r=>r.title==='TLS established'),false);
 s=network(s,{dns:'auto'});assert.deepEqual(s.solved,[0,1]);s=step(s,'test');assert.deepEqual(s.solved,[0,1,2]);
});
test('personal VPN cannot reach work; work VPN still needs company DNS',()=>{
 let s=step(step(network(advanceToDNS(),{dns:'auto'}),'test'),'next');assert.equal(s.level,3);assert.equal(step(s,'test').trace.outcome,'vpn');
 s=network(s,{vpn:'work'});assert.equal(step(s,'test').trace.outcome,'dns');s=network(s,{dns:'company'});s=step(s,'test');assert.deepEqual(s.solved,[0,1,2,3]);
 s=step(s,'next');assert.equal(s.level,4);assert.equal(step(s,'test').trace.outcome,'route');s=network(s,{route:'work'});assert.equal(step(s,'test').trace.outcome,'port');s=step(s,'rule',{port:'443',scope:'any'});assert.equal(step(s,'test').trace.outcome,'broad');s=step(s,'rule',{port:'443',scope:'website'});s=step(s,'test');assert.deepEqual(s.solved,[0,1,2,3,4]);assert.equal(step(s,'next').mode,'recap');assert.deepEqual(normalize(s).solved,s.solved);
});
test('old completion resumes at DNS, unknown settings cannot skip levels',()=>{
 const s=normalize({version:1,mode:'recap',level:1,solved:[0,1],link:true,port:'443'});assert.equal(s.level,2);assert.equal(s.mode,'try');assert.equal(s.dns,'unavailable');assert.deepEqual(s.solved,[0,1]);
 const malformed=normalize({version:2,level:4,solved:[0,1,4],vpn:'forged',dns:'forged'});assert.deepEqual(malformed.solved,[0,1]);assert.equal(malformed.level,2);assert.equal(malformed.vpn,'off');
 const changed=network(s,{mode:'recap',solved:[0,1,2,3,4]});assert.equal(changed.mode,'try');assert.deepEqual(changed.solved,[0,1]);
});

const reload = s => normalize(JSON.parse(JSON.stringify(s)));

test('checking a device before the request cannot satisfy the inspection after the result', () => {
  const explored = step(enter(), 'inspect', 'laptop');
  assert.equal(guideStep(explored).phase, 'test');
  const failed = step(explored, 'test');
  assert.deepEqual(guideStep(failed), {phase: 'inspect', node: 'laptop', setting: 'link'});
  assert.equal(guideStep(step(failed, 'inspect', 'dns')).phase, 'inspect');
  const inspected = step(failed, 'inspect', 'laptop');
  assert.equal(guideStep(reload(inspected)).phase, 'edit');
  assert.equal(guideStep(step(inspected, 'inspect', 'website')).phase, 'inspect');
  assert.equal(step(inspected, 'link', false), inspected);
});

test('editing, undoing and reloading keep evidence tied to the last actual request', () => {
  let s = step(step(enter(), 'test'), 'inspect', 'laptop');
  s = step(s, 'link', true);
  assert.equal(guideStep(s).phase, 'retest');
  assert.equal(s.trace.outcome, 'link');
  assert.deepEqual(s.solved, []);
  s = reload(step(s, 'learn'));
  s = step(s, 'try');
  assert.equal(s.link, true);
  assert.equal(s.trace.outcome, 'link');
  assert.equal(guideStep(s).phase, 'retest');
  assert.equal(guideStep(step(s, 'link', false)).phase, 'edit');
  s = step(s, 'test');
  assert.equal(guideStep(reload(s)).phase, 'verified');
  const changed = step(s, 'link', false);
  assert.equal(step(changed, 'next'), changed);
  assert.deepEqual(changed.solved, [0]);
  const next = step(s, 'next');
  assert.equal(next.trace, null);
  assert.equal(guideStep(next).phase, 'test');
});

test('an out-of-scope edit or a failed fix follows the new evidence', () => {
  const dns = step(advanceToDNS(), 'test');
  assert.deepEqual(guideStep(dns), {phase:'inspect', node:'dns', setting:'dns'});
  let s = step(dns, 'link', false);
  s = step(s, 'test');
  assert.deepEqual(guideStep(s), {phase:'inspect', node:'laptop', setting:'link'});
  s = step(step(s, 'link', true), 'test');
  assert.deepEqual(guideStep(s), guideStep(dns));
  s = step(network(s, {dns:'company'}), 'test');
  assert.equal(s.trace.outcome, 'dns');
  assert.equal(guideStep(s).phase, 'inspect');
  assert.deepEqual(s.solved, [0,1]);
});

test('the VPN and route investigations reveal each next setting after a separate test', () => {
  const publicDNS = step(network(advanceToDNS(), {dns:'auto'}), 'test');
  let s = step(step(publicDNS,'next'), 'test');
  assert.deepEqual(guideStep(s), {phase:'inspect', node:'laptop', setting:'vpn'});
  s = step(network(s,{vpn:'work',dns:'unavailable'}), 'test');
  assert.deepEqual(guideStep(s), {phase:'inspect', node:'dns', setting:'dns'});
  assert.match(s.trace.rows.at(-1).detail, /company DNS/);
  s = step(network(s,{dns:'company'}), 'test');
  s = step(step(s,'next'), 'test');
  assert.deepEqual(guideStep(s), {phase:'inspect', node:'router', setting:'route'});
  s = step(network(s,{route:'work'}), 'test');
  assert.ok(s.trace.rows.some(row => row.title === 'Private route through Work VPN'));
  assert.deepEqual(guideStep(s), {phase:'inspect', node:'router', setting:'rule'});
  s = step(step(s,'rule',{scope:'any',port:'443'}), 'test');
  assert.equal(s.trace.outcome, 'broad');
  assert.equal(guideStep(s).setting, 'rule');
  assert.deepEqual(s.solved, [0,1,2,3]);
  s = step(step(s,'rule',{scope:'website',port:'443'}), 'test');
  assert.equal(guideStep(s).phase, 'verified');
});

test('untrusted or cross-case snapshots never become evidence or grant milestones', () => {
  const tested = step(enter(),'test');
  for (const lastTest of [null, {level:0}, {...tested.lastTest,level:4}, {...tested.lastTest,link:'yes'}]) {
    const s = normalize({...tested,lastTest});
    assert.equal(s.trace,null);
    assert.equal(guideStep(s).phase,'test');
  }
  const untrusted = normalize({...tested,trace:{title:'unsafe'},selectedNode:'unsafe',
    lastTest:{...tested.lastTest,unexpected:'unsafe'}});
  assert.doesNotMatch(JSON.stringify(untrusted),/unsafe/);
  const migrated = normalize({...tested,version:1,mode:'recap',level:1,solved:[0,1]});
  assert.equal(migrated.level,2);
  assert.equal(migrated.trace,null);
  const historical = normalize({...repairLink(),version:2});
  assert.equal(guideStep(historical).phase,'verified');
  assert.equal(step(historical,'next').level,1);
});
