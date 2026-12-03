const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../dist/assets/recruiter-core.js');
const play=(...a)=>a.reduce((s,k)=>C.step(s,k),C.fresh());
test('completion requires three distinct clues and independent verification',()=>{
 assert.equal(play('official').stage,'offer');
 assert.equal(play('inspect','sender','sender','fee','decide','official').stage,'inspect');
 assert.equal(play('inspect','sender','fee','pressure','decide','reply').stage,'verify');
 assert.equal(play('inspect','sender','fee','pressure','decide','pay').stage,'verify');
 assert.equal(play('inspect','sender','fee','pressure','decide','official').stage,'complete');
});
test('accepting the offer supports a safe recovery path without marking it complete',()=>{
 assert.equal(play('accept').stage,'pause');
 assert.equal(play('accept','official').stage,'pause');
 assert.equal(play('accept','inspect','pressure','sender','fee','decide','official').stage,'complete');
});
test('saving retains all existing learning data and never downgrades completion',()=>{
 const raw={version:1,completed:['essentials-3'],known:['term-1'],labs:['phishing'],quizzes:[{score:3}],review:['soc-1'],portfolio:{draft:'private draft'},missions:{'data-rescue':'complete','signal-run':'complete','fake-store':'started'}};
 const result=C.recordProgress(raw,'complete');
 assert.deepEqual({...result,missions:raw.missions},raw);
 assert.equal(result.missions['fake-recruiter'],'complete');
 assert.equal(C.recordProgress(result,'started').missions['fake-recruiter'],'complete');
 assert.equal(raw.missions['fake-recruiter'],undefined);
 assert.equal(C.recordProgress(null,'started').missions['fake-recruiter'],'started');
 for(const invalid of [{version:2},[],{},false])assert.equal(C.recordProgress(invalid,'complete'),null);
 assert.throws(()=>C.recordProgress(null,'answer'));
});
