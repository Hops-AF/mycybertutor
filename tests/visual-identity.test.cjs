const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {signInResult,createIdentityDemo}=require('../dist/assets/visual-identity.js');
test('a stolen reused password passes the modeled password-only sign-in',()=>{
  const r=signInResult('shared','none');assert.equal(r.accepted,true);assert.equal(r.passwordMatches,true);assert.equal(r.factors,1);assert.equal(r.mfa,false);
});
test('a unique password stops the attempt before an extra factor is reached',()=>{
  for(const method of ['none','question','code','key']){const r=signInResult('unique',method);assert.equal(r.accepted,false);assert.equal(r.passwordMatches,false);assert.equal(r.outcome,'password-stopped');assert.equal(r.secondCheck,'Not reached');}
});
test('a security question can hold this attempt but is not a second factor type',()=>{
  const r=signInResult('shared','question');assert.equal(r.accepted,false);assert.equal(r.outcome,'question-held');assert.equal(r.factors,1);assert.equal(r.mfa,false);assert.match(r.explanation,/answer was not stolen/);
});
test('code and key require possession evidence absent from a password-only theft',()=>{
  for(const method of ['code','key']){const r=signInResult('shared',method);assert.equal(r.accepted,false);assert.equal(r.passwordMatches,true);assert.equal(r.outcome,'factor-held');assert.equal(r.factors,2);assert.equal(r.mfa,true);}
  assert.match(signInResult('shared','code').explanation,/can still be phished/);assert.match(signInResult('shared','key').explanation,/supported service/);
});
test('configuration changes invalidate evidence; observations reflect tests rather than selections',()=>{
  const lab=createIdentityDemo();assert.equal(lab.snapshot().result,null);lab.test();lab.test();assert.deepEqual(lab.snapshot().seen,['reuse']);
  lab.setPassword('unique');assert.equal(lab.snapshot().result,null);assert.deepEqual(lab.snapshot().seen,['reuse']);lab.test();
  lab.setMethod('key');assert.equal(lab.snapshot().result,null);lab.test();assert.deepEqual(lab.snapshot().seen,['reuse','unique']);
  lab.setPassword('shared');lab.test();assert.deepEqual(lab.snapshot().seen,['reuse','unique','mfa']);
  lab.setMethod('question');lab.test();assert.equal(lab.snapshot().seen.length,3);
  const s=lab.snapshot();s.result.accepted=true;s.seen.push('fake');assert.equal(lab.snapshot().result.accepted,false);assert.equal(lab.snapshot().seen.length,3);
  assert.equal(lab.setMethod('unknown'),false);assert.equal(lab.setPassword('unknown'),false);assert.equal(signInResult('unknown','none'),null);
  lab.reset();assert.equal(lab.snapshot().password,'shared');assert.equal(lab.snapshot().method,'none');assert.equal(lab.snapshot().result,null);assert.deepEqual(lab.snapshot().seen,[]);
});
test('practice accepts no secret input, makes no network call, and bounds animation',()=>{
  const js=readFileSync(join(__dirname,'../dist/assets/visual-identity.js'),'utf8'),css=readFileSync(join(__dirname,'../dist/assets/visual-identity.css'),'utf8');
  assert.doesNotMatch(js,/<input|<textarea|\bfetch\s*\(|localStorage|sessionStorage|setInterval|setTimeout|gtag\s*\(/);
  assert.match(js,/aria-pressed/);assert.match(js,/aria-live="polite"/);assert.match(css,/prefers-reduced-motion/);assert.doesNotMatch(css,/infinite/);
});

test('resuming preserves configured defenses, collected observations, and whether the current setup was tested',()=>{
  const lab=createIdentityDemo();
  lab.test();
  lab.setMethod('code');
  let resumed=createIdentityDemo();
  resumed.restore(lab.checkpoint());
  assert.deepEqual(resumed.snapshot(),lab.snapshot());
  resumed.test();
  const tested=resumed.snapshot();
  const saved=JSON.parse(JSON.stringify(resumed.checkpoint()));
  resumed.reset();
  resumed.restore(saved);
  assert.deepEqual(resumed.snapshot(),tested);
  resumed.restore(null);
  assert.deepEqual(resumed.snapshot(),createIdentityDemo().snapshot());
});
