const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {createTerminal,resolvePath,webRequest}=require('../dist/assets/foundation-labs.js');
const context={window:{}};vm.runInNewContext(fs.readFileSync('dist/assets/content.js','utf8'),context);
const D=context.window.MYCT_DATA;

test('all six terminal missions can be completed with their taught commands',()=>{
  const scripts={
    'systems-1':['uname','whoami'],
    'systems-2':['cd cases','cat brief.txt'],
    'systems-3':['id','ls -l /var/log/auth.log'],
    'systems-4':['ps','cat services.txt'],
    'systems-5':['pwd','ls','cd cases','cat brief.txt'],
    'systems-6':['grep FAILED /var/log/auth.log','cat /var/log/auth.log']
  };
  for(const [id,commands] of Object.entries(scripts)) {
    const terminal=createTerminal(id);
    assert.ok(terminal.goals().every(g=>!g.done));
    let result;for(const command of commands)result=terminal.run(command);
    assert.ok(result.complete,id);
    assert.ok(result.goals.every(g=>g.done),id);
    assert.ok(createTerminal(id).goals().every(g=>!g.done),'fresh instance resets goals');
  }
});
test('paths normalize without escaping the fictional tree or changing file data',()=>{
  assert.equal(resolvePath('/home/learner/cases','../notes.txt'),'/home/learner/notes.txt');
  assert.equal(resolvePath('/','../../etc/os-release'),'/etc/os-release');
  assert.equal(resolvePath('/var','~/cases'),'/home/learner/cases');
  const t=createTerminal('systems-2');
  assert.match(t.run('cd Cases').output,/Not a directory/);
  assert.equal(t.cwd,'/home/learner');
  assert.match(t.run('cd /root').output,/Permission denied/);
  assert.match(t.run('cat /home/learner/../../root/private.txt').output,/Permission denied/);
  assert.match(t.run('cat cases/brief.txt').output,/CASE 17/);
  assert.match(t.run('cat /etc/passwd').output,/No text file/);
});
test('permission inspection does not grant escalation and unsupported input changes nothing',()=>{
  const t=createTerminal('systems-3');
  assert.match(t.run('ls -l /var/log/auth.log').output,/-rw-r----- root analysts/);
  for(const c of ['sudo cat /root/private.txt','rm notes.txt','curl https://example.com','cat notes.txt; whoami','cat notes.txt > x','$(whoami)','`id`','ps | cat']) {
    assert.match(t.run(c).output,/not supported|not part of this lab/);
  }
  assert.match(t.run('cat notes.txt').output,/Read-only practice/);
  assert.equal(t.cwd,'/home/learner');
  assert.throws(()=>createTerminal('__proto__'),/Unknown/);
});
test('searches remain literal, handle case and line numbers, and do not imply missing evidence',()=>{
  const t=createTerminal('systems-6');
  assert.match(t.run('grep failed /var/log/auth.log').output,/No matching lines/);
  const hits=t.run('grep -n -i failed /var/log/auth.log');
  assert.match(hits.output,/2: .*FAILED/);assert.match(hits.output,/3: .*FAILED/);
  assert.equal(hits.output.split('\n').length,2);assert.ok(hits.goals[0].done);assert.ok(!hits.complete);
  assert.match(t.run('grep ".*" /var/log/auth.log').output,/No matching lines/);
  assert.match(t.run('grep "Sample only" /var/log/auth.log').output,/documentation examples/);
  assert.match(t.run('grep "unclosed /var/log/auth.log').output,/Close the quote/);
  assert.ok(t.run('cat /var/log/auth.log').complete);
  assert.ok(t.run('clear').clear);assert.ok(t.run('pwd').complete);
});
test('page and API requests return distinct outcomes with explicit formats',()=>{
  assert.equal(webRequest('web-1','catalog').status,'200 OK');
  assert.equal(webRequest('web-1','missing').status,'404 Not Found');
  assert.equal(webRequest('web-1','catalog').type,'text/html');
  const book=webRequest('web-2','found');
  assert.equal(book.fragment,'#details');assert.ok(!book.target.includes('#'));
  assert.ok(!book.steps[0][1].includes('#details'));
  assert.equal(JSON.parse(book.body).id,42);
  assert.equal(webRequest('web-4','missing').status,'404 Not Found');
  assert.throws(()=>webRequest('web-4','__proto__'),/Unknown/);
});
test('a revoked cookie cannot authenticate and a valid login does not expose another note',()=>{
  const active=webRequest('web-3','active'),revoked=webRequest('web-3','revoked');
  assert.equal(active.headers,revoked.headers);assert.equal(active.status,'200 OK');assert.equal(revoked.status,'401 Unauthorized');
  assert.equal(webRequest('web-3','none').status,'401 Unauthorized');
  assert.equal(webRequest('web-5','own').status,'200 OK');
  const denied=webRequest('web-5','other');assert.equal(denied.status,'403 Forbidden');
  assert.deepEqual(JSON.parse(denied.body),{error:'Access denied'});assert.ok(!denied.body.includes('note'));
});
test('server simulation validates full quantity strings and retains HTML-like notes as data',()=>{
  for(const q of ['0','6','-1','2.5','2x','1e0','','Infinity','two'])assert.equal(webRequest('web-6',null,q,'test').status,'400 Bad Request',q);
  const note='<img src=x onerror=alert(1)>',r=webRequest('web-6',null,'2',note);
  assert.equal(r.status,'201 Created');assert.equal(r.notePreview,note);assert.equal(JSON.parse(r.body).note,note);assert.equal(r.goal,'literal');
  assert.equal(webRequest('web-6',null,'2','x'.repeat(121)).status,'400 Bad Request');
});
test('all new lesson routes carry visuals, unique questions, and their own lab mount',()=>{
  assert.equal(D.paths.filter(p=>!p.career).length,6);
  for(const path of ['systems','web']){
    for(let number=1;number<=6;number++){
      const l=D.lessons.find(lesson=>lesson.id===`${path}-${number}`);
      assert.ok(l,`Missing foundation lab lesson ${path}-${number}`);
      assert.equal(l.minutes,6);assert.ok(l.visualHtml);assert.match(l.labHtml,new RegExp('data-foundation-lab="'+l.id+'"'));
      assert.notEqual(l.quiz.question,l.practice.question);
      const page=fs.readFileSync('dist'+l.url+'index.html','utf8');
      assert.ok(page.includes(l.labHtml));assert.ok(page.includes('foundation-labs.js'));
      assert.ok(page.indexOf(l.labHtml)>page.indexOf('id="try"'));assert.ok(page.indexOf(l.labHtml)<page.indexOf('id="lesson-checkin"'));
    }
  }
});
test('exercise rendering uses text nodes and has no request, shell, cookie, or storage mechanism',()=>{
  const code=fs.readFileSync('dist/assets/foundation-labs.js','utf8');
  assert.doesNotMatch(code,/\beval\s*\(|new Function|\bfetch\s*\(|XMLHttpRequest|WebSocket|document\.cookie|localStorage/);
  assert.match(code,/pre\.textContent=value/);
  assert.match(code,/querySelector\('\.fl-note-preview p'\)\.textContent=request\.notePreview/);
  assert.match(code,/prefers-reduced-motion: reduce/);
  assert.match(fs.readFileSync('dist/assets/app.js','utf8'),/function showLessonStage[\s\S]*?MYCT_FOUNDATION_LABS\?\.pauseAll\(\)/);
});
