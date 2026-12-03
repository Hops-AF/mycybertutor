const {test} = require('node:test');
const assert = require('node:assert/strict');
const {webcrypto} = require('node:crypto');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {EMAILS,emailResult,createEmailDemo,createSignatureDemo,createGrantDemo} = require('../dist/assets/visual-labs.js');

test('DMARC requires either passing mechanism to align, not just two passing checks',()=>{
  assert.equal(emailResult(EMAILS[0]).dmarcPass,true);
  const forged = emailResult(EMAILS[1]);
  assert.equal(forged.spfPass,true);
  assert.equal(forged.dkimPass,true);
  assert.equal(forged.spfAligned,false);
  assert.equal(forged.dkimAligned,false);
  assert.equal(forged.dmarcPass,false);
  const base = {from:'harbor.example',envelope:'other.example',dkim:'harbor.example',spfPass:false,dkimPass:true};
  assert.equal(emailResult(base).dmarcPass,true);
  assert.equal(emailResult({...base,envelope:'harbor.example',spfPass:true,dkimPass:false}).dmarcPass,true);
  assert.equal(emailResult({...base,envelope:'harbor.example',spfPass:false,dkimPass:false}).dmarcPass,false);
  assert.equal(emailResult({spfPass:true,dkimPass:true}).dmarcPass,false);
});

test('a lookalike can authenticate its own domain; inspecting is not lesson completion',()=>{
  assert.equal(emailResult(EMAILS[2]).dmarcPass,true);
  assert.notEqual(EMAILS[2].from,EMAILS[0].from);
  const lab = createEmailDemo();
  for(let i=0;i<3;i++) { lab.select(i); lab.inspect(); lab.inspect(); }
  assert.equal(lab.snapshot().count,3);
  lab.select(-1); lab.select(9); lab.select('0');
  assert.equal(lab.snapshot().selected,2);
  lab.snapshot().sample.from = 'mutated.example';
  assert.equal(lab.snapshot().sample.from,EMAILS[2].from);
  lab.reset(); assert.equal(lab.snapshot().count,0); assert.equal(lab.snapshot().inspected,false);
});

test('real signatures verify only the signed data with the matching public key',async()=>{
  const lab = await createSignatureDemo(webcrypto);
  assert.equal(lab.snapshot().result,null);
  assert.equal((await lab.verify()).result,true);
  const originalHash = lab.snapshot().hash;
  lab.changeFile(true);
  assert.equal(lab.snapshot().result,null);
  assert.notEqual(lab.snapshot().hash,originalHash);
  assert.equal((await lab.verify()).result,false);
  lab.changeFile(false); lab.selectKey('other');
  assert.equal(lab.snapshot().hash,originalHash);
  assert.notEqual(lab.snapshot().fingerprint,lab.snapshot().publisherFingerprint);
  assert.equal((await lab.verify()).result,false);
  assert.equal(lab.snapshot().explored,3);
  lab.selectKey('publisher'); assert.equal((await lab.verify()).result,true);
  lab.selectKey('__proto__'); assert.equal(lab.snapshot().key,'publisher');
  lab.reset(); assert.equal(lab.snapshot().result,null); assert.equal(lab.snapshot().explored,0);
});

test('verification cannot apply a stale result after inputs change',async()=>{
  const lab = await createSignatureDemo(webcrypto);
  const pending = lab.verify();
  lab.changeFile(true);
  await pending;
  assert.equal(lab.snapshot().result,null);
  assert.equal(lab.snapshot().explored,0);
  assert.equal((await lab.verify()).result,false);
});

test('unavailable browser cryptography is a recoverable interface error',async()=>{
  await assert.rejects(createSignatureDemo(null),/requires browser cryptography/);
});

test('narrowing grants preserves only the required scope; closing does not revoke',()=>{
  const lab = createGrantDemo();
  lab.apply(['calendar_read','unknown','calendar_read']);
  assert.deepEqual(lab.snapshot().scopes,['calendar_read']);
  assert.deepEqual(lab.snapshot().seen,['narrow']);
  lab.close();
  assert.equal(lab.snapshot().open,false);
  assert.equal(lab.snapshot().active,true);
  assert.equal(lab.request(),true);
  assert.equal(lab.snapshot().copiedEvents,1);
  assert.ok(lab.snapshot().seen.includes('closed'));
});

test('removing a connection blocks future modeled requests but preserves earlier copies',()=>{
  const lab = createGrantDemo();
  assert.equal(lab.request(),true);
  lab.remove();
  assert.equal(lab.snapshot().lastRequest,null);
  assert.equal(lab.request(),false);
  assert.equal(lab.snapshot().copiedEvents,1);
  lab.close();
  assert.equal(lab.snapshot().active,false);
  assert.match(lab.snapshot().message,/connection remains removed/);
  lab.apply(['calendar_read']);
  assert.equal(lab.snapshot().active,false);
  assert.equal(lab.request(),false);
  lab.reset();
  assert.equal(lab.snapshot().active,true);
  assert.equal(lab.snapshot().copiedEvents,0);
  assert.equal(lab.snapshot().seen.length,0);
});

test('missing read permission blocks reads without claiming the connection was removed',()=>{
  const lab = createGrantDemo();
  lab.apply(['contacts_read']);
  assert.equal(lab.request(),false);
  assert.equal(lab.snapshot().active,true);
  assert.equal(lab.snapshot().copiedEvents,0);
  lab.snapshot().scopes.push('calendar_read');
  assert.equal(lab.request(),false);
});

test('visual labs do not write completion, contact services, or start repeating motion',()=>{
  const script=readFileSync(join(__dirname,'../dist/assets/visual-labs.js'),'utf8');
  assert.doesNotMatch(script,/localStorage|sessionStorage|fetch\(|XMLHttpRequest|setInterval|setTimeout|requestAnimationFrame|completed\.push|MYCT_ANALYTICS/);
  assert.match(script,/role="status" aria-live="polite"/);
  assert.match(script,/aria-pressed/);
});
