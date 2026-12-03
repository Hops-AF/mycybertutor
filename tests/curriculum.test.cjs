// Data and application-logic checks. These do not claim browser UI coverage.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const root = join(__dirname, '..');
const dataContext = {window:{}};
vm.runInNewContext(readFileSync(join(root, 'dist/assets/content.js'), 'utf8'), dataContext);
vm.runInNewContext(readFileSync(join(root, 'dist/assets/learning.js'), 'utf8'), dataContext);
vm.runInNewContext(readFileSync(join(root, 'dist/assets/careers.js'), 'utf8'), dataContext);
vm.runInNewContext(readFileSync(join(root, 'dist/assets/missions.js'), 'utf8'), dataContext);
const missions = dataContext.window.MYCT_MISSIONS;
const careers = dataContext.window.MYCT_CAREERS;
const learning = dataContext.window.MYCT_LEARNING;
const D = JSON.parse(JSON.stringify(dataContext.window.MYCT_DATA));
const app = readFileSync(join(root, 'dist/assets/app.js'), 'utf8');
const {default: answerKeys} = require('../quiz-answer-data.mjs');
const plain = value => JSON.parse(JSON.stringify(value));
function functionSource(name) {
  const start = app.search(new RegExp(`  (?:async )?function ${name}\\(`));
  assert.ok(start >= 0, `Missing application function ${name}`);
  const end = app.indexOf('\n  }', start);
  return app.slice(start, end + 4);
}
function progressWidths(html, context) {
  const fills = [...html.matchAll(/aria-valuemax="(\d+)" aria-valuenow="(\d+)"><span data-progress-fill>/g)]
    .map(([, max, value]) => ({
      parentElement: {getAttribute: name => name === 'aria-valuemax' ? max : value},
      style: {}
    }));
  context.sizeProgressBars({querySelectorAll: () => fills});
  return fills.map(fill => fill.style.width);
}
function harness() {
  const nodes = new Map();
  const context = {
    D, learning, window:{MYCT_CAREERS:careers,MYCT_MISSIONS:missions}, document:{body:{dataset:{}}}, lessonById:new Map(D.lessons.map(l=>[l.id,l])), pathById:new Map(D.paths.map(p=>[p.id,p])),
    beginnerRouteIndex:-1, validTerms:new Set(D.flashcards.map(f=>f.id)), activeFilter:'all', storageAvailable:true,
    defaultState:()=>({version:1,completed:[],known:[],labs:[],quizzes:[],lastLesson:null}),
    $:selector=>{if(!nodes.has(selector)) nodes.set(selector,{value:'',innerHTML:'',focus(){},querySelectorAll(){return [];}}); return nodes.get(selector);},
    $$:()=>[], activeLessonStage:null, readLatestProgress(){}, persistState(){}, icon:()=>'', esc:v=>String(v), title:v=>`<h2>${v}</h2>`, sourceLinks:()=>'',
    lessonQuiz:()=>'<section>check-in</section>', content:{}, save(){}, toast(){}, dialog:{open:false},
    location:{assign(url){context.navigation=url;}}, showLessonStage(stage){context.stage=stage;},
    setView(name,html){context.view={name,html};}, shuffle:items=>[...items].reverse(),
    renderQuiz(){context.currentView='quiz';}, quiz:null, lessonSelection:null,
    lessonChecked:false, lessonCorrect:false, currentLesson:null, currentView:'',
    async submitAnswer(id, mode){return answerKeys[id][['quick','review'].includes(mode) ? 'practice' : 'quiz'];},
  };
  context.state=context.defaultState();
  context.pathLessons=id=>D.lessons.filter(l=>l.path===id);
  context.completedIn=id=>context.pathLessons(id).filter(l=>context.state.completed.includes(l.id)).length;
  context.nextIn=id=>context.pathLessons(id).find(l=>!context.state.completed.includes(l.id))||context.pathLessons(id)[0];
  vm.createContext(context);
  vm.runInContext(app.match(/  const beginnerRoute = \[[\s\S]+?\];/)[0], context);
  for(const name of ['sizeProgressBars','finishedBeginnerFocus','nextBeginnerLesson','beginnerFollowUp','validState','renderPaths','viewCourse','viewLesson','beginLesson','renderLessonCheckin','learningFocus','nextLearningFocus','beginnerContinueLabel','focusAction','rememberCheckpoint','beginnerLessonUrl','checkLesson','completeLesson','startQuiz','viewProgress','checkQuiz','quizNext','quizResults'])
    vm.runInContext(functionSource(name),context);
  return context;
}

test('curriculum has complete lessons, unambiguous answer indexes, and valid references',()=>{
  assert.equal(D.lessons.length,94);
  assert.equal(D.flashcards.length,52);
  assert.equal(new Set(D.lessons.map(l=>l.id)).size,94);
  assert.equal(new Set(D.flashcards.map(f=>f.id)).size,52);
  for(const p of D.paths) {
    const lessons=D.lessons.filter(l=>l.path===p.id);
    assert.deepEqual(lessons.map(l=>l.id),Array.from({length:p.career?10:({essentials:29,networks:8,cloud:7,soc:6,systems:7,web:7}[p.id])},(_,i)=>`${p.id}-${i+1}`));
  }
  for(const l of D.lessons) {
    assert.ok(D.paths.some(p=>p.id===l.path));
    for(const field of ['title','intro','example','takeaway']) assert.ok(l[field].trim());
    assert.ok(l.points.length>=3);
    assert.equal(new Set(l.quiz.options).size,4);
    for (const kind of ['quiz', 'practice']) {
      const key = answerKeys[l.id][kind];
      assert.ok(Number.isInteger(key.answer) && key.answer >= 0 && key.answer < l[kind].options.length);
      assert.ok(l[kind].question && key.explanation);
      assert.equal(l[kind].answer, undefined);
      assert.equal(l[kind].explanation, undefined);
    }
    assert.ok(l.sources.length);
    for(const ref of l.sources) assert.ok(D.sources[ref]?.url.startsWith('https://'));
  }
  for(const f of D.flashcards) assert.ok(D.lessons.some(l=>l.id===f.lesson));
  assert.equal(D.flashcards.find(f=>f.id==='term-1').term,'Confidentiality');
  assert.equal(D.flashcards.find(f=>f.id==='term-24').term,'Recovery');
});

test('existing progress keeps all 12 completed lessons, 24 known cards, and quiz history',()=>{
  const h=harness();
  const old={version:1,completed:['essentials','networks','cloud','soc'].flatMap(path=>[1,2,3].map(i=>`${path}-${i}`)),
    known:Array.from({length:24},(_,i)=>`term-${i+1}`),labs:['phishing','triage'],
    quizzes:[{mode:'quiz',total:12,score:10,date:'2026-09-18T12:00:00Z'},
      {mode:'assessment',total:8,score:6,date:'2026-09-18T12:01:00Z'}],lastLesson:'soc-3'};
  assert.deepEqual(plain(h.validState(old,true)),old);
  h.state=h.validState(old,true);
  assert.equal(h.nextIn('essentials').id,'essentials-4');
  h.viewProgress();
  assert.match(h.view.html,/12<small[^>]*> \/ 94/);
  assert.match(h.view.html,/24<small[^>]*> \/ 52/);
  assert.match(h.view.html,/3 of 29/);
  assert.ok(progressWidths(h.view.html, h).includes('50%'));
  h.renderPaths();
  assert.match(h.$('#path-grid').innerHTML,/Continue · 3\/29 complete/);
});

test('expanded quiz results survive save and reload while invalid records are rejected',()=>{
  const h=harness();
  const record={mode:'quiz',total:20,score:18,date:'2026-09-19T12:00:00Z'};
  const state={...h.defaultState(),quizzes:[record,{...record,total:D.lessons.length+1},{...record,score:21}]};
  const first=h.validState(state,true);
  assert.deepEqual(plain(first.quizzes),[record]);
  assert.deepEqual(plain(h.validState(JSON.parse(JSON.stringify(first)),true).quizzes),[record]);
  assert.throws(()=>h.validState({version:99},true),/not a supported/);
});

test('every lesson on its page requires a correct answer and completes once',async()=>{
  for(const l of D.lessons) {
    const h=harness();
    if (!D.paths.find(p=>p.id===l.path).career) { h.viewCourse(l.path); assert.match(h.view.html,new RegExp(`${h.pathLessons(l.path).length} short lessons`)); }
    h.viewLesson(l.id);
    assert.equal(h.navigation,l.url);
    h.beginLesson(l.id);
    assert.equal(h.state.lastLesson,l.id);
    h.lessonSelection=(answerKeys[l.id].quiz.answer+1)%4;
    const events=[];
    h.window.MYCT_ANALYTICS={track:(name,params)=>events.push([name,params])};
    await h.checkLesson();
    assert.equal(h.state.completed.length,0);
    h.beginLesson(l.id);
    h.lessonSelection=answerKeys[l.id].quiz.answer;
    await h.checkLesson();
    assert.deepEqual(plain(h.state.completed),[l.id]);
    assert.match(h.$('#lesson-actions').innerHTML,/data-lesson-stage="recap"/);
    assert.match(h.$('#lesson-feedback').innerHTML,/Correct. Lesson saved/);
    await h.checkLesson();
    h.completeLesson(l);
    assert.deepEqual(plain(events),[['lesson_complete',{lesson_id:l.id}]]);
    h.state=h.validState(plain(h.state));
    h.beginLesson(l.id);
    assert.match(h.$('#lesson-checkin').innerHTML,/You completed this lesson/);
  }
});

test('lesson stage navigation scrolls the visible panel and preserves native hash entry',()=>{
  const h=harness();
  h.document.body.dataset.lesson='essentials-3';
  const events=[];
  const panels=['learn','try','recap'].map(stage=>({
    dataset:{lessonPanel:stage},
    querySelector(selector) {
      return selector==='.stage-heading' ? {focus:({preventScroll})=>events.push(['focus',stage,preventScroll])} : null;
    },
    scrollIntoView({block,behavior}) { events.push(['scroll',stage,block,behavior]); }
  }));
  h.$$=selector=>selector==='[data-lesson-panel]' ? panels : [];
  h.$=selector=>panels.find(panel=>selector===`[data-lesson-panel="${panel.dataset.lessonPanel}"]`);
  h.location={pathname:'/lessons/recognize-and-avoid-phishing/',search:''};
  h.history={replaceState(_state,_title,url){events.push(['url',url]);}};
  vm.runInContext(functionSource('showLessonStage'),h);

  h.showLessonStage('try',false);
  assert.deepEqual(panels.map(panel=>panel.hidden),[true,false,true]);
  assert.deepEqual(events,[]);

  h.showLessonStage('learn');
  assert.deepEqual(panels.map(panel=>panel.hidden),[false,true,true]);
  assert.deepEqual(events,[['url',h.location.pathname+'#learn'],['focus','learn',true],['scroll','learn','start','instant']]);
});

test('full quiz includes the new lessons and assessment covers all six foundations',()=>{
  const h=harness();
  h.startQuiz('quiz');
  assert.equal(h.quiz.items.length,94);
  assert.equal(new Set(h.quiz.items.map(l=>l.id)).size,94);
  h.startQuiz('assessment');
  assert.equal(h.quiz.items.length,12);
  assert.ok(h.quiz.items.every(l=>/-(1|2)$/.test(l.id)));
});

test('all path progress and completion labels use the current curriculum size',()=>{
  const h=harness();
  h.state.completed=D.lessons.map(l=>l.id);
  h.state.known=D.flashcards.map(f=>f.id);
  h.viewProgress();
  assert.equal((h.view.html.match(/7 of 7/g)||[]).length,3);
  assert.equal((h.view.html.match(/8 of 8/g)||[]).length,1);
  assert.equal((h.view.html.match(/10 of 10/g)||[]).length,3);
  assert.equal((h.view.html.match(/29 of 29/g)||[]).length,1);
  assert.equal((h.view.html.match(/6 of 6/g)||[]).length,1);
  assert.deepEqual(progressWidths(h.view.html.split('<details class="progress-record">')[1], h), Array(9).fill('100%'));
  assert.match(h.view.html,/52<small[^>]*> \/ 52/);
  h.renderPaths();
  assert.equal((h.$('#path-grid').innerHTML.match(/Revisit this path/g)||[]).length,6);
  assert.equal((h.$('#path-grid').innerHTML.match(/View career track/g)||[]).length,3);
  assert.equal(h.$('#path-count').textContent, '9 learning paths shown.');
});

test('recommendations resume the active path and finish cleanly',()=>{
  const h=harness();
  assert.equal(learning.next(h.state,D).id,'essentials-1');
  h.state.lastLesson='cloud-2';
  assert.equal(learning.next(h.state,D).id,'cloud-2');
  h.state.completed=['cloud-2'];
  assert.equal(learning.next(h.state,D).id,'cloud-1');
  h.state.completed=D.lessons.filter(l=>l.path==='cloud').map(l=>l.id);
  assert.equal(learning.next(h.state,D).id,'essentials-1');
  h.state.completed=D.lessons.map(l=>l.id);
  assert.equal(learning.next(h.state,D),null);
  assert.equal(learning.practice(h.state,D,'quick').length,5);
});

test('assessment recommends new foundations for missed topics and SOC when all answers are correct',()=>{
  for(const [missed,path] of [['systems-1','Computer & command-line foundations'],['web-1','Web & application security foundations'],[null,'SOC & incident response']]){
    const h=harness();h.startQuiz('assessment');
    h.quiz.answers=h.quiz.items.map(l=>({id:l.id,correct:l.id!==missed,selected:answerKeys[l.id].quiz.answer,...answerKeys[l.id].quiz}));
    h.quizResults();
    assert.ok(h.view.html.includes('Your suggested path: <strong>'+path+'</strong>'));
  }
});

test('quick practice offers five distinct questions for new and returning learners without changing their progress',()=>{
  for(const completed of [[],['essentials-3'],['cloud-2','cloud-3'],D.lessons.map(l=>l.id)]) {
    const h=harness();h.state.completed=completed;h.state.lastLesson=completed.at(-1)||null;
    const before=JSON.stringify(h.state);h.startQuiz('quick');
    assert.equal(h.quiz.items.length,5);
    assert.equal(new Set(h.quiz.items.map(l=>l.id)).size,5);
    assert.equal(JSON.stringify(h.state),before);
    if(completed.length && completed.length<5)for(const id of completed)assert.ok(h.quiz.items.some(l=>l.id===id));
    for(const l of h.quiz.items)assert.equal(l.quiz.question,D.lessons.find(x=>x.id===l.id).practice.question);
  }
});

test('missed topics survive reload, use fresh questions, and clear only when answered correctly',async()=>{
  const h=harness();
  h.startQuiz('assessment');
  const original=h.quiz.items[0];
  h.quiz.selection=(answerKeys[original.id].quiz.answer+1)%4;
  await h.checkQuiz();
  assert.deepEqual(plain(h.state.review),[original.id]);
  h.state=h.validState(JSON.parse(JSON.stringify(h.state)),true);
  h.startQuiz('review');
  assert.equal(h.quiz.items.length,1);
  assert.notEqual(h.quiz.items[0].quiz.question,original.quiz.question);
  h.quiz.selection=answerKeys[h.quiz.items[0].id].practice.answer;
  await h.checkQuiz();
  assert.deepEqual(plain(h.state.review),[]);
  h.quizResults();
  assert.equal(h.state.quizzes.at(-1).mode,'review');
  assert.match(h.view.html,/Availability/);
  assert.match(h.view.html,/An outage can affect availability/);
  assert.deepEqual(plain(h.state.completed),[]);
  assert.equal(h.validState(h.state,true).quizzes.at(-1).mode,'review');
});

test('review is bounded, rotates unanswered topics, rejects unknown IDs, and old scores create no invented weaknesses',()=>{
  const h=harness();
  h.state.quizzes=[{mode:'quiz',score:1,total:20,date:'2026-09-19T12:00:00Z'}];
  assert.equal(learning.practice(h.state,D,'review').length,0);
  h.state.review=['missing',...D.lessons.map(l=>l.id),'essentials-1'];
  h.state=h.validState(h.state,true);
  assert.equal(h.state.review.length,94);
  assert.equal(learning.practice(h.state,D,'review').length,5);
  h.state.review=learning.record(h.state,D,'essentials-1',false);
  assert.equal(learning.practice(h.state,D,'review')[0].id,'essentials-2');
  for(const l of D.lessons) {
    assert.notEqual(l.practice.question,l.quiz.question);
    assert.equal(new Set(l.practice.options).size,4);
    assert.ok(l.practice.options[answerKeys[l.id].practice.answer]);
    assert.ok(answerKeys[l.id].practice.explanation);
  }
});

 test('career project backups preserve bounded drafts and require explicit self review',()=>{
 const h=harness();
 const raw={exercises:['soc-queue','unknown','soc-queue'],projects:{'soc-career':{fields:Array(5).fill('Evidence and reasoning for the fictional case. '.repeat(2)),checks:Array(5).fill(true),reviewed:true},unknown:{fields:['bad']}}};
 const clean=plain(careers.clean(raw));
 assert.deepEqual(clean.exercises,['soc-queue']);assert.equal(clean.projects['soc-career'].reviewed,true);assert.equal(clean.projects.unknown,undefined);
 const state=h.validState({...h.defaultState(),careers:raw},true);
 assert.deepEqual(plain(h.validState(JSON.parse(JSON.stringify(state)),true).careers),clean);
 assert.equal(careers.clean({projects:{'soc-career':{fields:['x'],checks:[true],reviewed:true}}}).projects['soc-career'].reviewed,false);
 const merged=careers.merge(clean,{projects:{'soc-career':{fields:Array(5).fill('incoming')}}});
 assert.equal(merged.projects['soc-career'].fields[0],clean.projects['soc-career'].fields[0]);
 });
 test('each career has ten lessons, three complete exercises, and one five-section project',()=>{
 for(const p of D.paths.filter(p=>p.career)){
 assert.equal(D.lessons.filter(l=>l.path===p.id).length,10);assert.equal(D.exercises[p.id].length,3);
 for(const x of D.exercises[p.id]){assert.ok(x.evidence);assert.equal(x.steps.length,3);for(const s of x.steps){assert.ok(s.options[s.answer]);assert.ok(s.explanation);}}
 assert.equal(D.projects[p.id].fields.length,5);assert.equal(D.projects[p.id].rubric.length,5);
 }
 assert.equal(new Set(Object.values(D.exercises).flat().map(x=>x.id)).size,9);
 for(const id of D.foundation)assert.ok(D.lessons.some(l=>l.id===id));
 });

test('video companions use all known companion Shorts without third-party embeds',()=>{
 const expected=['grgNUShYmRI','QKmhte3UD3A','gH9Wfa0eFA0','SW7HOykQgjI','_YdilMSEEnA','TYOXyYMqdLI','MpWd50jZnms','zsqOmjdmaik','a9K3a75xrf0','AMxtwrjLDXQ','arpzhp_7rfY','ptFzAhBi4g4','ILuB3MY7XK4','TcPpeAahAiw','YhG6yqj_qcY','IjSgEotKFmo','EhHzOnz-4zU','GNf-wmuoxc8','w7AD6cUjRps','qkFOyH15RFg','zbmBjR_KBMk'];
 expected.push('iOdvKiav9uA','5VAWPXxmZIg','OHY8g43HgQs','Gz4F5uEkfdk','LqC7c6LtdLs','PeRmNXMNXBA','uZrpPnaV2iQ','dmqmuj1Zmmw');
 expected.push('r_OtrUGgRlE','UZKNGueFzLA','7ViraZXjt60','IsvLmQ2xtss');
 const seen=new Set();
 for(const l of D.lessons){
  const html=l.videoHtml || '';
  assert.doesNotMatch(html,/<(?:iframe|script|img|video)\b|\son\w+=|\ssrc=/i);
  for(const [,id] of html.matchAll(/href="https:\/\/www\.youtube\.com\/shorts\/([\w-]+)"/g)){
   assert.ok(expected.includes(id));seen.add(id);
  }
  if(html){if(html.includes('<a '))assert.match(html,/target="_blank" rel="noopener noreferrer"/);const page=readFileSync(join(root,'dist',l.url,'index.html'),'utf8');assert.ok(page.includes(html));assert.ok(page.indexOf(html)>page.indexOf('data-lesson-panel="recap"'));}
 }
 assert.deepEqual([...seen].sort(),expected.sort());
});

test('six added career lessons have independent practice and complete motion transcripts',()=>{
 for(const path of ['soc-career','grc-career','iam-career'])for(const n of [9,10]){
  const l=D.lessons.find(l=>l.id===`${path}-${n}`);
  assert.ok(l.practice);assert.notEqual(l.quiz.question,l.practice.question);
  assert.ok(l.practice.options[answerKeys[l.id].practice.answer]);assert.ok(answerKeys[l.id].practice.explanation);
  const stepCount=path==='iam-career' && n===10 ? 3 : 4;
  assert.equal((l.motionHtml.match(/<li data-node=/g)||[]).length,stepCount);
  assert.ok(l.motionHtml.includes(`Read all ${stepCount} steps`));assert.ok(l.visualHtml);
 }
});

 test('mission completion survives the existing progress backup validation',()=>{
  const h=harness();const saved={...h.defaultState(),completed:['essentials-1'],missions:{'fake-store':'complete','signal-run':'complete','data-rescue':'complete',answers:['private']}};
  const restored=h.validState(JSON.parse(JSON.stringify(saved)),true);
  assert.deepEqual(plain(restored.missions),{'fake-store':'complete','signal-run':'complete','data-rescue':'complete'});
  assert.deepEqual(plain(restored.completed),['essentials-1']);
 });

// A career stays the current path through its shared lessons, exercises, and project.
test('career roadmap advances through all four stages without inventing completion',()=>{
 const h=harness();
 h.state.activePath='soc-career';
 h.beginLesson('essentials-1');
 assert.equal(h.state.activePath,'soc-career');
 assert.equal(h.validState(h.state,true).activePath,'soc-career');
 assert.equal(h.validState({...h.state,activePath:'unknown'},true).activePath,undefined);
 assert.equal(careers.nextStep(h.state,'soc-career').id,'essentials-1');
 h.state.completed=[...D.foundation];
 assert.equal(careers.nextStep(h.state,'soc-career').id,'soc-career-1');
 h.state.completed.push(...D.lessons.filter(l=>l.path==='soc-career').map(l=>l.id));
 assert.equal(careers.nextStep(h.state,'soc-career').kind,'exercise');
 assert.equal(h.learningFocus().step.kind,'exercise');
 h.state.careers={exercises:D.exercises['soc-career'].map(x=>x.id),projects:{}};
 assert.equal(careers.nextStep(h.state,'soc-career').kind,'project');
 assert.equal(careers.nextStep(h.state,'soc-career').complete,false);
 h.state.careers.projects['soc-career']={fields:Array(5).fill('Reasoned evidence for this fictional case. '.repeat(2)),checks:Array(5).fill(true),reviewed:true};
 assert.equal(careers.nextStep(h.state,'soc-career').complete,true);
 assert.ok(careers.roadmap(h.state,'soc-career').every(p=>p.done===p.total));
 h.beginLesson('networks-2');
 assert.equal(h.state.activePath,'networks');
});

test('route graduates get one challenge, then see the completed route in progress',()=>{
  const h=harness();
  h.state.beginnerRouteStarted=true;
  h.state.lastLesson='essentials-8';
  h.state.completed=['essentials-3','essentials-8'];
  assert.equal(h.finishedBeginnerFocus(),false);
  h.state.completed.push('essentials-2');
  assert.equal(h.finishedBeginnerFocus(),true);
  assert.equal(h.beginnerFollowUp().href,'/challenges/code-chat/?from=beginner-route');
  h.state.missions={'code-chat':'complete'};
  assert.equal(h.beginnerFollowUp().href,'/#progress');
  h.viewProgress();
  assert.match(h.view.html,/All three lessons and the sign-in code challenge are complete/);
  h.state.activePath='soc-career';
  assert.equal(h.finishedBeginnerFocus(),false);
});

test('a quiz checker error keeps the selection available and never records progress', async () => {
  const h = harness();
  const lesson = D.lessons[0];
  h.beginLesson(lesson.id);
  h.lessonSelection = answerKeys[lesson.id].quiz.answer;
  const respond = h.submitAnswer;
  h.submitAnswer = async () => { throw new Error('offline'); };
  await h.checkLesson();
  assert.equal(h.$('#lesson-check').disabled, false);
  assert.match(h.$('#lesson-feedback').textContent, /Try again/);
  assert.deepEqual(plain(h.state.completed), []);
  h.submitAnswer = respond;
  await h.checkLesson();
  assert.deepEqual(plain(h.state.completed), [lesson.id]);
  h.startQuiz('quick');
  h.quiz.selection = 0;
  h.submitAnswer = async () => { throw new Error('offline'); };
  await h.checkQuiz();
  assert.equal(h.quiz.pending, false);
  assert.equal(h.quiz.checked, false);
  assert.equal(h.quiz.answers.length, 0);
  assert.match(h.$('#quiz-feedback').textContent, /Try again/);
});

test('skipping an assessment question advances without revealing the answer', async () => {
  const h = harness();
  h.startQuiz('assessment');
  h.submitAnswer = async () => assert.fail('Skip never submits to the answer service');
  await h.checkQuiz(true);
  assert.equal(h.quiz.index, 1);
  assert.deepEqual(plain(h.quiz.answers), [{id: h.quiz.items[0].id, correct:false, selected:null}]);
  h.quizResults();
  assert.doesNotMatch(h.view.html, /Correct answer:/);
});

test('beginner section and lab checkpoints round-trip without importing answers or unknown fields', () => {
  const h = harness();
  h.state.lessonCheckpoints = {
    'essentials-3':{target:'lesson-checkin', practice:{selected:'receipt', records:{
      urgent:{inspected:['sender','sender','invalid'],verified:true,reported:false},
      receipt:{inspected:['destination'],verified:false,reported:true}
    }}},
    'essentials-2':{target:'try', practice:{password:'unique',method:'code',tested:true,seen:['reuse','unknown','unique']}},
    'essentials-8':{target:'recap',revealed:true,answer:2,practice:{arbitrary:'untrusted'}},
    invalid:{target:'recap'}
  };
  h.state = h.validState(plain(h.state), true);
  assert.deepEqual(plain(h.state.lessonCheckpoints), {
    'essentials-3':{target:'lesson-checkin', practice:{selected:'receipt',records:{
      urgent:{inspected:['sender'],verified:true,reported:false},
      receipt:{inspected:['destination'],verified:false,reported:true}
    }}},
    'essentials-2':{target:'try', practice:{password:'unique',method:'code',tested:true,seen:['reuse','unique']}},
    'essentials-8':{target:'recap',revealed:true}
  });
  assert.match(h.beginnerLessonUrl({id:'essentials-3'}),/\?route=beginner#lesson-checkin$/);
  assert.deepEqual(plain(h.validState(plain(h.state),true)), plain(h.state));
  assert.deepEqual(plain(learning.lessonCheckpoint('essentials-8',{target:'unknown'})),{target:'learn'});
  h.currentLesson='essentials-8';
  h.rememberCheckpoint({target:'try'});
  assert.deepEqual(plain(h.state.lessonCheckpoints['essentials-8']),{target:'try',revealed:true});
  assert.equal(h.state.completed.length,0);
});

test('merging a backup retains observations from each copy and preserves an active exercise', () => {
  const id='essentials-3';
  const local=learning.lessonCheckpoint(id,{target:'try',practice:{selected:'receipt',records:{receipt:{inspected:['sender']}}}});
  const imported=learning.lessonCheckpoint(id,{target:'recap',practice:{selected:'urgent',records:{receipt:{inspected:['request'],verified:true},urgent:{reported:true}}}});
  const merged=learning.mergeLessonCheckpoint(id,local,imported);
  assert.equal(merged.target,'try');
  assert.equal(merged.practice.selected,'receipt');
  assert.deepEqual(plain(merged.practice.records.receipt),{inspected:['sender','request'],verified:true,reported:false});
  assert.equal(merged.practice.records.urgent.reported,true);
  assert.equal(learning.mergeLessonCheckpoint(id,{target:'learn'},imported).target,'recap');
});

test('My progress resumes the beginner lesson and checkpoint shown on Home', () => {
  const h = harness();
  const first = h.nextLearningFocus();
  assert.equal(first.step.id, 'essentials-3');
  assert.match(first.step.href, /recognize-and-avoid-phishing\/\?route=beginner$/);
  Object.assign(h.state, {
    completed:['essentials-3'], lastLesson:'essentials-2', activePath:'essentials',
    beginnerRouteStarted:true, lessonCheckpoints:{'essentials-2':{target:'lesson-checkin'}}
  });
  const next = h.nextLearningFocus();
  assert.equal(next.done, 1);
  assert.match(next.step.href, /passwords-and-multifactor-authentication\/\?route=beginner#lesson-checkin$/);
  h.viewProgress();
  assert.ok(h.view.html.includes(next.step.href));
});

test('saved practice and a deliberate standalone lesson have distinct return actions', () => {
  const h = harness();
  h.state.missions = {'code-chat':'started'};
  assert.equal(h.nextLearningFocus().step.href, '/challenges/code-chat/?from=progress');
  assert.doesNotMatch(missions.summary(h.state), /Fake recruiter|Firewall Lockout/);
  h.state.lastLesson = 'cloud-2';
  h.state.activePath = 'cloud';
  h.state.beginnerRouteStarted = true;
  assert.equal(h.nextLearningFocus().step.id, 'cloud-2');
});
