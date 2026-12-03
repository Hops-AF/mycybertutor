const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function setup({host='learning.example',choice=null,id='G-TEST123',blocked=false,policy=null,signal=false,fetchPolicy=null,progress=null,lesson='essentials-1',search='',useShippedConfig=false}={}){
 const elements=new Map(),scripts=[],listeners={},cookies=[],store=new Map(),reloads=[];
 if(progress)store.set('mycybertutor.progress.v1',JSON.stringify(progress));
 if(choice)store.set('mycybertutor.analytics-consent.v1',JSON.stringify(choice));
 function node(){return {dataset:{},setAttribute(){},addEventListener(){},remove(){elements.delete(this.id)},append(n){elements.set(n.id,n)},querySelector(){return {addEventListener(){},setAttribute(){},dataset:{},textContent:''}},querySelectorAll(){return []},showModal(){this.open=true},close(){this.open=false}}}
 const document={title:'MyCyberTutor',referrer:'https://example.com/private?q=secret',head:{append:n=>scripts.push(n)},body:Object.assign(node(),{dataset:{lesson}}),createElement:node,querySelector:s=>s==='.site-footer'?{append:n=>elements.set(n.id,n)}:elements.get(s.slice(1)),querySelectorAll:()=>[],addEventListener:(k,f)=>listeners[k]=f};
 Object.defineProperty(document,'cookie',{get:()=> 'myct_ga=123; myct_ga_TEST=456; unrelated=keep',set:v=>cookies.push(v)});
 const window={MYCT_ANALYTICS_CONFIG:{measurementId:id,hosts:['learning.example']},addEventListener:(k,f)=>listeners[k]=f};
 const c={window,document,navigator:{globalPrivacyControl:signal},AbortSignal,fetch:fetchPolicy||(()=>Promise.resolve({ok:true,json:async()=>policy})),location:{hostname:host,search,pathname:'/',origin:'https://'+host,reload:()=>reloads.push(true)},localStorage:{getItem:k=>{if(blocked)throw Error();return store.get(k)},setItem:(k,v)=>{if(blocked)throw Error();store.set(k,v)}},URL,URLSearchParams,Date,Set,Map};
 vm.createContext(c);
 const files=useShippedConfig?['content.js','analytics-config.js','analytics.js']:['content.js','analytics.js'];
 for(const f of files)vm.runInContext(fs.readFileSync('dist/assets/'+f,'utf8'),c);
 const click=value=>listeners.click({target:{closest:s=>s==='[data-analytics-choice]'?{dataset:{analyticsChoice:value}}:null}});
 return {window,scripts,cookies,store,reloads,elements,listeners,click,events:()=>Array.from(window.dataLayer||[],a=>Array.from(a)).filter(a=>a[0]==='event')};
}
test('no Google tag or events before consent, on decline, or on local previews',async()=>{
 const a=setup();assert.equal(a.scripts.length,0);await new Promise(setImmediate);assert.ok(a.elements.has('analytics-footer'));assert.equal(a.elements.has('analytics-banner'),false);assert.equal(a.window.MYCT_ANALYTICS.track('lesson_complete',{lesson_id:'essentials-1'}),false);a.click('denied');assert.equal(a.scripts.length,0);assert.equal(a.events().length,0);
 for(const options of [{host:'localhost',choice:{value:'granted',at:Date.now()}},{id:''},{choice:{value:'denied',at:Date.now()}}])assert.equal(setup(options).scripts.length,0);
});
test('consent loads once, scrubs URLs and private fields, validates catalog IDs, and never replays old progress',()=>{
 const a=setup();a.click('granted');a.click('granted');assert.equal(a.scripts.length,1);assert.equal(a.events().filter(e=>e[1]==='page_view').length,1);
 const t=a.window.MYCT_ANALYTICS.track;t('lesson_complete',{lesson_id:'essentials-1',name:'Private Name',score:99,answers:['secret'],draft:'private'});assert.equal(t('lesson_complete',{lesson_id:'private text'}),false);assert.equal(t('unknown',{secret:1}),false);t('lesson_start',{lesson_id:'essentials-1'});
 assert.equal(a.events().filter(e=>e[1]==='lesson_start').length,1);assert.equal(a.events().filter(e=>e[1]==='lesson_complete').length,1);const out=JSON.stringify(a.events());assert.doesNotMatch(out,/Private Name|secret|draft|answers|score|private\?/);assert.match(out,/https:\/\/example.com\//);
});
test('withdrawal stops new events, clears only analytics cookies and unloads the tag',()=>{
 const a=setup({choice:{value:'granted',at:Date.now()}});a.click('denied');assert.equal(a.window['ga-disable-G-TEST123'],true);assert.equal(a.reloads.length,1);assert.ok(a.cookies.length);assert.ok(a.cookies.every(c=>c.startsWith('myct_ga')));assert.equal(a.window.MYCT_ANALYTICS.track('quiz_start',{quiz_mode:'quick'}),false);
});
test('expired or invalid consent is not trusted and blocked storage still supports a session choice',()=>{
 for(const at of [Date.now()-181*864e5,Date.now()+864e5])assert.equal(setup({choice:{value:'granted',at}}).scripts.length,0);
 const a=setup({blocked:true});a.click('granted');assert.equal(a.scripts.length,1);a.click('denied');assert.equal(a.reloads.length,1);
});
test('other tab consent revocation stops this tab too',()=>{
 const a=setup({choice:{value:'granted',at:Date.now()}});a.store.clear();a.listeners.storage({key:'mycybertutor.analytics-consent.v1'});assert.equal(a.reloads.length,1);assert.equal(a.window['ga-disable-G-TEST123'],true);
});

const settle=()=>new Promise(setImmediate);
test('beginner funnel records route entry and only the matching lesson completions',()=>{
 const steps = [
  ['essentials-3', 'beginner_phishing_complete'],
  ['essentials-2', 'beginner_mfa_complete'],
  ['essentials-8', 'beginner_recovery_complete'],
 ];
 const choice = {value:'granted',at:Date.now()};
 const search = '?route=beginner&private=omitted';
 const funnelEvents = a => a.events().map(e=>e[1]).filter(name=>name.startsWith('beginner_'));
 for (const [lesson, event] of steps) {
  const a = setup({lesson, search, choice});
  a.window.MYCT_ANALYTICS.track('lesson_complete',{lesson_id:lesson,answer:'private'});
  assert.deepEqual(funnelEvents(a), lesson === 'essentials-3' ? ['beginner_route_start',event] : [event]);
  assert.doesNotMatch(JSON.stringify(a.events()), /omitted|private/);
  const library = setup({lesson,choice});
  library.window.MYCT_ANALYTICS.track('lesson_complete',{lesson_id:lesson});
  assert.deepEqual(funnelEvents(library),[]);
 }
 const started = setup({lesson:'essentials-3',search,choice,progress:{version:1,completed:['essentials-3']}});
 assert.deepEqual(funnelEvents(started),[]);
 for(const host of ['127.0.0.1','preview.example']){
  const preview = setup({host,lesson:'essentials-3',search,choice});
  assert.equal(preview.window.MYCT_ANALYTICS.track('lesson_complete',{lesson_id:'essentials-3'}),false);
  assert.equal(preview.scripts.length,0);
  assert.deepEqual(preview.events(),[]);
 }
});
test('U.S. starts without popup but does not fabricate saved consent',async()=>{
 const a=setup({policy:{mode:'us-opt-out',version:1}});assert.equal(a.scripts.length,0);await settle();assert.equal(a.scripts.length,1);assert.equal(a.elements.has('analytics-banner'),false);assert.equal(a.store.size,0);a.click('denied');assert.equal(a.window['ga-disable-G-TEST123'],true);assert.equal(a.reloads.length,1);
});
test('non-US, malformed, rejected and unavailable policies remain opt-in',async()=>{
 for(const policy of [{mode:'opt-in',version:1},{mode:'us-opt-out',version:2},{mode:'US'},null]){const a=setup({policy});await settle();assert.equal(a.scripts.length,0);assert.ok(a.elements.has('analytics-footer'));assert.equal(a.elements.has('analytics-banner'),false);}
 const a=setup({fetchPolicy:()=>Promise.reject(new Error('timeout'))});await settle();assert.equal(a.scripts.length,0);assert.ok(a.elements.has('analytics-footer'));assert.equal(a.elements.has('analytics-banner'),false);
});
test('saved declines including old ones, and browser privacy signals override U.S. default',async()=>{
 for(const options of [{choice:{value:'denied',at:Date.now()-400*864e5}},{signal:true},{signal:true,choice:{value:'granted',at:Date.now()}}]){const a=setup({...options,policy:{mode:'us-opt-out',version:1}});await settle();assert.equal(a.scripts.length,0);a.click('granted');if(options.signal)assert.equal(a.scripts.length,0);}
});
test('late U.S. response cannot override opt-out or load twice after explicit consent',async()=>{
 for(const choice of ['denied','granted']){let resolve;const a=setup({fetchPolicy:()=>new Promise(r=>resolve=r)});a.click(choice);resolve({ok:true,json:async()=>({mode:'us-opt-out',version:1})});await settle();assert.equal(a.scripts.length,choice==='denied'?0:1);}
});

test('challenge measurement uses fixed IDs and does not disclose decisions or answers',()=>{
 const a=setup();a.click('granted');const t=a.window.MYCT_ANALYTICS.track;
 for(const name of ['challenge_start','challenge_complete','challenge_lesson_open']){
  assert.equal(t(name,{challenge_id:'fake-store',entry_point:'reel',answer:'secret-answer'}),true);
  assert.equal(t(name,{challenge_id:'code-chat',entry_point:'reel',answer:'secret-answer'}),true);
  assert.equal(t(name,{challenge_id:'fake-recruiter',entry_point:'reel',answer:'secret-answer'}),true);
  assert.equal(t(name,{challenge_id:'packet-journey',entry_point:'site',settings:'private-settings'}),true);
  assert.equal(t(name,{challenge_id:'signal-run',entry_point:'site',controls:'private-controls'}),true);
  assert.equal(t(name,{challenge_id:'data-rescue',entry_point:'site',controls:'private-controls',backup:'private-backup'}),true);
  assert.equal(t(name,{challenge_id:'fake-store',entry_point:'arbitrary-url'}),false);
  assert.equal(t(name,{challenge_id:'private-text',entry_point:'site'}),false);
 }
 assert.doesNotMatch(JSON.stringify(a.events()),/secret-answer|arbitrary-url|private-text|private-controls|private-backup|private-settings/);
 const b=setup({choice:{value:'denied',at:Date.now()}});
 assert.equal(b.window.MYCT_ANALYTICS.track('challenge_start',{challenge_id:'fake-store',entry_point:'site'}),false);
});

 test('return measurement uses arrival progress rather than actions during a delayed policy lookup',async()=>{
  let resolve;
  const a=setup({fetchPolicy:()=>new Promise(r=>resolve=r)});
  a.store.set('mycybertutor.progress.v1',JSON.stringify({version:1,missions:{'fake-store':'started'}}));
  resolve({ok:true,json:async()=>({mode:'us-opt-out',version:1})});await settle();
  assert.equal(a.events().filter(e=>e[1]==='learning_return').length,0);
  const b=setup({progress:{version:1,missions:{'fake-store':'complete'}},policy:{mode:'us-opt-out',version:1}});await settle();
  assert.equal(b.events().filter(e=>e[1]==='learning_return').length,1);
  assert.equal(b.events().filter(e=>e[1]==='challenge_complete').length,0);
 });

test('owner test visits are excluded even with consent',()=>{const a=setup({search:'?internal=on',choice:{value:'granted',at:Date.now()}});assert.equal(a.scripts.length,0);assert.equal(a.events().length,0);assert.equal(a.store.get('myct:internal'),'1');});

test('the shipped configuration stays silent even with a prior opt-in',async()=>{
 for(const host of ['localhost','learning.example','mycybertutor.com']){
  let requests=0;
  const a=setup({host,useShippedConfig:true,choice:{value:'granted',at:Date.now()},fetchPolicy:()=>{requests++;return Promise.resolve();}});
  await settle();a.click('granted');
  assert.equal(requests,0);
  assert.equal(a.scripts.length,0);
  assert.equal(a.window.MYCT_ANALYTICS.track('lesson_complete',{lesson_id:'essentials-1'}),false);
  assert.deepEqual(a.events(),[]);
 }
});
