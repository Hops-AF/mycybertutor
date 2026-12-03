const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../dist/assets/code-chat-core.js');
const play=(...actions)=>actions.reduce((s,a)=>C.step(s,a),C.fresh());
test('completion requires reading the code, identifying its owner and an independent contact',()=>{
 assert.equal(play('protect').stage,'request');
 assert.equal(play('inspect','sam','saved-number','protect').stage,'inspect');
 assert.equal(play('inspect','leo','same-chat','protect').stage,'verify');
 assert.equal(play('inspect','leo','new-number','protect').stage,'verify');
 assert.equal(play('inspect','leo','saved-number').stage,'call');
 assert.equal(play('inspect','leo','saved-number','protect').stage,'complete');
});
test('sharing the simulated code supports rewind and never marks a win',()=>{
 assert.equal(play('send').stage,'sent');
 assert.equal(play('send','protect').stage,'sent');
 assert.equal(play('send','inspect','leo','saved-number','protect').stage,'complete');
});
test('progress preserves earlier missions and personal learning data, rejecting unknown versions',()=>{
 const raw={version:1,completed:['essentials-2'],known:[],labs:['phishing'],quizzes:[{score:4}],portfolio:{draft:'private'},review:[1],missions:{'fake-recruiter':'complete','data-rescue':'complete'}};
 const next=C.recordProgress(raw,'complete');assert.deepEqual({...next,missions:raw.missions},raw);
 assert.equal(next.missions['code-chat'],'complete');assert.equal(raw.missions['code-chat'],undefined);
 assert.equal(C.recordProgress(next,'started').missions['code-chat'],'complete');
 assert.equal(C.recordProgress(null,'started').missions['code-chat'],'started');
 for(const invalid of [{version:2},{},false,[]])assert.equal(C.recordProgress(invalid,'complete'),null);
 assert.throws(()=>C.recordProgress(null,'answer'));
});
