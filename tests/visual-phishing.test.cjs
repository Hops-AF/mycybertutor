const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {createPhishingDemo,MESSAGES,EVIDENCE}=require('../dist/assets/visual-phishing.js');
test('revealing clues does not claim independent verification',()=>{
 const lab=createPhishingDemo();
 for(const key of EVIDENCE)lab.inspect(key);
 lab.inspect('sender');lab.inspect('invalid');
 const s=lab.snapshot();assert.equal(s.inspected.length,3);assert.equal(s.verified,false);assert.equal(s.canReport,true);assert.deepEqual(s.investigated,[]);
});
test('a report can flag either message for review without investigation or proof',()=>{
 const lab=createPhishingDemo();
 assert.equal(lab.report(),true);assert.equal(lab.snapshot().reported,true);assert.equal(lab.snapshot().verified,false);assert.equal(lab.snapshot().canReport,false);assert.equal(lab.report(),false);
 lab.select('receipt');assert.equal(lab.snapshot().canReport,true);assert.equal(lab.report(),true);assert.equal(lab.snapshot().verified,false);
 assert.deepEqual(lab.snapshot().investigated,[]);
});
test('each message retains only its own inspected evidence and account comparison',()=>{
 const lab=createPhishingDemo();lab.inspect('sender');lab.verify();lab.report();
 lab.select('receipt');assert.deepEqual(lab.snapshot().inspected,[]);assert.equal(lab.snapshot().verified,false);assert.equal(lab.snapshot().reported,false);
 lab.inspect('destination');lab.verify();assert.equal(lab.snapshot().canReport,true);assert.equal(lab.snapshot().reported,false);
 lab.select('urgent');assert.deepEqual(lab.snapshot().inspected,['sender']);assert.equal(lab.snapshot().verified,true);assert.equal(lab.snapshot().reported,true);
});
test('investigation milestones require all clues plus a separate portal check and count once',()=>{
 const lab=createPhishingDemo();
 for(const m of MESSAGES){lab.select(m.id);lab.verify();for(const key of EVIDENCE)lab.inspect(key);lab.verify();lab.inspect('sender');}
 assert.deepEqual(lab.snapshot().investigated,['urgent','receipt']);
 lab.select('unknown');assert.equal(lab.snapshot().selected,'receipt');
 const s=lab.snapshot();s.inspected.length=0;s.investigated.push('fake');s.sample.from='changed.example';
 assert.equal(lab.snapshot().inspected.length,3);assert.equal(lab.snapshot().investigated.length,2);assert.equal(lab.snapshot().sample.from,'receipts@harbor.example');
 lab.reset();assert.equal(lab.snapshot().selected,'urgent');assert.deepEqual(lab.snapshot().inspected,[]);assert.equal(lab.snapshot().verified,false);assert.equal(lab.snapshot().reported,false);assert.deepEqual(lab.snapshot().investigated,[]);
});
test('practice has no outgoing message links, storage, real report, or looping animation',()=>{
 const script=readFileSync(join(__dirname,'../dist/assets/visual-phishing.js'),'utf8');
 const css=readFileSync(join(__dirname,'../dist/assets/visual-phishing.css'),'utf8');
 assert.doesNotMatch(script,/\bfetch\s*\(|localStorage|sessionStorage|setInterval|setTimeout|gtag\s*\(|href=/);
 assert.match(script,/aria-live="polite"/);assert.match(script,/aria-pressed/);assert.match(script,/report suspected phishing before proving it/);
 assert.match(css,/prefers-reduced-motion/);assert.doesNotMatch(css,/infinite/);
});

test('resuming restores the selected message and the independent evidence collected for each message',()=>{
  const lab=createPhishingDemo();
  lab.inspect('sender');lab.report();
  lab.select('receipt');lab.inspect('destination');lab.verify();
  const restored=createPhishingDemo();
  restored.restore(JSON.parse(JSON.stringify(lab.checkpoint())));
  assert.deepEqual(restored.snapshot(),lab.snapshot());
  lab.select('urgent');restored.select('urgent');
  assert.deepEqual(restored.snapshot(),lab.snapshot());
  restored.restore(null);
  assert.deepEqual(restored.snapshot(),createPhishingDemo().snapshot());
});
