const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),ctx={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'dist/assets/content.js'),'utf8'),ctx);
const data=ctx.window.MYCT_DATA;
test('three local teaching clips have controls, captions, transcripts and no autoplay',()=>{
 const clips=data.lessons.filter(l=>l.lessonClipHtml);
 assert.deepEqual(Array.from(clips,l=>l.id),['essentials-8','essentials-9','cloud-7']);
 for(const l of clips){
  const html=l.lessonClipHtml;
  assert.match(html,/<video controls playsinline preload="none"/);
  assert.doesNotMatch(html,/autoplay|<iframe|<script|https?:\/\//);
  assert.match(html,/<track kind="captions"[^>]*srclang="en"/);
  assert.match(html,/Read the transcript and visual description/);
  const page=fs.readFileSync(path.join(root,'dist',l.url,'index.html'),'utf8');
  const expectedPanel = l.id === 'essentials-8' ? 'recap' : 'learn';
  const panelStart = page.indexOf(`data-lesson-panel="${expectedPanel}"`);
  assert.ok(panelStart >= 0 && page.indexOf(html) > panelStart);
  const nextPanel = page.indexOf('data-lesson-panel=', panelStart + 1);
  assert.ok(nextPanel < 0 || page.indexOf(html) < nextPanel);
  assert.equal(page.split(html).length, 2);
  for(const [,asset] of html.matchAll(/(?:src|poster)="(\/assets\/lesson-clips\/[^\"]+)"/g))assert.ok(fs.statSync(path.join(root,'dist',asset)).size>0,asset);
  const vtt=fs.readFileSync(path.join(root,'dist',html.match(/src="([^\"]+\.vtt)"/)[1]),'utf8');
  assert.ok(vtt.startsWith('WEBVTT'));
  assert.equal((vtt.match(/ --> /g)||[]).length,3);
 }
});
test('switching lesson stages pauses teaching videos before hiding the Learn panel',()=>{
 const app=fs.readFileSync(path.join(root,'dist/assets/app.js'),'utf8');
 const start=app.indexOf('  function showLessonStage('),end=app.indexOf('\n  }',start);
 let paused=0;const panels=[{dataset:{lessonPanel:'learn'}},{dataset:{lessonPanel:'try'}},{dataset:{lessonPanel:'recap'}}];
 const c={window:{},document:{body:{dataset:{lesson:'essentials-8'}}},$$:selector=>selector==='.lesson-clip video'?[{pause(){paused++}}]:selector==='[data-lesson-panel]'?panels:[]};
 vm.createContext(c);vm.runInContext(app.slice(start,end+4),c);c.showLessonStage('try',false);
 assert.equal(paused,1);assert.equal(panels[0].hidden,true);assert.equal(panels[1].hidden,false);
});
