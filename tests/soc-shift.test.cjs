const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const C=require('../dist/assets/soc-shift-core.js');
const D=require('../dist/assets/soc-shift-data.js');

// A small, deliberately mixed fixture exercises single/multiple decisions and
// irrelevant evidence without coupling the rules tests to the story wording.
const level=(id,requiresHandoff=false)=>({
 id,title:`Case ${id}`,time:'09:00',requiresHandoff,
 evidence:[
  {id:'log',time:'09:00',source:'Identity log',label:'Login',summary:'Approved device.'},
  {id:'ticket',time:'08:55',source:'Change record',label:'Change',summary:'Approved change.'},
  {id:'unrelated-a',time:'07:00',source:'Email gateway',label:'Other email',summary:'Unrelated event.'},
  {id:'unrelated-b',time:'07:01',source:'Endpoint log',label:'Other host',summary:'Unrelated event.'},
  {id:'unrelated-c',time:'07:02',source:'Asset inventory',label:'Other asset',summary:'Unrelated asset.'}
 ],
 requiredEvidence:['log','ticket'],
 steps:[
  {id:'triage',title:'Triage',kind:'single',correct:['expected'],explanation:'The approved change explains the activity.',options:[
   {id:'expected',label:'Expected activity',feedback:'Supported by the change record.'},
   {id:'compromised',label:'Confirmed compromise',feedback:'The evidence does not confirm compromise.'}
  ]},
  {id:'respond',title:'Respond',kind:'multiple',correct:['document','monitor'],explanation:'Record the finding and keep monitoring.',options:[
   {id:'document',label:'Document the finding',feedback:'Keep a traceable record.'},
   {id:'monitor',label:'Continue monitoring',feedback:'Keep proportionate visibility.'},
   {id:'disable',label:'Disable every account',feedback:'This would interrupt unrelated work.'}
  ]},
  {id:'handoff',title:'Handoff',kind:'single',correct:['bounded'],explanation:'Separate findings from uncertainty.',options:[
   {id:'bounded',label:'State the evidence and what remains unknown',feedback:'The next analyst can follow the record.'},
   {id:'absolute',label:'Declare the organization safe',feedback:'One case cannot establish that.'}
  ]}
 ],
 handoffModel:'Finding, evidence, action, and unresolved questions.'
});
const fixture={levels:[level('one'),level('two'),level('three'),level('four'),level('five',true)]};
const clone=value=>JSON.parse(JSON.stringify(value));
function collect(s,d,l,{all=false}={}){
 for(const e of (all?l.evidence:l.evidence.filter(e=>l.requiredEvidence.includes(e.id)))) assert.equal(C.openRecord(s,d,l.id,e.id),true);
 for(const id of l.requiredEvidence) assert.equal(C.togglePin(s,d,l.id,id),true);
}
function correct(s,d,l){
 for(let i=0;i<l.steps.length;i++){
  const step=l.steps[i];
  for(const id of step.correct) assert.equal(C.choose(s,d,l.id,step.id,id),true);
  const result=C.submit(s,d,l.id);assert.equal(result.ok,true);assert.equal(result.correct,true);
  if(i<l.steps.length-1) assert.equal(C.advance(s,d,l.id),true);
 }
}
function complete(s,d,l){
 collect(s,d,l);correct(s,d,l);
 if(l.requiresHandoff){s.cases[l.id].note='Observed the activity, checked the supporting record, documented the action, and identified what still needs review.';s.cases[l.id].noteReviewed=true;}
 const result=C.finish(s,d,l.id);assert.ok(result);return result;
}

test('the shift opens one case at a time and rejects unknown or future case actions',()=>{
 const s=C.create(fixture);
 assert.equal(s.started,false);assert.equal(s.active,0);assert.equal(s.showResults,false);
 assert.deepEqual(fixture.levels.map((_,i)=>C.accessible(s,i)),[true,false,false,false,false]);
 for(const i of [-1,0.5,5,Infinity,'1']) assert.equal(C.accessible(s,i),false);
 const before=clone(s);
 for(const id of ['two','missing','__proto__','constructor']){
  assert.equal(C.openRecord(s,fixture,id,'log'),false);
  assert.equal(C.togglePin(s,fixture,id,'log'),false);
  assert.equal(C.choose(s,fixture,id,'triage','expected'),false);
  assert.equal(C.submit(s,fixture,id).ok,false);
  assert.equal(C.advance(s,fixture,id),false);
  assert.equal(C.finish(s,fixture,id),null);
 }
 assert.deepEqual(s,before);
 assert.equal(C.advance(s,fixture,'one'),false);assert.equal(C.finish(s,fixture,'one'),null);
 complete(s,fixture,fixture.levels[0]);
 assert.deepEqual(fixture.levels.map((_,i)=>C.accessible(s,i)),[true,true,false,false,false]);
});

test('records must be opened before pinning and pins are bounded without duplicates',()=>{
 const s=C.create(fixture),l=fixture.levels[0],c=s.cases[l.id];
 assert.equal(C.togglePin(s,fixture,l.id,'log'),false);
 assert.equal(C.openRecord(s,fixture,l.id,'unknown'),false);
 assert.equal(C.openRecord(s,fixture,l.id,'log'),true);assert.equal(C.openRecord(s,fixture,l.id,'log'),true);
 assert.deepEqual(c.opened,['log']);
 for(const e of l.evidence) C.openRecord(s,fixture,l.id,e.id);
 for(const e of l.evidence.slice(0,4)) assert.equal(C.togglePin(s,fixture,l.id,e.id),true);
 assert.equal(C.togglePin(s,fixture,l.id,l.evidence[4].id),false);assert.equal(c.pinned.length,4);
 assert.equal(C.togglePin(s,fixture,l.id,'log'),true);assert.equal(c.pinned.includes('log'),false);
 assert.equal(C.togglePin(s,fixture,l.id,l.evidence[4].id),true);assert.equal(c.pinned.length,4);
});

test('guessing cannot bypass evidence review and incomplete submissions do not consume an attempt',()=>{
 const s=C.create(fixture),l=fixture.levels[0],c=s.cases[l.id];
 C.choose(s,fixture,l.id,'triage','expected');
 assert.equal(C.submit(s,fixture,l.id).ok,false);
 C.openRecord(s,fixture,l.id,'log');C.togglePin(s,fixture,l.id,'log');
 assert.equal(C.submit(s,fixture,l.id).ok,false);
 assert.equal(c.attempts.triage,undefined);assert.equal(c.passed.triage,undefined);
 C.openRecord(s,fixture,l.id,'ticket');
 assert.equal(C.submit(s,fixture,l.id).correct,true);
 assert.equal(c.attempts.triage,1);
 C.advance(s,fixture,l.id);
 assert.equal(C.submit(s,fixture,l.id).ok,false);assert.equal(c.attempts.respond,undefined);
});

test('coaching permits recovery and a multiple-choice step requires exactly the supported actions',()=>{
 const s=C.create(fixture),l=fixture.levels[0],c=s.cases[l.id];collect(s,fixture,l);
 assert.equal(C.choose(s,fixture,l.id,'respond','document'),false);
 assert.equal(C.choose(s,fixture,l.id,'triage','unknown'),false);
 C.choose(s,fixture,l.id,'triage','compromised');
 const wrong=C.submit(s,fixture,l.id);assert.equal(wrong.ok,true);assert.equal(wrong.correct,false);assert.ok(wrong.feedback);assert.ok(wrong.explanation);
 assert.equal(C.advance(s,fixture,l.id),false);
 C.choose(s,fixture,l.id,'triage','expected');assert.equal(C.submit(s,fixture,l.id).correct,true);
 assert.equal(C.choose(s,fixture,l.id,'triage','compromised'),false);assert.equal(C.submit(s,fixture,l.id).ok,false);
 C.advance(s,fixture,l.id);
 C.choose(s,fixture,l.id,'respond','document');assert.equal(C.submit(s,fixture,l.id).correct,false);
 C.choose(s,fixture,l.id,'respond','monitor');C.choose(s,fixture,l.id,'respond','disable');
 assert.equal(C.submit(s,fixture,l.id).correct,false);
 C.choose(s,fixture,l.id,'respond','disable');assert.equal(C.submit(s,fixture,l.id).correct,true);
 C.advance(s,fixture,l.id);C.choose(s,fixture,l.id,'handoff','bounded');assert.equal(C.submit(s,fixture,l.id).correct,true);
 assert.deepEqual(C.score(s,fixture,l.id),{evidence:20,decisions:20,total:40});
 assert.deepEqual(C.finish(s,fixture,l.id),{evidence:20,decisions:20,total:40});
 assert.equal(c.attempts.respond,3);
});

test('additional context is score-neutral and cannot replace the case’s key evidence',()=>{
 const s=C.create(fixture),l=fixture.levels[0];
 for(const e of l.evidence) C.openRecord(s,fixture,l.id,e.id);
 C.togglePin(s,fixture,l.id,'log');assert.equal(C.score(s,fixture,l.id).evidence,10);
 C.togglePin(s,fixture,l.id,'ticket');assert.equal(C.score(s,fixture,l.id).evidence,20);
 C.togglePin(s,fixture,l.id,'unrelated-a');assert.equal(C.score(s,fixture,l.id).evidence,20);
 C.togglePin(s,fixture,l.id,'unrelated-b');assert.equal(C.score(s,fixture,l.id).evidence,20);
 C.togglePin(s,fixture,l.id,'log');C.togglePin(s,fixture,l.id,'ticket');
 assert.equal(C.score(s,fixture,l.id).evidence,0);
 assert.deepEqual(C.score(s,fixture,'not-a-case'),{evidence:0,decisions:0,total:0});
 assert.deepEqual(C.totals(s,fixture),{evidence:0,decisions:0,total:0,completed:0,maximum:250});
});

test('completed cases keep their saved decision and evidence record unchanged',()=>{
 const s=C.create(fixture),l=fixture.levels[0];complete(s,fixture,l);const before=clone(s.cases[l.id]);
 // A completed record may be viewed again, but should not mutate the saved case.
 C.openRecord(s,fixture,l.id,'unrelated-a');
 assert.equal(C.togglePin(s,fixture,l.id,'log'),false);
 assert.equal(C.choose(s,fixture,l.id,'triage','compromised'),false);
 assert.equal(C.submit(s,fixture,l.id).ok,false);assert.equal(C.advance(s,fixture,l.id),false);assert.equal(C.finish(s,fixture,l.id),null);
 assert.deepEqual(s.cases[l.id],before);
 assert.deepEqual(C.totals(s,fixture),{evidence:20,decisions:30,total:50,completed:1,maximum:250});
});

test('the final handoff requires a written note and learner self-review, not automated text grading',()=>{
 const data={levels:[level('handoff-case',true)]},s=C.create(data),l=data.levels[0],c=s.cases[l.id];
 collect(s,data,l);correct(s,data,l);
 assert.equal(C.finish(s,data,l.id),null);
 c.noteReviewed=true;c.note=' \n ';assert.equal(C.finish(s,data,l.id),null);
 c.note='Finding / evidence / action / next step';c.noteReviewed=false;assert.equal(C.finish(s,data,l.id),null);
 c.noteReviewed=true;assert.ok(C.finish(s,data,l.id));
 const corrupted=clone(s);corrupted.cases[l.id].note='';assert.equal(C.restore(corrupted,data).cases[l.id].completed,false);
 const unreviewed=clone(s);unreviewed.cases[l.id].noteReviewed=false;assert.equal(C.restore(unreviewed,data).cases[l.id].completed,false);
});

test('saved progress round-trips with bounded notes and the original score',()=>{
 const s=C.create(fixture);s.started=true;
 complete(s,fixture,fixture.levels[0]);s.active=1;
 const l=fixture.levels[1],c=s.cases[l.id];collect(s,fixture,l);
 C.choose(s,fixture,l.id,'triage','compromised');C.submit(s,fixture,l.id);
 c.note='Analyst note: a real-looking name alone is not confirmation.';
 const saved=clone(s),restored=C.restore(saved,fixture);
 assert.equal(restored.started,true);assert.equal(restored.active,1);assert.equal(restored.cases.one.completed,true);
 assert.deepEqual(restored.cases.two.opened,c.opened);assert.deepEqual(restored.cases.two.pinned,c.pinned);
 assert.deepEqual(restored.cases.two.answers.triage,['compromised']);assert.equal(restored.cases.two.attempts.triage,1);assert.equal(restored.cases.two.note,c.note);
 assert.deepEqual(C.totals(restored,fixture),C.totals(s,fixture));assert.deepEqual(saved,clone(s));
});

test('malformed saves reset safely and out-of-order completed cases never unlock the shift',()=>{
 for(const raw of [null,undefined,false,12,'bad',[],{}, {version:2},{version:1,cases:null}]){
  const s=C.restore(raw,fixture);assert.equal(s.active,0);assert.equal(C.totals(s,fixture).completed,0);assert.equal(s.showResults,false);
 }
 const future=C.create(fixture);for(const l of fixture.levels) complete(future,fixture,l);
 future.active=4;future.showResults=true;
 future.cases.one=C.create(fixture).cases.one;
 const recovered=C.restore(future,fixture);
 assert.equal(recovered.active,0);assert.equal(recovered.showResults,false);assert.equal(C.totals(recovered,fixture).completed,0);
 assert.deepEqual(recovered.cases.two,C.create(fixture).cases.two);
});

test('restore discards unknown IDs, duplicate pins and passes unsupported by sequential evidence',()=>{
 const raw=C.create(fixture),l=fixture.levels[0],c=raw.cases.one;
 c.opened=['log','log','ticket','unrelated-a','unrelated-b','unrelated-c','not-a-record'];
 c.pinned=['not-a-record','log','log','ticket','unrelated-a','unrelated-b','unrelated-c'];
 c.answers={triage:['compromised','expected','unknown'],respond:['monitor','document','document','unknown'],handoff:['bounded'],unknown:['anything']};
 c.attempts={triage:-1,respond:Infinity,handoff:200};c.passed={triage:true,respond:true,handoff:true};c.completed=true;c.step=99;c.note='x'.repeat(2500);
 raw.active=99;raw.showResults=true;
 const out=C.restore(raw,fixture),r=out.cases.one;
 assert.deepEqual(r.opened,['log','ticket','unrelated-a','unrelated-b','unrelated-c']);
 assert.deepEqual(r.pinned,['log','ticket','unrelated-a','unrelated-b']);
 assert.deepEqual(r.answers.triage,['compromised']);assert.deepEqual(r.answers.respond,['monitor','document']);assert.equal(r.answers.unknown,undefined);
 assert.deepEqual(r.passed,{});assert.equal(r.attempts.triage,0);assert.equal(r.attempts.respond,0);assert.equal(r.attempts.handoff,99);
 assert.equal(r.completed,false);assert.equal(r.step,0);assert.equal(r.note.length,2000);assert.equal(out.active,0);assert.equal(out.showResults,false);
});

test('restore does not accept null or inherited pass flags as saved decisions',()=>{
 const s=C.create(fixture),l=fixture.levels[0];collect(s,fixture,l);correct(s,fixture,l);
 const nullFlags=clone(s);nullFlags.cases.one.passed=null;
 assert.deepEqual(C.restore(nullFlags,fixture).cases.one.passed,{});
 const inherited=clone(s);inherited.cases.one.passed=Object.create({triage:true,respond:true,handoff:true});
 assert.deepEqual(C.restore(inherited,fixture).cases.one.passed,{});
});

test('notes are bounded and explicit report export preserves the learner handoff in plain text',()=>{
 assert.equal(C.safeNote(null),'');assert.equal(C.safeNote({note:'object'}),'');assert.equal(C.safeNote('x'.repeat(2100)).length,2000);
 const s=C.create(fixture);complete(s,fixture,fixture.levels[0]);
 s.cases.one.note='Checked the approved change. Ask the owner to confirm the remaining event.';
 const report=C.exportReport(s,fixture);
 assert.equal(typeof report,'string');assert.ok(report.includes('not a professional credential'));
 assert.ok(report.includes('Completed cases: 1/5'));assert.ok(report.includes('Training points: 50/250'));
 assert.ok(report.includes('Identity log | log'));assert.ok(report.includes(s.cases.one.note));assert.ok(report.includes('Reference handoff:'));
 assert.equal(report.includes('undefined'),false);
});

test('SOC progress preserves unrelated learning data and cannot downgrade completion',()=>{
 const original={version:1,completed:['essentials-5'],knownCards:['cia'],scenarios:{phishing:'complete'},quizzes:[{id:'essentials'}],careers:{draft:'my career work'},missions:{'data-rescue':'complete','fake-store':'started'}};
 const baseline=clone(original),started=C.recordProgress(original,'started');
 assert.equal(started.missions['soc-shift'],'started');assert.deepEqual(original,baseline);
 for(const key of ['completed','knownCards','scenarios','quizzes','careers']) assert.deepEqual(started[key],original[key]);
 assert.equal(started.missions['data-rescue'],'complete');assert.equal(started.missions['fake-store'],'started');
 const done=C.recordProgress(started,'complete');assert.equal(done.missions['soc-shift'],'complete');assert.equal(started.missions['soc-shift'],'started');
 assert.equal(C.recordProgress(done,'started').missions['soc-shift'],'complete');assert.equal(C.recordProgress(done,'invalid').missions['soc-shift'],'complete');
 assert.equal(C.recordProgress(null,'started').missions['soc-shift'],'started');
});

test('the shared progress importer preserves SOC completion without importing case notes',()=>{
 const context={window:{}};vm.createContext(context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist/assets/missions.js'),'utf8'),context);
 const M=context.window.MYCT_MISSIONS;
 assert.deepEqual(clone(M.clean({'soc-shift':'complete','data-rescue':'started',note:'private note',cases:{secret:true}})),{'soc-shift':'complete','data-rescue':'started'});
 assert.equal(M.merge({'soc-shift':'complete'},{'soc-shift':'started'})['soc-shift'],'complete');
 assert.equal(M.merge({'data-rescue':'complete'},{'soc-shift':'started'})['data-rescue'],'complete');
});

test('analytics accepts the fixed SOC event ID and discards notes, answers and scores',()=>{
 const context={
  window:{MYCT_DATA:{lessons:[],paths:[]},addEventListener(){}},
  document:{addEventListener(){},querySelector(){return null;}},
  location:{hostname:'127.0.0.1'},navigator:{},localStorage:{getItem(){return null;}},Set,Map
 };
 vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist/assets/analytics.js'),'utf8'),context);
 const A=context.window.MYCT_ANALYTICS;
 for(const event of ['challenge_start','challenge_complete']){
  const sanitized=A.clean(event,{challenge_id:'soc-shift',entry_point:'site',note:'private analyst note',answers:['private choice'],score:250,cases:{private:true},case_id:'private-case'});
  assert.deepEqual(clone(sanitized),{challenge_id:'soc-shift',entry_point:'site'});
  assert.equal(A.clean(event,{challenge_id:'private-case',entry_point:'site'}),null);
 }
});

test('the shipped five-case curriculum is internally consistent and links to real local lessons',()=>{
 assert.equal(D.levels.length,5);assert.equal(new Set(D.levels.map(l=>l.id)).size,D.levels.length);
 assert.equal(D.levels.at(-1).requiresHandoff,true);
 for(const l of D.levels){
  assert.equal(l.steps.length,3,`${l.id}: each case should have three decisions`);
  assert.ok(l.evidence.length>=2);assert.equal(new Set(l.evidence.map(e=>e.id)).size,l.evidence.length);
  assert.ok(l.requiredEvidence.length>=1&&l.requiredEvidence.length<=4,`${l.id}: key evidence must fit the four-pin limit`);
  assert.equal(new Set(l.requiredEvidence).size,l.requiredEvidence.length);
  for(const id of l.requiredEvidence) assert.ok(l.evidence.some(e=>e.id===id),`${l.id}: missing record ${id}`);
  assert.equal(new Set(l.steps.map(s=>s.id)).size,l.steps.length);
  for(const step of l.steps){
   assert.ok(['single','multiple'].includes(step.kind));assert.ok(step.correct.length);
   assert.equal(new Set(step.options.map(o=>o.id)).size,step.options.length);
   assert.equal(new Set(step.correct).size,step.correct.length);
   for(const id of step.correct) assert.ok(step.options.some(o=>o.id===id),`${l.id}/${step.id}: missing correct option ${id}`);
   if(step.kind==='single') assert.equal(step.correct.length,1);
   assert.ok(step.hint&&step.explanation);assert.ok(step.options.every(o=>o.feedback));
  }
  assert.ok(l.handoffModel&&l.debrief.takeaway);
  assert.match(l.debrief.lessonUrl,/^\/lessons\/[a-z0-9-]+\/$/);
  assert.ok(fs.existsSync(path.join(__dirname,'../dist',l.debrief.lessonUrl,'index.html')),`${l.id}: lesson route is missing`);
 }
 for(const source of D.sources){const url=new URL(source.url);assert.equal(url.protocol,'https:');assert.ok(['csrc.nist.gov','www.cisa.gov','learn.microsoft.com'].includes(url.hostname));}
});

test('every shipped case can be completed in sequence and the complete shift survives reload',()=>{
 const s=C.create(D);s.started=true;
 for(const [i,l] of D.levels.entries()){
  s.active=i;assert.equal(C.accessible(s,i),true);
  assert.deepEqual(complete(s,D,l),{evidence:20,decisions:30,total:50},l.id);
  assert.equal(C.totals(s,D).completed,i+1);
  if(i+2<D.levels.length) assert.equal(C.accessible(s,i+2),false);
 }
 s.showResults=true;
 assert.deepEqual(C.totals(s,D),{evidence:100,decisions:150,total:250,completed:5,maximum:250});
 const restored=C.restore(clone(s),D);assert.equal(restored.showResults,true);assert.equal(restored.active,4);
 assert.deepEqual(C.totals(restored,D),C.totals(s,D));
 const report=C.exportReport(restored,D);for(const l of D.levels) assert.ok(report.includes(l.handoffModel));
 assert.equal(report.includes('undefined'),false);
});
