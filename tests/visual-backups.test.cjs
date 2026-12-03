const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {createBackupDemo}=require('../dist/assets/visual-backups.js');

test('sync follows a change and deletion while the isolated backup stays unchanged',()=>{
  const lab=createBackupDemo();
  assert.equal(lab.save(),true);
  let s=lab.snapshot();
  assert.equal(s.working.revision,2); assert.equal(s.synced.revision,2); assert.equal(s.backup.revision,1);
  lab.delete(); s=lab.snapshot();
  assert.equal(s.working,null); assert.equal(s.synced,null); assert.equal(s.backup.revision,1);
  assert.deepEqual(s.seen,['deletion']);
});
test('older backup can restore successfully yet miss the latest saved change',()=>{
  const lab=createBackupDemo(); lab.save(); lab.delete(); lab.restore();
  let s=lab.snapshot();
  assert.equal(s.working,null); assert.equal(s.restored.revision,1); assert.equal(s.verified,false); assert.equal(s.stale,true);
  assert.equal(s.seen.includes('verify'),false);
  lab.verify(); s=lab.snapshot();
  assert.equal(s.verified,true); assert.match(s.restored.text,/Friday/); assert.match(s.message,/latest change was not/);
  assert.equal(s.seen.length,3);
});
test('capture after the new change recovers the latest content into a separate folder',()=>{
  const lab=createBackupDemo(); lab.save(); lab.capture(); lab.delete(); lab.restore(); lab.verify();
  const s=lab.snapshot();
  assert.equal(s.backup.revision,2); assert.equal(s.restored.revision,2); assert.equal(s.working,null); assert.equal(s.synced,null);
  assert.equal(s.stale,false); assert.equal(s.verified,true); assert.match(s.restored.text,/Monday/);
});
test('restore does not overwrite working data and capturing does not alter an earlier restore',()=>{
  const lab=createBackupDemo(); lab.save(); lab.restore(); lab.verify(); lab.capture();
  let s=lab.snapshot();
  assert.equal(s.working.revision,2); assert.equal(s.synced.revision,2); assert.equal(s.backup.revision,2); assert.equal(s.restored.revision,1);
  lab.restore(); s=lab.snapshot();
  assert.equal(s.restored.revision,2); assert.equal(s.verified,false);
});
test('invalid actions do nothing; snapshots cannot mutate the recovery state',()=>{
  const lab=createBackupDemo(); const initial=lab.snapshot();
  assert.equal(lab.verify(),false); assert.deepEqual(lab.snapshot(),initial);
  lab.snapshot().backup.text='mutated'; assert.match(lab.snapshot().backup.text,/Friday/);
  lab.delete(); const deleted=lab.snapshot();
  assert.equal(lab.save(),false); assert.equal(lab.capture(),false); assert.equal(lab.delete(),false);
  assert.deepEqual(lab.snapshot(),deleted);
});
test('reset restores all copies and clears exploration and verification',()=>{
  const lab=createBackupDemo(); lab.save(); lab.capture(); lab.delete(); lab.restore(); lab.verify(); lab.reset();
  const s=lab.snapshot();
  assert.equal(s.working.revision,1); assert.equal(s.synced.revision,1); assert.equal(s.backup.revision,1);
  assert.equal(s.restored,null); assert.equal(s.latest,1); assert.equal(s.verified,false); assert.equal(s.stale,false); assert.deepEqual(s.seen,[]);
});
test('the exercise stays local, finite, accessible, and separate from lesson completion',()=>{
  const script=readFileSync(join(__dirname,'../dist/assets/visual-backups.js'),'utf8');
  assert.doesNotMatch(script,/localStorage|sessionStorage|fetch\(|XMLHttpRequest|setInterval|setTimeout|requestAnimationFrame|completed\.push|MYCT_ANALYTICS/);
  assert.match(script,/role="status" aria-live="polite"/);
  assert.match(script,/Sync services may offer a recycle bin or version history/);
});
