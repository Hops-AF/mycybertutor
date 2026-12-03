const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const C=require('../dist/assets/soc-desk-core.js');
const clone=value=>JSON.parse(JSON.stringify(value));

// Different hosts, outcomes and sources are intentional: a broad substring
// match must not stand in for a fielded query or a supported case artifact.
function level(id){return {
 id,caseId:`CASE-${id}`,title:`Assignment ${id}`,time:'13:00:00',targetAlert:'assigned',
 alerts:[{id:'assigned'},{id:'unrelated'}],
 evidence:[
  {id:'identity',label:'Identity activity',source:'Identity',time:'13:01:00',summary:'Accepted session.'},
  {id:'authorization',label:'Scoped authorization',source:'Runbook',time:'13:02:00',summary:'Only HB-LAP-044.'},
  {id:'callback',label:'Verified owner callback',source:'Casework',time:'13:03:00',summary:'Owner denied the sign-in.'},
  {id:'pending',label:'Action queued',source:'Endpoint',time:'13:04:00',summary:'Request pending.'},
  {id:'verified',label:'Verified device state',source:'Endpoint',time:'13:05:00',summary:'Isolation verified.'},
  ...Array.from({length:7},(_,i)=>({id:`extra-${i}`,label:`Context ${i}`,source:'Inventory',time:'12:00:00',summary:'Additional context.'}))
 ],
 gatedRecords:{callback:'call-owner',pending:'isolate',verified:'verify'},
 events:[
  {id:'accepted',time:'13:01:00',source:'Identity',event:'Sign-in accepted',user:'alex',host:'HB-LAP-044',ip:'198.51.100.7',outcome:'Accepted',evidenceId:'identity',detail:'Accepted session for Alex.'},
  {id:'denied',time:'13:00:00',source:'Identity',event:'Sign-in denied',user:'alexander',host:'HB-LAP-0440',ip:'198.51.100.70',outcome:'Denied',evidenceId:'identity',detail:'A denied attempt mentioning alex and HB-LAP-044.'},
  {id:'other-host',time:'13:00:30',source:'Endpoint',event:'Process started',user:'alex',host:'HB-LAP-099',file:'report.pdf',evidenceId:'authorization',detail:'Unrelated device event.'},
  {id:'permission',time:'13:02:00',source:'Casework',event:'Approval recorded',ticket:'CHG-17',host:'HB-LAP-044',evidenceId:'authorization',detail:'Approved response target.'},
  {id:'owner-denial',time:'13:03:00',source:'Casework',event:'Owner callback',user:'alex',evidenceId:'callback',detail:'Denies the accepted session.'},
  {id:'queued',time:'13:04:00',source:'Endpoint',event:'Isolation queued',host:'HB-LAP-044',outcome:'Pending',evidenceId:'pending',detail:'Request is queued, not confirmed.'},
  {id:'isolation',time:'13:05:00',source:'Endpoint',event:'Isolation verified',host:'HB-LAP-044',outcome:'Verified',evidenceId:'verified',detail:'The requested target reports isolated.'}
 ],
 tools:[
  {id:'call-owner',label:'Call verified owner',requiresRecords:['identity'],at:'13:03:00',reveals:['callback'],message:'The verified owner denies the sign-in.'},
  {id:'isolate',label:'Request scoped isolation',requiresRecords:['authorization','callback'],requiresTools:['call-owner'],target:'HB-LAP-044',at:'13:04:00',reveals:['pending'],message:'Isolation requested. The state is pending.'},
  {id:'verify',label:'Check isolation receipt',requiresRecords:['pending'],requiresTools:['isolate'],target:'HB-LAP-044',at:'13:05:00',reveals:['verified'],message:'HB-LAP-044 isolation is verified.'}
 ],
 completion:{records:['identity','callback','verified'],timeline:['accepted','owner-denial','isolation'],tools:['call-owner','isolate','verify'],priority:'high',disposition:'contained',owner:'Morgan',noteFields:['summary','unknowns','nextSteps']},
 successReceipt:'Morgan acknowledged the scoped case and remaining investigation.',handoffModel:'Reference: findings, limits, scoped action, owner and next check.'
};}
const fixture={levels:Array.from({length:5},(_,i)=>level(`case-${i+1}`))};
const ids=rows=>rows.map(e=>e.id);
const current=s=>s.cases[fixture.levels[0].id];
function claim(s,d,l){assert.equal(C.claim(s,d,l.id,l.targetAlert).ok,true);}
function revealAll(s,d,l){
 for(const tool of l.tools){
  for(const e of C.availableRecords(s,d,l.id))assert.equal(C.openRecord(s,d,l.id,e.id),true);
  const result=C.execute(s,d,l.id,tool.id,{target:tool.target});assert.equal(result.ok,true,`${l.id}: ${tool.id}: ${result.message}`);
 }
}
function prepare(s,d,l){
 claim(s,d,l);revealAll(s,d,l);
 for(const id of l.completion.records){assert.equal(C.openRecord(s,d,l.id,id),true);assert.equal(C.togglePin(s,d,l.id,id),true);}
 for(const id of l.completion.timeline){assert.equal(C.openEvent(s,d,l.id,id),true);assert.equal(C.toggleTimeline(s,d,l.id,id),true);}
 const event=l.completion.timeline[0]||l.events.find(e=>l.completion.records.includes(e.evidenceId)).id;
 assert.equal(C.search(s,d,l.id,`id:${event}`).ok,true);
 if(l.completion.priority)assert.equal(C.setField(s,d,l.id,'priority',l.completion.priority),true);
 for(const field of ['disposition','owner'])assert.equal(C.setField(s,d,l.id,field,l.completion[field]),true);
 for(const field of l.completion.noteFields)assert.equal(C.setField(s,d,l.id,field,`${field}: learner-authored observation in ordinary words.`),true);
 assert.equal(C.setField(s,d,l.id,'reviewed',true),true);
}
function complete(s,d,l){prepare(s,d,l);const result=C.submitCase(s,d,l.id);assert.equal(result.ok,true,JSON.stringify(result));return result;}

test('fielded searches use exact values, quoted phrases and AND without unrelated substring matches',()=>{
 const s=C.create(fixture),id=fixture.levels[0].id;
 assert.deepEqual(ids(C.queryEvents(s,fixture,id,'user:alex AND host:HB-LAP-044').events),['accepted']);
 assert.deepEqual(ids(C.queryEvents(s,fixture,id,'USER:"ALEX" host:"hb-lap-044"').events),['accepted']);
 assert.deepEqual(ids(C.queryEvents(s,fixture,id,'event:"Process started"').events),['other-host']);
 assert.deepEqual(ids(C.queryEvents(s,fixture,id,'ip:198.51.100.7').events),['accepted']);
 assert.deepEqual(ids(C.queryEvents(s,fixture,id,'host:HB-LAP-044*').events),['denied','accepted','permission']);
 assert.deepEqual(ids(C.queryEvents(s,fixture,id,'"denied attempt"').events),['denied']);
 assert.deepEqual(ids(C.queryEvents(s,fixture,id,'user:alex','Endpoint').events),['other-host']);
 assert.deepEqual(ids(C.queryEvents(s,fixture,id,'user:alex outcome:Denied').events),[]);
 assert.deepEqual(ids(C.queryEvents(s,fixture,id,'after:13:01 before:13:02:00').events),['accepted','permission']);
 assert.deepEqual(ids(C.queryEvents(s,fixture,id,'time:13:01').events),['accepted']);
 assert.deepEqual(ids(C.queryEvents(s,fixture,id,'evidenceId:authorization').events),['other-host','permission']);
 const before=clone(s);C.queryEvents(s,fixture,id,'alex');assert.deepEqual(s,before,'preview searches must be pure');
});

test('invalid and unsupported queries return explicit errors and no misleading results',()=>{
 const s=C.create(fixture),id=fixture.levels[0].id;
 for(const q of ['user:','event:"Process started','event:Pro"cess"','AND user:alex','user:alex AND','user:alex AND AND host:HB-LAP-044','user:alex OR user:alexander','NOT alex','user:alex | all','unknown:alex','after:25:00','before:13:60','time:13:00:99','after:noon','x'.repeat(301),null,42]){
  const result=C.queryEvents(s,fixture,id,q);assert.equal(result.ok,false,JSON.stringify(q));assert.ok(result.error);assert.deepEqual(result.events,[]);
 }
 assert.equal(C.parseQuery('a '.repeat(25)).ok,false);
 assert.deepEqual(C.parseQuery(''),{ok:true,terms:[]});
 assert.deepEqual(C.parseQuery('event:"Wait AND observe"'),{ok:true,terms:[{field:'event',value:'wait and observe'}]});
 const before=clone(s);C.search(s,fixture,id,'user:');assert.deepEqual(s,before,'invalid searches must not pollute the activity trail');
});

test('search history is bounded and retains distinct queries and source filters',()=>{
 const s=C.create(fixture),id=fixture.levels[0].id;
 for(let i=0;i<30;i++)assert.equal(C.search(s,fixture,id,`id:missing-${i}`).ok,true);
 assert.equal(current(s).queries.length,20);assert.equal(current(s).queries[0].query,'id:missing-10');
 C.search(s,fixture,id,'user:alex');C.search(s,fixture,id,'user:alex','Endpoint');C.search(s,fixture,id,'user:alex');
 assert.equal(current(s).queries.filter(q=>q.query==='user:alex').length,2);
 assert.deepEqual(current(s).queries.at(-1).matched,['other-host','accepted']);
});

test('only the assigned alert can be claimed, and future cases remain unavailable',()=>{
 const s=C.create(fixture),l=fixture.levels[0],before=clone(s);
 assert.equal(C.claim(s,fixture,l.id,'unrelated').ok,false);assert.equal(C.claim(s,fixture,l.id,'missing').ok,false);assert.deepEqual(s,before);
 assert.equal(C.setField(s,fixture,l.id,'owner','Morgan'),false);assert.equal(C.execute(s,fixture,l.id,'call-owner').ok,false);
 for(const id of ['case-2','missing','__proto__','constructor']){
  assert.equal(C.claim(s,fixture,id,'assigned').ok,false);assert.equal(C.openRecord(s,fixture,id,'identity'),false);assert.equal(C.openEvent(s,fixture,id,'accepted'),false);
  assert.equal(C.execute(s,fixture,id,'call-owner').ok,false);assert.equal(C.submitCase(s,fixture,id).ok,false);
  assert.deepEqual(C.availableEvents(s,fixture,id),[]);assert.deepEqual(C.availableRecords(s,fixture,id),[]);
 }
 for(const i of [-1,0.5,5,Infinity,'1'])assert.equal(C.accessible(s,i),false);
 claim(s,fixture,l);assert.equal(current(s).claimed,'assigned');assert.deepEqual(fixture.levels.map((_,i)=>C.accessible(s,i)),[true,false,false,false,false]);
});

test('evidence must be opened before attachment and pins are unique and bounded',()=>{
 const s=C.create(fixture),l=fixture.levels[0];
 C.openRecord(s,fixture,l.id,'identity');assert.equal(C.togglePin(s,fixture,l.id,'identity'),false,'unclaimed case cannot collect artifacts');
 claim(s,fixture,l);assert.equal(C.togglePin(s,fixture,l.id,'authorization'),false);assert.equal(C.openRecord(s,fixture,l.id,'made-up'),false);
 assert.equal(C.openRecord(s,fixture,l.id,'identity'),true);assert.deepEqual(current(s).opened,['identity']);
 for(const e of C.availableRecords(s,fixture,l.id))C.openRecord(s,fixture,l.id,e.id);
 const visible=C.availableRecords(s,fixture,l.id);for(const e of visible.slice(0,8))assert.equal(C.togglePin(s,fixture,l.id,e.id),true);
 assert.equal(current(s).pinned.length,8);assert.equal(C.togglePin(s,fixture,l.id,visible[8].id),false);
 assert.equal(C.togglePin(s,fixture,l.id,'identity'),true);assert.equal(C.togglePin(s,fixture,l.id,visible[8].id),true);
});

test('callback, queued actions and verified outcomes stay hidden until their tools produce them',()=>{
 const s=C.create(fixture),l=fixture.levels[0];claim(s,fixture,l);
 for(const id of ['callback','pending','verified']){assert.equal(ids(C.availableRecords(s,fixture,l.id)).includes(id),false);assert.equal(C.openRecord(s,fixture,l.id,id),false);assert.equal(C.togglePin(s,fixture,l.id,id),false);}
 for(const id of ['owner-denial','queued','isolation']){assert.equal(ids(C.availableEvents(s,fixture,l.id)).includes(id),false);assert.equal(C.openEvent(s,fixture,l.id,id),false);assert.equal(C.toggleTimeline(s,fixture,l.id,id),false);assert.deepEqual(C.queryEvents(s,fixture,l.id,`id:${id}`).events,[]);}
 assert.equal(C.execute(s,fixture,l.id,'call-owner').ok,false);
 C.openRecord(s,fixture,l.id,'identity');assert.equal(C.execute(s,fixture,l.id,'call-owner').ok,true);
 assert.ok(ids(C.availableRecords(s,fixture,l.id)).includes('callback'));assert.ok(ids(C.availableEvents(s,fixture,l.id)).includes('owner-denial'));
 assert.equal(ids(C.availableRecords(s,fixture,l.id)).includes('pending'),false);assert.equal(ids(C.availableRecords(s,fixture,l.id)).includes('verified'),false);
});

test('a timeline only contains opened real events and is ordered by event time',()=>{
 const s=C.create(fixture),l=fixture.levels[0];claim(s,fixture,l);
 assert.equal(C.toggleTimeline(s,fixture,l.id,'accepted'),false);assert.equal(C.openEvent(s,fixture,l.id,'invented-event'),false);
 for(const id of ['permission','accepted','denied']){assert.equal(C.openEvent(s,fixture,l.id,id),true);assert.equal(C.toggleTimeline(s,fixture,l.id,id),true);}
 assert.deepEqual(current(s).timeline,['denied','accepted','permission']);assert.equal(C.toggleTimeline(s,fixture,l.id,'accepted'),true);assert.deepEqual(current(s).timeline,['denied','permission']);
});

test('verification requires the preceding request, supporting records and the scoped response target',()=>{
 const s=C.create(fixture),l=fixture.levels[0];claim(s,fixture,l);
 C.openRecord(s,fixture,l.id,'identity');C.openRecord(s,fixture,l.id,'authorization');C.execute(s,fixture,l.id,'call-owner');C.openRecord(s,fixture,l.id,'callback');
 assert.equal(C.execute(s,fixture,l.id,'verify',{target:'HB-LAP-044'}).ok,false);
 const before=clone(current(s));
 for(const target of [undefined,'HB-LAP-099','all endpoints','HB-LAP-0440'])assert.equal(C.execute(s,fixture,l.id,'isolate',{target}).ok,false);
 assert.deepEqual(current(s),before);
 assert.equal(C.execute(s,fixture,l.id,'isolate',{target:' hb-lap-044 '}).ok,true);assert.equal(current(s).toolTargets.isolate,'HB-LAP-044');
 assert.equal(current(s).tools.includes('verify'),false);assert.equal(ids(C.availableRecords(s,fixture,l.id)).includes('verified'),false);
 assert.equal(C.execute(s,fixture,l.id,'verify',{target:'HB-LAP-044'}).ok,false,'pending receipt must be reviewed');
 C.openRecord(s,fixture,l.id,'pending');assert.equal(C.execute(s,fixture,l.id,'verify',{target:'HB-LAP-099'}).ok,false);
 assert.equal(C.execute(s,fixture,l.id,'verify',{target:'HB-LAP-044'}).ok,true);assert.ok(ids(C.availableRecords(s,fixture,l.id)).includes('verified'));
 const after=clone(current(s));assert.equal(C.execute(s,fixture,l.id,'verify',{target:'HB-LAP-044'}).ok,true);assert.deepEqual(current(s),after,'checking a completed tool twice must not duplicate receipts');
});

test('case submission requires relevant search, artifacts, classification and self-reviewed writing',()=>{
 const s=C.create(fixture),l=fixture.levels[0];prepare(s,fixture,l);
 const ready=clone(s);
 const mutations=[
  c=>{c.claimed=null;},c=>{c.queries=[];},c=>{c.pinned=c.pinned.filter(id=>id!=='callback');},c=>{c.timeline=c.timeline.filter(id=>id!=='accepted');},
  c=>{c.tools=c.tools.filter(id=>id!=='verify');},c=>{c.fields.priority='low';},c=>{c.fields.disposition='expected';},c=>{c.fields.owner='You';},
  c=>{c.fields.summary=' \n ';},c=>{c.fields.unknowns='';},c=>{c.fields.nextSteps='';},c=>{c.fields.reviewed=false;}
 ];
 for(const mutate of mutations){const broken=clone(ready);mutate(broken.cases[l.id]);const result=C.submitCase(broken,fixture,l.id);assert.equal(result.ok,false);assert.ok(result.missing.length);assert.equal(broken.cases[l.id].completed,false);}
 const unrelated=clone(ready);unrelated.cases[l.id].queries=[];C.search(unrelated,fixture,l.id,'id:other-host');
 assert.equal(C.requirements(unrelated,fixture,l.id).find(r=>r.id==='search').done,false,'a focused but unrelated event is not enough');
 const broad=clone(ready);broad.cases[l.id].queries=[];C.search(broad,fixture,l.id,'');assert.equal(C.requirements(broad,fixture,l.id).find(r=>r.id==='search').done,false);
 assert.equal(C.submitCase(s,fixture,l.id).ok,true);assert.equal(C.accessible(s,1),true);
});

test('writing is self-reviewed rather than keyword-graded and any edit clears that review',()=>{
 const s=C.create(fixture),l=fixture.levels[0];prepare(s,fixture,l);
 assert.equal(C.setField(s,fixture,l.id,'summary','I checked the supplied records and documented the limits.'),true);assert.equal(current(s).fields.reviewed,false);
 C.setField(s,fixture,l.id,'reviewed',true);assert.equal(C.submitCase(s,fixture,l.id).ok,true,'no secret vocabulary should be required');
 const t=C.create(fixture);prepare(t,fixture,l);C.toggleTimeline(t,fixture,l.id,'accepted');assert.equal(current(t).fields.reviewed,false);
 C.setField(t,fixture,l.id,'reviewed',true);C.togglePin(t,fixture,l.id,'identity');assert.equal(current(t).fields.reviewed,false);
 assert.equal(C.setField(t,fixture,l.id,'score',100),false);assert.equal(C.setField(t,fixture,l.id,'owner','Unknown Person'),false);
});

test('submitted cases are read-only, including later searches and evidence views',()=>{
 const s=C.create(fixture),l=fixture.levels[0];complete(s,fixture,l);const before=clone(current(s));
 C.search(s,fixture,l.id,'user:alex');C.openRecord(s,fixture,l.id,'extra-0');C.openEvent(s,fixture,l.id,'denied');
 assert.equal(C.togglePin(s,fixture,l.id,'identity'),false);assert.equal(C.toggleTimeline(s,fixture,l.id,'accepted'),false);assert.equal(C.setField(s,fixture,l.id,'summary','replacement'),false);assert.equal(C.execute(s,fixture,l.id,'verify',{target:'HB-LAP-044'}).ok,false);
 assert.deepEqual(current(s),before);
});

test('partial and completed states survive restore without fabricated searches, tools or outcomes',()=>{
 const s=C.create(fixture),l=fixture.levels[0];claim(s,fixture,l);C.openRecord(s,fixture,l.id,'identity');C.execute(s,fixture,l.id,'call-owner');C.openRecord(s,fixture,l.id,'callback');C.togglePin(s,fixture,l.id,'callback');C.search(s,fixture,l.id,'user:alex');C.setField(s,fixture,l.id,'summary','A private, partial analyst note.');
 const restored=C.restore(clone(s),fixture),r=current(restored);
 for(const key of ['claimed','opened','pinned','seenEvents','timeline','queries','tools','toolTargets','fields','completed'])assert.deepEqual(r[key],current(s)[key],key);
 assert.equal(r.tools.includes('isolate'),false);assert.equal(ids(C.availableRecords(restored,fixture,l.id)).includes('verified'),false);assert.equal(restored.active,0);
 const done=C.create(fixture);for(const item of fixture.levels)complete(done,fixture,item);done.active=4;done.showResults=true;
 const full=C.restore(clone(done),fixture);assert.deepEqual(C.totals(full,fixture),C.totals(done,fixture));assert.equal(full.showResults,true);assert.equal(full.active,4);
});

test('the bounded case activity trail survives reload while fabricated response receipts are rejected',()=>{
 const s=C.create(fixture),l=fixture.levels[0];prepare(s,fixture,l);
 assert.ok(current(s).activity.some(a=>a.kind==='search'));assert.ok(current(s).activity.some(a=>a.kind==='evidence'));assert.ok(current(s).activity.some(a=>a.kind==='timeline'));assert.ok(current(s).activity.some(a=>a.kind==='case'));
 const restored=C.restore(clone(s),fixture);assert.deepEqual(current(restored).activity,current(s).activity,'reload should retain the actual investigation activity, not only tool receipts');
 C.submitCase(s,fixture,l.id);assert.deepEqual(current(C.restore(clone(s),fixture)).activity,current(s).activity,'submitted activity should also survive');
 const long=C.create(fixture);claim(long,fixture,l);for(let i=0;i<100;i++)C.search(long,fixture,l.id,`id:missing-${i}`);
 assert.equal(current(long).activity.length,80);const roundtrip=C.restore(clone(long),fixture);assert.equal(current(roundtrip).activity.length,80);assert.deepEqual(current(roundtrip).activity,current(long).activity);
 const corrupted=clone(long);corrupted.cases[l.id].activity.push({kind:'response',message:'All endpoints isolated without authorization.',time:'13:00:00'});
 assert.doesNotMatch(JSON.stringify(current(C.restore(corrupted,fixture)).activity),/All endpoints isolated/);
});

test('restore rejects unsupported tool receipts, forged targets and hidden artifacts',()=>{
 const s=C.create(fixture),l=fixture.levels[0];prepare(s,fixture,l);s.cases[l.id].completed=true;
 for(const mutate of [
  c=>{c.toolTargets.verify='HB-LAP-099';},c=>{delete c.toolTargets.isolate;},c=>{c.tools=c.tools.filter(id=>id!=='isolate');},
  c=>{c.opened=c.opened.filter(id=>id!=='authorization');},c=>{c.claimed='unrelated';}
 ]){
  const broken=clone(s);mutate(broken.cases[l.id]);broken.cases[l.id].activity=[{kind:'response',message:'Entire organization is clean.',time:'13:05:00'}];
  const restored=C.restore(broken,fixture),c=restored.cases[l.id];assert.equal(c.tools.includes('verify'),false);assert.equal(c.completed,false);assert.equal(c.pinned.includes('verified'),false);assert.equal(c.timeline.includes('isolation'),false);assert.doesNotMatch(JSON.stringify(c.activity),/Entire organization/);assert.equal(C.accessible(restored,1),false);
 }
 const fake=C.create(fixture);fake.cases[l.id].tools=['verify'];fake.cases[l.id].opened=['verified'];fake.cases[l.id].pinned=['verified'];fake.cases[l.id].seenEvents=['isolation'];fake.cases[l.id].timeline=['isolation'];fake.cases[l.id].completed=true;
 const recovered=C.restore(fake,fixture);assert.deepEqual(current(recovered).tools,[]);assert.deepEqual(current(recovered).opened,[]);assert.deepEqual(current(recovered).timeline,[]);assert.equal(current(recovered).completed,false);
});

test('malformed and out-of-order saves keep bounded writing without unlocking later assignments',()=>{
 for(const raw of [null,undefined,12,'bad',[],{}, {version:1},{version:2,cases:null}]){const s=C.restore(raw,fixture);assert.equal(C.totals(s,fixture).completed,0);assert.equal(s.active,0);assert.equal(s.showResults,false);}
 const s=C.create(fixture);for(const l of fixture.levels)complete(s,fixture,l);s.active=4;s.showResults=true;s.cases['case-1']=C.create(fixture).cases['case-1'];s.cases['case-2'].fields.summary='x'.repeat(2300);
 const recovered=C.restore(s,fixture);assert.equal(C.totals(recovered,fixture).completed,0);assert.equal(recovered.active,0);assert.equal(recovered.showResults,false);assert.equal(recovered.cases['case-2'].fields.summary.length,2000);assert.deepEqual(recovered.cases['case-2'].tools,[]);assert.equal(recovered.cases['case-2'].claimed,null);
});

test('legacy migration keeps valid notes but grants no new completion or response artifacts',()=>{
 const legacy={version:1,started:true,active:4,showResults:true,cases:Object.fromEntries(fixture.levels.map(l=>[l.id,{note:'Earlier learner note.',opened:['identity','callback','made-up'],pinned:['identity'],passed:{a:true},completed:true}]))};
 const migrated=C.migrateLegacy(legacy,fixture);assert.equal(migrated.version,2);assert.equal(migrated.legacyImported,true);assert.equal(migrated.active,0);assert.equal(migrated.showResults,false);
 for(const c of Object.values(migrated.cases)){assert.equal(c.fields.summary,'Earlier learner note.');assert.deepEqual(c.opened,['identity']);assert.equal(c.completed,false);assert.equal(c.claimed,null);assert.deepEqual(c.pinned,[]);assert.deepEqual(c.tools,[]);assert.equal(c.fields.reviewed,false);}
 const p={version:1,completed:['essentials-1'],careers:{plan:'private draft'},missions:{'soc-shift':'complete','data-rescue':'complete'}};const before=clone(p),next=C.recordProgress(p,'started');assert.deepEqual(p,before);assert.deepEqual(next,p);assert.equal(C.recordProgress(next,'invalid').missions['soc-shift'],'complete');
});

test('the explicit text export includes the work trail and private writing without placeholders',()=>{
 const s=C.create(fixture),l=fixture.levels[0];prepare(s,fixture,l);C.setField(s,fixture,l.id,'summary','Learner note: <private> & literal text.');C.setField(s,fixture,l.id,'reviewed',true);C.submitCase(s,fixture,l.id);
 const report=C.exportReport(s,fixture);assert.equal(typeof report,'string');assert.match(report,/Assignments submitted: 1\/5/);assert.match(report,/No real security actions were performed/);assert.match(report,/not automatically graded/);assert.match(report,/id:accepted/);assert.match(report,/Identity \| 13:01:00/);assert.match(report,/isolation \| Isolation verified/);assert.match(report,/Learner note: <private> & literal text\./);assert.match(report,/Reference handoff:/);assert.doesNotMatch(report,/undefined|\[object Object\]/);
});

test('analytics strips all investigation detail from fixed start and completion events',()=>{
 const context={window:{MYCT_DATA:{lessons:[],paths:[]},addEventListener(){}},document:{addEventListener(){},querySelector(){return null;}},location:{hostname:'127.0.0.1'},navigator:{},localStorage:{getItem(){return null;}},Set,Map};
 vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist/assets/analytics.js'),'utf8'),context);
 const A=context.window.MYCT_ANALYTICS;
 for(const event of ['challenge_start','challenge_complete'])assert.deepEqual(clone(A.clean(event,{challenge_id:'soc-shift',entry_point:'site',query:'user:private',notes:'private',target:'private',tools:['isolate'],timeline:['private'],fields:{summary:'private'},score:250})),{challenge_id:'soc-shift',entry_point:'site'});
 assert.equal(A.clean('soc_case_submit',{challenge_id:'soc-shift',notes:'private'}),null);
});

test('the shipped investigations reference real alerts, records, events, tools and local follow-up lessons',()=>{
 const D=require('../dist/assets/soc-desk-data.js');
 assert.equal(D.version,2);assert.equal(D.levels.length,5);assert.equal(new Set(D.levels.map(l=>l.id)).size,5);
 const eventIds=[];
 for(const l of D.levels){
  const records=new Set(l.evidence.map(e=>e.id)),events=new Set(l.events.map(e=>e.id)),tools=new Set(l.tools.map(t=>t.id));
  assert.equal(records.size,l.evidence.length);assert.equal(events.size,l.events.length);assert.equal(tools.size,l.tools.length);
  assert.ok(l.queue.some(a=>a.id===l.targetAlert),`${l.id}: target must be an actual queued alert`);
  assert.ok(l.queue.some(a=>a.id!==l.targetAlert),`${l.id}: include contextual queue traffic`);
  assert.ok(l.completion.records.length<=8,`${l.id}: required evidence must fit the pin capacity`);
  assert.ok(l.completion.timeline.length<=20,`${l.id}: required timeline must fit its capacity`);
  assert.deepEqual(l.completion.noteFields,['summary','unknowns','nextSteps']);
  for(const id of l.completion.records)assert.ok(records.has(id),`${l.id}: missing completion record ${id}`);
  for(const id of l.completion.timeline)assert.ok(events.has(id),`${l.id}: missing completion event ${id}`);
  for(const id of l.completion.tools)assert.ok(tools.has(id),`${l.id}: missing completion tool ${id}`);
  for(const [id,tool] of Object.entries(l.gatedRecords)){assert.ok(records.has(id),`${l.id}: unknown gated record ${id}`);assert.ok(tools.has(tool),`${l.id}: unknown gate ${tool}`);assert.ok(l.tools.find(t=>t.id===tool).reveals.includes(id),`${l.id}: gate must match its producing tool`);}
  const seenTools=new Set();
  for(const t of l.tools){
   for(const id of t.requiresRecords||[])assert.ok(records.has(id),`${l.id}: ${t.id} requires unknown record ${id}`);
   for(const id of t.requiresTools||[])assert.ok(seenTools.has(id),`${l.id}: ${t.id} prerequisite order is not restorable`);
   for(const id of t.reveals||[]){assert.ok(records.has(id));assert.equal(l.gatedRecords[id],t.id,`${l.id}: generated record must stay gated`);}
   seenTools.add(t.id);
  }
  for(const e of l.events){eventIds.push(e.id);assert.match(e.time,/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/);assert.ok(e.source&&e.event&&e.detail);if(e.evidenceId)assert.ok(records.has(e.evidenceId),`${l.id}: event ${e.id} has missing source ${e.evidenceId}`);}
  assert.ok(fs.existsSync(path.join(__dirname,'../dist',l.debrief.lessonUrl,'index.html')),`${l.id}: follow-up lesson does not exist`);
 }
 assert.equal(new Set(eventIds).size,eventIds.length,'exported event IDs should remain unambiguous across the shift');
 assert.ok(D.sources.length>=5);for(const source of D.sources)assert.match(source.url,/^https:\/\//);
});

test('all five shipped investigations complete through tool receipts and preserve their work after reload',()=>{
 const D=require('../dist/assets/soc-desk-data.js');let s=C.create(D);
 for(const [index,l] of D.levels.entries()){
  assert.equal(C.accessible(s,index),true);if(index<4)assert.equal(C.accessible(s,index+1),false);
  for(const id of Object.keys(l.gatedRecords)){assert.equal(ids(C.availableRecords(s,D,l.id)).includes(id),false);for(const event of l.events.filter(e=>e.evidenceId===id))assert.equal(ids(C.availableEvents(s,D,l.id)).includes(event.id),false);}
  const unrelated=l.queue.find(a=>a.id!==l.targetAlert);assert.equal(C.claim(s,D,l.id,unrelated.id).ok,false);claim(s,D,l);
  for(const hint of l.queryHints)assert.equal(C.queryEvents(s,D,l.id,hint.query).ok,true,`${l.id}: invalid visible query hint`);
  revealAll(s,D,l);
  for(const id of l.completion.records){C.openRecord(s,D,l.id,id);C.togglePin(s,D,l.id,id);}
  for(const id of l.completion.timeline){C.openEvent(s,D,l.id,id);C.toggleTimeline(s,D,l.id,id);}
  const focused=C.search(s,D,l.id,l.queryHints[0].query);assert.ok(focused.events.length>0&&focused.events.length<l.events.length,`${l.id}: first hint must reveal a focused view`);
  for(const field of ['priority','disposition','owner'])if(l.completion[field])assert.equal(C.setField(s,D,l.id,field,l.completion[field]),true);
  // The exercise verifies work products and self-review, not secret note words.
  for(const field of l.completion.noteFields)C.setField(s,D,l.id,field,`${field}: my independently written case note for ${l.caseId}.`);
  assert.equal(C.submitCase(s,D,l.id).ok,false,'a written note alone does not replace self-review');C.setField(s,D,l.id,'reviewed',true);
  assert.equal(C.requirements(s,D,l.id).every(r=>r.done),true,`${l.id}: workflow prerequisites remain incomplete`);
  assert.equal(C.submitCase(s,D,l.id).ok,true);s.active=Math.min(index+1,4);
  const before=C.totals(s,D),r=C.restore(clone(s),D);assert.deepEqual(C.totals(r,D),before);assert.equal(r.cases[l.id].completed,true);assert.deepEqual(r.cases[l.id].fields,s.cases[l.id].fields);s=r;
 }
 const totals=C.totals(s,D);assert.deepEqual(totals,{completed:5,evidence:21,timeline:15,actions:7});
 s.showResults=true;assert.equal(C.restore(clone(s),D).showResults,true);
 const report=C.exportReport(s,D);for(const l of D.levels){assert.ok(report.includes(l.caseId));assert.ok(report.includes(l.handoffModel));for(const id of l.completion.timeline)assert.ok(report.includes(id));}
 assert.doesNotMatch(report,/undefined|\[object Object\]/);
});
