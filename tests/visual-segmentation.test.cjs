const {test}=require('node:test');
const assert=require('node:assert/strict');
const {RULES,createSegmentationDemo}=require('../dist/assets/visual-segmentation.js');

test('broad policy lets the store work but also permits an unnecessary direct route',()=>{
  const lab=createSegmentationDemo();
  assert.equal(lab.snapshot().result,null);
  const r=lab.test();
  assert.equal(r.storefront,true);assert.equal(r.directAccess,true);
  assert.deepEqual(r.steps.map(x=>x.state),['allowed','allowed','allowed']);
  assert.deepEqual(lab.snapshot().seen,['broad']);
});
test('blocking only direct visitor database access preserves every required hop',()=>{
  const lab=createSegmentationDemo();lab.setRule('visitor_database',false);
  const r=lab.test();
  assert.equal(r.storefront,true);assert.equal(r.directAccess,false);assert.equal(r.firstBlocked,null);
  assert.deepEqual(lab.snapshot().seen,['balanced']);
});
test('overblocking required hops breaks storefront at the first blocked boundary',()=>{
  for(const rule of RULES.filter(x=>x.required)){
    const lab=createSegmentationDemo();lab.setRule('visitor_database',false);lab.setRule(rule.id,false);
    const r=lab.test();assert.equal(r.storefront,false);assert.equal(r.directAccess,false);assert.equal(r.firstBlocked,rule.id);
    const idx=r.steps.findIndex(x=>x.id===rule.id);assert.equal(r.steps[idx].state,'blocked');
    assert.ok(r.steps.slice(idx+1).every(x=>x.state==='not-reached'));
    assert.deepEqual(lab.snapshot().seen,['broken']);
  }
});
test('changing enforced policy invalidates results and requires new evidence',()=>{
  const lab=createSegmentationDemo();lab.test();
  assert.equal(lab.setRule('visitor_database',false),true);assert.equal(lab.snapshot().result,null);
  const next=lab.test();assert.equal(next.revision,1);assert.equal(next.directAccess,false);
  assert.equal(lab.setRule('visitor_database',false),false);assert.notEqual(lab.snapshot().result,null);
  assert.equal(lab.setRule('unknown',true),false);assert.equal(lab.setRule('__proto__',true),false);assert.equal(lab.setRule('app_database','false'),false);
  assert.deepEqual(lab.snapshot().seen,['broad','balanced']);
});
test('all outcomes can be explored without counting repeat tests and reset restores defaults',()=>{
  const lab=createSegmentationDemo();lab.test();lab.test();lab.setRule('app_database',false);lab.test();lab.setRule('app_database',true);lab.setRule('visitor_database',false);lab.test();
  assert.deepEqual(lab.snapshot().seen,['broad','broken','balanced']);
  const snapshot=lab.snapshot();snapshot.rules.app_database=false;snapshot.result.steps[0].state='changed';snapshot.seen.length=0;
  assert.equal(lab.snapshot().rules.app_database,true);assert.equal(lab.snapshot().result.steps[0].state,'allowed');assert.equal(lab.snapshot().seen.length,3);
  lab.reset();assert.equal(lab.snapshot().result,null);assert.equal(lab.snapshot().revision,0);assert.equal(lab.snapshot().seen.length,0);assert.ok(Object.values(lab.snapshot().rules).every(Boolean));
});
