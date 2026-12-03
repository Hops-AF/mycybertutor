const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({window:{}});
for (const file of ['content.js','careers.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist/assets',file),'utf8'),context);
}
const careers = context.window.MYCT_CAREERS;
const track = 'grc-career';
const data = context.window.MYCT_DATA;
const first = data.lessons.find(l => l.path === track);
const exercise = data.exercises[track][0];

test('return links resume a deliberately selected role lesson and section', () => {
  const state = {activePath:track,completed:[]};
  careers.remember(state,track,{kind:'lesson',id:first.id,target:'try'});
  assert.equal(careers.nextStep(state,track).href, first.url+'?career='+track+'#try');
  state.completed.push(first.id);
  assert.equal(careers.nextStep(state,track).id,data.foundation[0]);
  assert.equal(careers.nextStep(state,'iam-career').id,data.foundation[0]);
});

test('career context accepts shared and matching lessons only', () => {
  assert.ok(careers.includesLesson(track,data.foundation[0]));
  assert.ok(careers.includesLesson(track,first.id));
  assert.equal(careers.includesLesson('iam-career',first.id),false);
  assert.equal(careers.includesLesson('invalid',data.foundation[0]),false);
  assert.equal(careers.includesLesson(track,'missing'),false);
});

test('partially completed exercises resume without creating completion credit', () => {
  const state = {completed:[],careers:{partials:{[exercise.id]:2}}};
  careers.remember(state,track,{kind:'exercise',id:exercise.id});
  const next = careers.nextStep(state,track);
  assert.equal(next.id,exercise.id);
  assert.match(next.href,/\/careers\/grc-audit-support\/\?activity=.*#exercises$/);
  assert.match(next.label,/Continue/);
  const olderBackup = {projects:{},exercises:[],partials:{[exercise.id]:1,missing:1}};
  assert.equal(careers.merge(state.careers,olderBackup).partials[exercise.id],2);
  assert.equal(careers.merge(state.careers,{exercises:[exercise.id]}).partials,undefined);
});

test('unfinished projects can resume ahead of a foundation and existing drafts win on import', () => {
  const local = {fields:['My local section.'],checks:[],reviewed:false};
  const state = {completed:[],careers:{projects:{[track]:local}}};
  careers.remember(state,track,{kind:'project',id:track});
  assert.equal(careers.nextStep(state,track).kind,'project');
  const merged = careers.merge(state.careers,{projects:{[track]:{fields:['Imported section.']}}});
  assert.equal(merged.projects[track].fields[0],'My local section.');
  assert.equal(merged.resume[track].kind,'project');
  assert.equal(careers.clean({resume:{[track]:{kind:'lesson',id:'soc-career-1'}}}).resume,undefined);
});
