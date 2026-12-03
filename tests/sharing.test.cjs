const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const root = join(__dirname,'..');
const context = {window:{}};
vm.createContext(context);
for(const file of ['content.js','share.js']) vm.runInContext(readFileSync(join(root,'dist/assets',file),'utf8'),context);
const D=context.window.MYCT_DATA, S=context.window.MYCT_SHARE;
const progress={completed:['essentials-1','essentials-2','essentials-3','essentials-4','essentials-5'],
  known:['term-1'],labs:['phishing'],lastLesson:'essentials-5',
  quizzes:[{mode:'quiz',score:18,total:20,date:'2026-09-19T12:00:00Z'},
    {mode:'assessment',score:8,total:8,date:'2026-09-19T12:01:00Z'}],privateNote:'never share this'};

test('only selected milestones leave the app; score is opt-in and assessment is excluded',()=>{
  const before=JSON.stringify(progress);
  const message=S.createMessage(progress,D);
  assert.match(message.text,/5 of 94/);
  assert.doesNotMatch(message.text,/1 learning path complete/);
  assert.match(S.createMessage({...progress,completed:D.lessons.filter(l=>l.path==='essentials').map(l=>l.id)},D).text,/1 learning path complete/);
  assert.doesNotMatch(message.fullText,/90%|100%|essentials-5|2026-09|never share|term-1/);
  assert.match(S.createMessage(progress,D,true).text,/90%/);
  assert.equal(JSON.stringify(progress),before);
  const empty=S.createMessage({completed:[],quizzes:[]},D,true);
  assert.match(empty.text,/starting/);
  assert.doesNotMatch(empty.text,/complete|quiz|%/);
});

test('sharing targets encode the preview and use the public site URL without progress in it',()=>{
  const message=S.createMessage({...progress,completed:D.lessons.map(l=>l.id)},D,true);
  assert.ok(message.fullText.length<280);
  const links=S.links(message);
  assert.equal(new URL(links.x).searchParams.get('text'),message.text);
  assert.equal(new URL(links.x).searchParams.get('url'),'https://mycybertutor.com/');
  assert.equal(new URL(links.whatsapp).searchParams.get('text'),message.fullText);
  assert.equal(new URL(links.sms).searchParams.get('body'),message.fullText);
  assert.equal(new URL(links.facebook).searchParams.get('u'),message.url);
  assert.equal(new URL(links.linkedin).searchParams.get('url'),message.url);
  assert.equal(new URL(message.url).search,'');
});

test('unavailable clipboard and canceled or blocked share menus offer safe fallbacks',async()=>{
  const source=readFileSync(join(root,'dist/assets/app.js'),'utf8');
  const nodes=new Map();
  const h={window:{},currentView:'share',shareMessage:S.createMessage(progress,D),navigator:{},content:{},
    $:key=>{if(!nodes.has(key))nodes.set(key,{focus(){this.focused=true;},select(){this.selected=true;}});return nodes.get(key);}};
  vm.createContext(h);
  for(const name of ['copyShareMessage','shareNative']) {
    const start=source.indexOf(`  async function ${name}(`);
    vm.runInContext(source.slice(start,source.indexOf('\n  }',start)+4),h);
  }
  await h.copyShareMessage();
  assert.equal(h.$('#share-message').selected,true);
  assert.match(h.$('#share-status').textContent,/Automatic copying is unavailable/);
  h.navigator.share=async()=>{throw Object.assign(new Error('canceled'),{name:'AbortError'});};
  await h.shareNative();
  assert.match(h.$('#share-status').textContent,/canceled/);
  assert.equal(h.$('[data-action="share-native"]').disabled,false);
  h.navigator.share=async()=>{throw new Error('blocked');};
  await h.shareNative();
  assert.match(h.$('#share-status').textContent,/copy your message/);
  let sent;
  h.navigator.share=async data=>{sent=data;};
  await h.shareNative();
  assert.deepEqual(Object.keys(sent).sort(),['text','title','url']);
  assert.doesNotMatch(h.$('#share-status').textContent,/successfully sent|posted/i);
});
