const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const context={window:{}};vm.createContext(context);
vm.runInContext(fs.readFileSync('dist/assets/missions.js','utf8'),context);
const M=context.window.MYCT_MISSIONS;
function play(...actions){return actions.reduce((s,a)=>M.step(s,a),M.fresh());}
test('cannot complete until all evidence and independent verification are addressed',()=>{
 assert.equal(play('trusted').stage,'offer');
 assert.equal(play('inspect','address','address','decide','verify','trusted').stage,'inspect');
 assert.equal(play('inspect','address','pressure','payment','decide','buy').stage,'decision');
 assert.equal(play('inspect','address','pressure','payment','decide','verify','seller').stage,'verify');
 assert.equal(play('inspect','address','pressure','payment','decide','verify','trusted').stage,'complete');
});
test('rushed checkout leads to recovery and can be learned from',()=>{
 assert.equal(play('checkout','send').stage,'recovery');
 assert.equal(play('checkout','send','inspect','address','pressure','payment','decide','verify','trusted').stage,'complete');
 assert.equal(play('checkout','inspect').stage,'inspect');
});
test('backups retain only bounded mission status and never downgrade completion',()=>{
 assert.deepEqual(JSON.parse(JSON.stringify(M.clean({'fake-store':'complete',answers:['private'],bad:'complete'}))),{'fake-store':'complete'});
 assert.equal(Object.keys(M.clean({'fake-store':'hacked'})).length,0);
 assert.equal(M.merge({'fake-store':'complete'},{'fake-store':'started'})['fake-store'],'complete');
 assert.equal(M.merge({}, {'fake-store':'started'})['fake-store'],'started');
 assert.equal(Object.keys(M.clean(null)).length,0);
 assert.equal(M.clean({'signal-run':'complete'})['signal-run'],'complete');
 assert.equal(M.merge({'signal-run':'complete'},{'fake-store':'started','signal-run':'started'})['signal-run'],'complete');
 assert.equal(M.clean({'data-rescue':'complete'})['data-rescue'],'complete');
 assert.equal(M.merge({'signal-run':'complete','data-rescue':'complete'},{'data-rescue':'started'})['data-rescue'],'complete');
});

test('recruiter mission survives export/import and keeps completion',()=>{assert.equal(M.clean({'fake-recruiter':'complete'})['fake-recruiter'],'complete');assert.equal(M.merge({'fake-recruiter':'complete'},{'fake-recruiter':'started'})['fake-recruiter'],'complete');});

test('chat challenge survives export/import and preserves completion',()=>{assert.equal(M.clean({'code-chat':'complete'})['code-chat'],'complete');assert.equal(M.merge({'code-chat':'complete'},{'code-chat':'started'})['code-chat'],'complete');});

test('standalone store saves status into the current record without dropping other progress',()=>{
  const original={version:1,completed:['essentials-3'],known:[],labs:[],quizzes:[],careers:{draft:'work'},missions:{'code-chat':'complete',future:'started'}};
  const started=M.recordProgress(original,'started');
  const completed=M.recordProgress(started,'complete');
  assert.equal(completed.missions['fake-store'],'complete');
  assert.equal(M.recordProgress(completed,'started').missions['fake-store'],'complete');
  assert.deepEqual(completed.completed,original.completed);
  assert.deepEqual(completed.careers,original.careers);
  assert.equal(completed.missions.future,'started');
  assert.equal(original.missions['fake-store'],undefined);
  assert.equal(M.recordProgress({version:2},'started'),null);
  assert.equal(M.recordProgress(null,'bogus'),null);
  assert.deepEqual(JSON.parse(JSON.stringify(M.recordProgress(null,'started').missions)),{'fake-store':'started'});
});

test('challenge checkpoints preserve the learning step and reviewed clues only',()=>{
  const initial = {'fake-store':{stage:'inspect',clues:['address','unrecognized'],notice:'discard'},
    'code-chat':{stage:'verify',notice:'discard'}, 'unknown':{stage:'inspect'}};
  const incoming = {'fake-store':{stage:'inspect',clues:['payment','address']},
    'code-chat':{stage:'inspect'}, 'suspicious-inbox':{stage:'evidence'}};
  const clean = JSON.parse(JSON.stringify(M.mergePracticeCheckpoints(initial,incoming)));
  assert.deepEqual(clean,{'code-chat':{stage:'verify'},'fake-store':{stage:'inspect',clues:['address','payment']},
    'suspicious-inbox':{stage:'evidence'}});
  assert.equal(M.practiceCheckpoint('fake-store',{stage:'verify',clues:['payment']}).stage,'inspect');
  assert.equal(M.practiceCheckpoint('code-chat',{stage:'sent'}),null);
});

test('an old started marker has no invented checkpoint and a completed replay keeps its credit',()=>{
  const original={version:1,completed:[],known:[],labs:['triage'],quizzes:[],missions:{'fake-store':'started'}};
  let record=JSON.stringify(original);
  context.localStorage={getItem:()=>record,setItem:(_,value)=>{record=value;}};
  try {
    assert.equal(M.resumeChallenge('fake-store',M.fresh()).stage,'offer');
    M.saveChallenge('fake-store',play('checkout','send'),M.recordProgress);
    assert.equal(M.resumeChallenge('fake-store',M.fresh()).stage,'offer');
    M.saveChallenge('fake-store',play('inspect','pressure'),M.recordProgress);
    const partial=M.resumeChallenge('fake-store',M.fresh());
    assert.equal(partial.stage,'inspect');assert.deepEqual(Array.from(partial.clues),['pressure']);
    M.saveChallenge('fake-store',{stage:'complete'},M.recordProgress);
    M.saveChallenge('fake-store',play('inspect','address'),M.recordProgress);
    assert.equal(M.resumeChallenge('fake-store',M.fresh()).stage,'complete');
    assert.deepEqual(JSON.parse(record).labs,['triage']);
    assert.equal(JSON.parse(record).practiceCheckpoints,undefined);
  } finally {delete context.localStorage;}
});
