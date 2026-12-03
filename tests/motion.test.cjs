const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const script=fs.readFileSync(require('node:path').join(__dirname,'../dist/assets/lesson-motion.js'),'utf8');
function harness(reduce=false){
  const nodes=new Map(), events={}, timers=new Map(); let seq=0;
  const classes=()=>{const s=new Set();return {add:x=>s.add(x),remove:x=>s.delete(x),contains:x=>s.has(x),toggle:(x,v)=>v?s.add(x):s.delete(x)};};
  const node=()=>({textContent:'',hidden:true,disabled:false,classList:classes(),setAttribute(k,v){this[k]=v;}});
  const steps=Array.from({length:4},(_,i)=>({dataset:{node:String(i%3),token:`Token ${i}`},querySelector:s=>({textContent:s==='strong'?`Heading ${i}`:`Explanation ${i}`})}));
  const targets=Array.from({length:3},node);
  const stepButtons=steps.map(node);
  const el={isConnected:true,dataset:{},classList:classes(),style:{setProperty(){}},
    querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s);},
    querySelectorAll(s){return s==='.motion-transcript li'?steps:s==='[data-motion-step]'?stepButtons:targets;},
    addEventListener(k,f){events['el:'+k]=f;},closest(){return null;}};
  const reduced={matches:reduce,addEventListener(k,f){events.reduced=f;}};
  const document={hidden:false,querySelectorAll:()=>el.isConnected&&!el.classList.contains('motion-ready')?[el]:[],addEventListener:(k,f)=>events[k]=f};
  const window={matchMedia:()=>reduced};
  const context={document,window,setTimeout:f=>{timers.set(++seq,f);return seq;},clearTimeout:id=>timers.delete(id)};
  vm.runInNewContext(script,context);
  return {el,nodes,timers,document,reduced,events,window,stepButtons,
    click(action){events['el:click']({target:{closest:()=>({dataset:{motion:action},disabled:false})}});},
    chooseStep(i){events['el:click']({target:{closest:()=>({dataset:{motionStep:String(i)},disabled:false})}});},
    tick(){const [id,fn]=timers.entries().next().value;timers.delete(id);fn();}};
}
test('motion is opt-in, bounded, replayable, and independent of learning progress',()=>{
 const h=harness(); assert.equal(h.timers.size,0);assert.equal(h.el.dataset.step,'0');
 h.click('play');assert.equal(h.timers.size,1);h.tick();assert.equal(h.el.dataset.step,'1');
 h.click('play');assert.equal(h.timers.size,0);h.click('next');assert.equal(h.el.dataset.step,'2');
 h.click('play');h.tick();assert.equal(h.el.dataset.step,'3');assert.equal(h.timers.size,0);
 assert.equal(h.nodes.get('[data-motion="play"]').textContent,'Replay sequence');
 h.click('play');assert.equal(h.el.dataset.step,'0');h.click('reset');assert.equal(h.timers.size,0);
 assert.doesNotMatch(script,/localStorage|fetch\(|MYCT_ANALYTICS|completed\.push/);
});
test('reduced motion uses manual steps and stops already-running playback',()=>{
 const h=harness(true);assert.equal(h.nodes.get('[data-motion="play"]').hidden,true);
 h.click('play');assert.equal(h.timers.size,0);h.click('next');assert.equal(h.el.dataset.step,'1');
 h.reduced.matches=false;h.events.reduced();h.click('play');assert.equal(h.timers.size,1);
 h.reduced.matches=true;h.events.reduced();assert.equal(h.timers.size,0);
});
test('background tabs, closed dialogs, and removed lesson views stop timers',()=>{
 const h=harness();h.click('play');h.document.hidden=true;h.events.visibilitychange();assert.equal(h.timers.size,0);
 h.document.hidden=false;h.click('play');h.events.close();assert.equal(h.timers.size,0);
 h.click('play');h.el.isConnected=false;h.window.MYCT_MOTION.mount();assert.equal(h.timers.size,0);
});

test('step controls jump to the transcript step and expose the current selection', () => {
 const h=harness();
 assert.equal(h.nodes.get('.motion-step-picker').hidden, false);
 h.click('play');
 h.chooseStep(3);
 assert.equal(h.el.dataset.step, '3');
 assert.equal(h.nodes.get('.motion-step-title').textContent, 'Heading 3');
 assert.equal(h.nodes.get('.motion-count').textContent, '4 / 4');
 assert.deepEqual(h.stepButtons.map(button=>button['aria-pressed']), ['false','false','false','true']);
 assert.equal(h.timers.size, 0);
 h.click('back');
 assert.equal(h.stepButtons[2]['aria-pressed'], 'true');
});
