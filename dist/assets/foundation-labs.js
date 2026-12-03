/* Fictional, local-only exercises. No shell, network, cookies, or persistent lab data. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MYCT_FOUNDATION_LABS = api; api.mount(); }
})(typeof window !== 'undefined' ? window : globalThis, function() {
  'use strict';
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const FILES = Object.freeze({
    '/etc/os-release': {mode:'-rw-r--r--',owner:'root',group:'root',text:'NAME="Harbor Training Linux"\nPURPOSE="Fictional browser practice"'},
    '/home/learner/cases/brief.txt': {mode:'-rw-r-----',owner:'learner',group:'analysts',text:'HARBOR BOOKS · CASE 17\nTask: inspect the sign-in sample at /var/log/auth.log.\nAccount of interest: jlee.\nPreserve the sample. Find facts before making a conclusion.'},
    '/home/learner/notes.txt': {mode:'-rw-------',owner:'learner',group:'analysts',text:'Read-only practice: locate, list, navigate, read.\nUse help for the commands this simulation supports.'},
    '/home/learner/services.txt': {mode:'-rw-r--r--',owner:'learner',group:'analysts',text:'EXPECTED SERVICE\nName: backup-agent\nOwner: backup\nPurpose: copy approved data to the backup destination.\nA running process is not proof of a successful backup or restore.'},
    '/var/log/auth.log': {mode:'-rw-r-----',owner:'root',group:'analysts',text:'2026-10-08T09:01:00Z SUCCESS user=maya source=192.0.2.25\n2026-10-08T09:02:00Z FAILED user=jlee source=192.0.2.18\n2026-10-08T09:03:00Z FAILED user=jlee source=192.0.2.18\n2026-10-08T09:04:00Z SUCCESS user=jlee source=192.0.2.18\nSample only. Source addresses are documentation examples.'},
    '/root/private.txt': {mode:'-rw-------',owner:'root',group:'root',text:'Restricted training file.'}
  });
  const DIRS = ['/', '/etc', '/home', '/home/learner', '/home/learner/cases', '/var', '/var/log', '/root'];
  const PROCESS_LIST = 'PID   OWNER     COMMAND\n102   learner   shell\n240   backup    backup-agent\n318   learner   browser\nFictional snapshot, not a live process list.';
  const HELP = 'Supported commands in this small Linux-style simulation:\n  uname                identify the system\n  whoami               show the account\n  id                   show account and groups\n  pwd                  show the working directory\n  ls [-l] [path]       list a folder or file\n  cd [path]            change directory (.. goes up; ~ is home)\n  cat file             read a short text file\n  ps                   inspect a fixed process snapshot\n  grep [-n] [-i] text file   find literal matching lines\n  clear                clear the display, keep your goals\nNo pipes, redirection, installation, file changes, or real commands run.';
  const TERMINAL = {
    'systems-1': {title:'Meet the workstation',task:'Find out which system and account you are using.',goals:[['os','Identify the operating system'],['identity','Identify the current account']],commands:['uname','whoami','help'],hint:'Run uname, then whoami. Compare the system name with the account name.',insight:'You identified the environment and the account. They answer different questions.'},
    'systems-2': {title:'Find the case brief',task:'Enter the cases directory and read its brief without changing any files.',goals:[['navigate','Enter /home/learner/cases'],['brief','Read brief.txt']],commands:['pwd','ls','cd cases','cat brief.txt','cd ..'],hint:'Start in /home/learner. Use cd cases, then cat brief.txt. Absolute paths work too.',insight:'The path identifies which brief you read. cd changed your location, not the file.'},
    'systems-3': {title:'Who can read the evidence?',task:'Inspect your groups and the permissions on /var/log/auth.log.',goals:[['groups','Inspect your group membership'],['permissions','Inspect auth.log permissions']],commands:['id','ls -l /var/log/auth.log','cat /var/log/auth.log'],hint:'Run id and ls -l /var/log/auth.log. The analysts group has r-- on this regular file.',insight:'Learner belongs to analysts. Group read access is enough for this task; no administrator access is needed.'},
    'systems-4': {title:'Find the background worker',task:'Compare the process snapshot with the expected service description.',goals:[['processes','Inspect the process snapshot'],['service','Read the expected service description']],commands:['ps','cat services.txt'],hint:'Use ps, then cat services.txt. Compare the owner and purpose of backup-agent.',insight:'The expected account and process match. Check job results separately before claiming a successful backup.'},
    'systems-5': {title:'Locate. List. Read.',task:'Use your new toolkit to locate yourself, list the folder, and read the case brief.',goals:[['location','Check your working directory'],['listing','List a directory'],['brief','Read the case brief']],commands:['pwd','ls','cd cases','cat brief.txt'],hint:'Run pwd, ls, cd cases, then cat brief.txt. Each result gives you your next clue.',insight:'You used four small commands to complete a reading task without changing the evidence.'},
    'systems-6': {title:'Find the failures. Read the context.',task:'Search auth.log for FAILED, then read the complete sample. What happens after the two failures?',goals:[['failures','Find the failed sign-ins'],['context','Read the full auth.log sample']],commands:['grep FAILED /var/log/auth.log','cat /var/log/auth.log','grep -n jlee /var/log/auth.log'],hint:'Search with grep FAILED /var/log/auth.log, then read it with cat. Note the later SUCCESS for jlee.',insight:'The sample has two failures and then a success for jlee. That is a lead to investigate, not proof of a breach.'}
  };
  function resolvePath(cwd, value) {
    const expanded = value === '~' ? '/home/learner' : value.startsWith('~/') ? '/home/learner/'+value.slice(2) : value;
    const parts = (expanded.startsWith('/') ? expanded : cwd+'/'+expanded).split('/');
    const result=[];
    for (const part of parts) { if (part === '..') result.pop(); else if (part && part !== '.') result.push(part); }
    return '/'+result.join('/');
  }
  function createTerminal(id) {
    if (!own(TERMINAL,id)) throw new Error('Unknown terminal exercise');
    let cwd='/home/learner'; const found=new Set();
    const mark = key => found.add(key);
    const goals = () => TERMINAL[id].goals.map(([key,label])=>({key,label,done:found.has(key)}));
    function run(raw) {
      const line=String(raw).trim();
      const result=(output,clear=false)=>({output,clear,cwd,goals:goals(),complete:goals().every(g=>g.done)});
      if (!line) return result('Type a command, or choose one below the prompt.');
      if (line.length>240 || /[;|&<>$`\n\r]/.test(line)) return result('Use one supported inspection command at a time. Pipes, redirection, and command chains are not part of this lab. Type help.');
      const parts=line.match(/"[^"\n]*"|'[^'\n]*'|[^\s]+/g)||[];
      if (parts.some(p=>(p.includes('"') && !/^"[^"]*"$/.test(p)) || (p.includes("'") && !/^'[^']*'$/.test(p)))) return result('Close the quote around the search text, then try again.');
      const tokens=parts.map(p=>p.replace(/^(["'])(.*)\1$/,'$2'));
      const command=tokens.shift();
      if (['help','clear','pwd','whoami','id','uname','ps'].includes(command)) {
        if(tokens.length) return result('This lab supports '+command+' without arguments. Type help for supported forms.');
        if(command==='help') return result(HELP);
        if(command==='clear') return result('',true);
        if(command==='pwd') {mark('location');return result(cwd);}
        if(command==='whoami') {mark('identity');return result('learner');}
        if(command==='id') {mark('groups');mark('identity');return result('uid=1000(learner) gid=1000(analysts) groups=1000(analysts)');}
        if(command==='uname') {mark('os');return result('Linux · Harbor Training Workstation (simulated)');}
        if(command==='ps') {mark('processes');return result(PROCESS_LIST);}
      }
      if(command==='cd') {
        if(tokens.length>1) return result('Use cd with one directory path.');
        const path=resolvePath(cwd,tokens[0]||'~');
        if(path==='/root'||path.startsWith('/root/')) return result('Permission denied. This account does not have access to /root.');
        if(!DIRS.includes(path)) return result('Not a directory in this simulation: '+path);
        cwd=path; if(cwd==='/home/learner/cases') mark('navigate');
        return result('Working directory: '+cwd);
      }
      if(command==='ls') {
        const long=tokens[0]==='-l'; if(long) tokens.shift();
        if(tokens.length>1 || tokens.some(t=>t.startsWith('-'))) return result('Supported form: ls [-l] [path]');
        const path=resolvePath(cwd,tokens[0]||'.');
        if(path==='/root'||path.startsWith('/root/')) return result('Permission denied. Review your account and the approved task.');
        if(!DIRS.includes(path)&&!own(FILES,path)) return result('No such file or directory in this simulation: '+path);
        let targets=own(FILES,path)?[path]:[...DIRS,...Object.keys(FILES)].filter(p=>p!=='/'&&p.slice(0,p.lastIndexOf('/'))===(path==='/'?'':path));
        targets.sort(); if(DIRS.includes(path)) mark('listing');
        if(long&&(path==='/var/log/auth.log'||path==='/var/log')) mark('permissions');
        const rows=targets.map(p=>{
          const f=FILES[p],name=p.split('/').pop()+(f?'':'/');
          return long ? (f?`${f.mode} ${f.owner} ${f.group}`:'drwxr-xr-x root root')+' '+name : name;
        });
        return result((long?'MODE OWNER GROUP NAME (simplified)\n':'')+(rows.join('\n')||'(empty directory)'));
      }
      if(command==='cat'||command==='grep') {
        let numbered=false,ignoreCase=false;
        if(command==='grep') while(tokens[0]?.startsWith('-')) {
          const flag=tokens.shift();
          if(flag==='-n') numbered=true; else if(flag==='-i') ignoreCase=true; else return result('Supported search options: -n (line numbers) and -i (ignore case).');
        }
        if(tokens.length!==(command==='cat'?1:2)) return result(command==='cat'?'Use cat file to read a text file.':'Use grep [-n] [-i] text file. Put multi-word text in quotes.');
        const path=resolvePath(cwd,tokens[tokens.length-1]);
        if(path==='/root'||path.startsWith('/root/')) return result('Permission denied. The learner account cannot read that file.');
        if(!own(FILES,path)) return result('No text file in this simulation: '+path);
        const contents=FILES[path].text;
        if(command==='cat') {
          if(path==='/home/learner/cases/brief.txt') mark('brief');
          if(path==='/home/learner/services.txt') mark('service');
          if(path==='/etc/os-release') mark('os');
          if(path==='/var/log/auth.log') mark('context');
          return result(contents);
        }
        const needle=tokens[0];
        const hits=contents.split('\n').map((text,i)=>({text,i})).filter(row=>(ignoreCase?row.text.toLowerCase():row.text).includes(ignoreCase?needle.toLowerCase():needle));
        if(path==='/var/log/auth.log' && hits.length===2 && hits.every(h=>h.text.includes('FAILED'))) mark('failures');
        return result(hits.map(h=>(numbered?(h.i+1)+': ':'')+h.text).join('\n')||'No matching lines in this sample. Check the text, case, and file before drawing a conclusion.');
      }
      return result('Command not supported here: '+command+'. Type help for the small set of inspection commands. Nothing was changed.');
    }
    return {run,goals,get cwd(){return cwd;}};
  }

  const WEB = {
    'web-1': {title:'Follow the round trip',task:'Compare an available page with a missing one. Watch the request travel to the server and the answer return.',label:'Page to request',choices:[['catalog','Catalog page'],['missing','Missing page']],goals:[['catalog','Follow a successful page request'],['missing','Follow a missing-page request']]},
    'web-2': {title:'Read the exchange',task:'Request both resources. Compare the path, response status, and Content-Type. The #details fragment stays in the browser.',label:'Resource to inspect',choices:[['found','Book 42 · available'],['missing','Book 404 · missing']],goals:[['found','Inspect a 200 response'],['missing','Inspect a 404 response']]},
    'web-3': {title:'Does this session still work?',task:'Compare an active session with a revoked one. The cookie text stays the same; the server decision changes.',label:'Session state',choices:[['active','Lee’s active session'],['revoked','Lee’s revoked session'],['none','No session cookie']],goals:[['active','Inspect an accepted active session'],['revoked','Inspect a rejected revoked session']]},
    'web-4': {title:'Ask the book API',task:'Read a JSON response, then compare it with a missing-book result. Both outcomes come from the same API.',label:'Book to request',choices:[['found','Book 42 · available'],['missing','Book 404 · missing']],goals:[['found','Read the book’s JSON fields'],['missing','Inspect the API error response']]},
    'web-5': {title:'One login, two notes',task:'Lee is signed in. Try Lee’s own note and Maya’s note. Locate the permission check that protects the second note.',label:'Note to request',choices:[['own','Lee’s note · 17'],['other','Maya’s note · 18']],goals:[['own','Inspect Lee’s allowed request'],['other','Inspect the denied request for Maya’s note']]},
    'web-6': {title:'Send data past the form',task:'First send an invalid quantity such as 9. Then send quantity 2 with <b>Hello</b> as the note. Watch validation and safe text display do different jobs.',goals:[['invalid','See the server reject an invalid quantity'],['literal','Display HTML-like note text literally']]}
  };
  function webRequest(id, choice, quantity='2', note='<b>Hello</b>') {
    if(!own(WEB,id)) throw new Error('Unknown web exercise');
    if(WEB[id].choices && !WEB[id].choices.some(c=>c[0]===choice)) throw new Error('Unknown request choice');
    const r={method:'GET',host:'harbor.example',target:'',headers:'Accept: application/json',status:'200 OK',type:'application/json',body:'',decision:'',goal:choice,fragment:''};
    if(id==='web-1') {
      const ok=choice==='catalog'; r.target=ok?'/catalog':'/missing';r.headers='Accept: text/html';r.type='text/html';r.status=ok?'200 OK':'404 Not Found';
      r.body=ok?'<h1>Harbor Books catalog</h1>\n<p>Small Steps in Security</p>':'<h1>Page not found</h1>';
      r.decision=ok?'The server finds this public catalog page and prepares HTML.':'The server cannot find this public page. It prepares a 404 response.';
    } else if(id==='web-2'||id==='web-4') {
      const ok=choice==='found';r.target='/api/books/'+(ok?'42':'404')+(id==='web-2'?'?format=summary':'');r.fragment=id==='web-2'?'#details':'';
      r.status=ok?'200 OK':'404 Not Found';r.body=JSON.stringify(ok?{id:42,title:'Small Steps in Security',available:true}:{error:'Book not found'},null,2);
      r.decision=ok?'The public book API finds book 42 and returns structured data.':'The public book API has no book 404. The JSON error body accompanies a 404 status.';
    } else if(id==='web-3') {
      r.target='/api/me';if(choice!=='none')r.headers+='\nCookie: session=demo-lee';
      const active=choice==='active';r.status=active?'200 OK':'401 Unauthorized';r.body=JSON.stringify(active?{name:'Lee',role:'learner'}:{error:'Sign in required'},null,2);
      r.decision=active?'Session demo-lee is active. This request may read Lee’s own profile.':choice==='revoked'?'Session demo-lee has been revoked. The cookie is present but is no longer accepted.':'No session identifier is present. The service requires authentication for this profile.';
    } else if(id==='web-5') {
      const self=choice==='own';r.target='/api/notes/'+(self?'17':'18');r.headers+='\nCookie: session=demo-lee';r.status=self?'200 OK':'403 Forbidden';
      r.body=JSON.stringify(self?{id:17,note:'Review the permission check.'}:{error:'Access denied'},null,2);
      r.decision=self?'Authenticate: Lee’s session is valid. Authorize: Lee owns note 17. Allow the read.':'Authenticate: Lee’s session is valid. Authorize: Maya owns note 18. Deny the read without returning its content.';
    } else {
      const q=String(quantity).trim();const text=String(note);
      const valid=/^[1-5]$/.test(q) && text.length<=120;
      r.method='POST';r.target='/api/reservations';r.headers+='\nContent-Type: application/json\nCookie: session=demo-lee';
      r.requestBody=JSON.stringify({quantity:q,note:text},null,2);
      r.status=valid?'201 Created':'400 Bad Request';r.goal=valid?(text.includes('<')&&text.includes('>')?'literal':'valid'):'invalid';
      r.body=JSON.stringify(valid?{quantity:Number(q),note:text}:{error:'Quantity must be a whole number from 1 to 5, and note at most 120 characters.'},null,2);
      r.decision=valid?'Lee may reserve books. The quantity and note length pass validation. The returned note is displayed as text, without interpreting HTML.':'The simulated server rejects the invalid value. A browser field alone cannot enforce this rule.';
      r.notePreview=valid?text:undefined;
    }
    r.steps=[['Browser sends',r.method+' '+r.target+'\nHost: '+r.host+'\n'+r.headers+(r.requestBody?'\n\n'+r.requestBody:'')],['Server checks',r.decision],['Response returns',r.status+'\nContent-Type: '+r.type+'\n\n'+r.body]];
    return r;
  }
  const pauses=new Set();
  function pauseAll(){for(const pause of pauses)pause();}
  const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function goalMarkup(goals){return '<ul class="fl-goals" aria-label="Practice goals">'+goals.map(g=>`<li class="${g.done?'is-done':''}"><span aria-hidden="true">${g.done?'✓':'○'}</span><span>${esc(g.label)}${g.done?'<span class="sr-only">: complete</span>':''}</span></li>`).join('')+'</ul>';}
  function mountTerminal(node,id){
    const spec=TERMINAL[id];let engine=createTerminal(id),history=[],historyIndex=0;
    node.innerHTML=`<div class="fl-heading"><div><p class="eyebrow">HARBOR WORKSTATION · BROWSER PRACTICE</p><h3 id="foundation-lab-title">${esc(spec.title)}</h3><p>${esc(spec.task)}</p></div><span class="fl-tag">No installation</span></div><div data-fl-goals></div><div class="fl-terminal"><div class="fl-terminal-bar"><span aria-hidden="true">● ● ●</span><span>learner@harbor</span><span>Simulated Linux</span></div><div class="fl-output" role="log" aria-live="polite" aria-relevant="additions text" tabindex="0" aria-label="Terminal output"></div><form class="fl-command"><label for="fl-command-input">Your command <span class="fl-cwd"></span></label><div><span aria-hidden="true">$</span><input id="fl-command-input" aria-label="Terminal command" type="text" maxlength="240" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Try help"><button type="submit">Run</button></div></form></div><div class="fl-suggestions"><span>Choose a command, then Run:</span>${spec.commands.map(c=>`<button type="button" data-fl-command="${esc(c)}">${esc(c)}</button>`).join('')}</div><div class="fl-footer"><details><summary>Need a hint?</summary><p>${esc(spec.hint)}</p></details><button type="button" data-fl-reset>Reset practice</button></div><p class="fl-insight" role="status"></p><p class="fl-note">Fictional files and output. This small simulator cannot access your computer. Practice resets on reload; save lesson progress with the check-in below.</p>`;
    const input=node.querySelector('input'),out=node.querySelector('.fl-output'),insight=node.querySelector('.fl-insight');
    function update(){node.querySelector('[data-fl-goals]').innerHTML=goalMarkup(engine.goals());node.querySelector('.fl-cwd').textContent=engine.cwd;}
    function append(value){const pre=document.createElement('pre');pre.textContent=value;out.append(pre);while(out.children.length>32)out.firstElementChild.remove();out.scrollTop=out.scrollHeight;}
    function start(){out.replaceChildren();append('Welcome to Harbor. Type help, or choose a command below.');insight.textContent='';update();}
    node.querySelector('form').addEventListener('submit',event=>{
      event.preventDefault();const command=input.value;const cwd=engine.cwd;const result=engine.run(command);
      if(result.clear)out.replaceChildren();else append(cwd+' $ '+command+'\n'+result.output);
      if(command.trim()){history.push(command);history=history.slice(-40);}historyIndex=history.length;input.value='';update();
      if(result.complete) insight.textContent='Practice complete. '+spec.insight+' Continue with the check-in below.';
      input.focus({preventScroll:true});
    });
    input.addEventListener('keydown',event=>{if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();historyIndex=Math.max(0,Math.min(history.length,historyIndex+(event.key==='ArrowUp'?-1:1)));input.value=history[historyIndex]||'';}});
    node.querySelectorAll('[data-fl-command]').forEach(button=>button.addEventListener('click',()=>{input.value=button.dataset.flCommand;input.focus({preventScroll:true});}));
    node.querySelector('[data-fl-reset]').addEventListener('click',()=>{engine=createTerminal(id);history=[];historyIndex=0;input.value='';start();input.focus({preventScroll:true});});
    start();
  }
  function mountWeb(node,id){
    const spec=WEB[id],seen=new Set();let request=null,step=0,timer=null;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    node.innerHTML=`<div class="fl-heading"><div><p class="eyebrow">HARBOR BOOKS · REQUEST INSPECTOR</p><h3 id="foundation-lab-title">${esc(spec.title)}</h3><p>${esc(spec.task)}</p></div><span class="fl-tag">Fictional website</span></div><div data-fl-goals></div><form class="fl-request-form">${spec.choices?`<label for="fl-resource">${esc(spec.label)}</label><select id="fl-resource">${spec.choices.map(([value,label])=>`<option value="${value}">${esc(label)}</option>`).join('')}</select>`:'<div class="fl-inputs"><label for="fl-quantity">Quantity (try 9, then 2)<input id="fl-quantity" type="text" inputmode="numeric" maxlength="12" value="9" autocomplete="off"></label><label for="fl-note">Reservation note<input id="fl-note" type="text" maxlength="120" value="&lt;b&gt;Hello&lt;/b&gt;" autocomplete="off"></label></div>'}<button class="button primary" type="submit">Prepare request</button></form><div class="fl-address"><span>Example address</span><code></code></div><div class="fl-route" aria-label="Request stages"><div data-fl-node="0"><span>01</span><strong>Browser</strong><small>Prepare the request</small></div><span class="fl-arrow" aria-hidden="true">→</span><div data-fl-node="1"><span>02</span><strong>Server</strong><small>Check and respond</small></div><span class="fl-arrow" aria-hidden="true">→</span><div data-fl-node="2"><span>03</span><strong>Browser</strong><small>Read the response</small></div></div><div class="fl-inspector"><div class="fl-inspector-title"><strong>Ready when you are.</strong><span></span></div><pre tabindex="0" aria-label="Request details">Choose an example and prepare its request.</pre></div><div class="fl-controls"><button type="button" data-fl-play disabled>Play request</button><button type="button" data-fl-back disabled>Back</button><button type="button" data-fl-next disabled>Next step</button><button type="button" data-fl-reset>Reset practice</button></div><p class="fl-motion-note"></p><div class="fl-note-preview" hidden><strong>What the page displays as text</strong><p></p></div><p class="fl-insight" role="status" aria-live="polite"></p><p class="fl-note">A local simulation of a server exchange. It sends no requests, creates no cookies, and makes no reservations. Save lesson progress with the check-in below.</p>`;
    const play=node.querySelector('[data-fl-play]'),back=node.querySelector('[data-fl-back]'),next=node.querySelector('[data-fl-next]'),insight=node.querySelector('.fl-insight');
    const goals=()=>spec.goals.map(([key,label])=>({key,label,done:seen.has(key)}));
    function updateGoals(){node.querySelector('[data-fl-goals]').innerHTML=goalMarkup(goals());}
    function pause(){if(timer!==null)window.clearInterval(timer);timer=null;play.textContent='Play request';}
    pauses.add(pause);
    function render(){
      const [heading,detail]=request.steps[step];
      node.querySelectorAll('[data-fl-node]').forEach((n,i)=>{n.classList.toggle('is-active',i===step);if(i===step)n.setAttribute('aria-current','step');else n.removeAttribute('aria-current');});
      node.querySelector('.fl-inspector-title strong').textContent=heading;
      node.querySelector('.fl-inspector-title span').textContent=`${step+1} / 3`;
      node.querySelector('.fl-inspector pre').textContent=detail;
      node.querySelector('.fl-address code').textContent='https://'+request.host+request.target+request.fragment;
      back.disabled=step===0;next.disabled=step===2;play.disabled=reduced.matches;
      node.querySelector('.fl-note-preview').hidden=!(step===2&&request.notePreview!==undefined);
      if(step===2&&request.notePreview!==undefined)node.querySelector('.fl-note-preview p').textContent=request.notePreview;
      insight.textContent=`Step ${step+1} of 3. ${heading}.`;
      if(step===2){seen.add(request.goal);updateGoals();pause();play.textContent='Replay request';insight.textContent=goals().every(g=>g.done)?'Practice complete. You compared both outcomes. Continue with the check-in below.':`Response: ${request.status}. Try the other scenario to complete your practice goals.`;}
    }
    function preference(){pause();play.disabled=!request||reduced.matches;node.querySelector('.fl-motion-note').textContent=reduced.matches?'Reduced motion is on. Use Next step to follow the request.':'Play the sequence, or use Next step at your own pace.';}
    node.querySelector('form').addEventListener('submit',event=>{event.preventDefault();pause();request=webRequest(id,node.querySelector('select')?.value,node.querySelector('#fl-quantity')?.value,node.querySelector('#fl-note')?.value);step=0;render();});
    next.addEventListener('click',()=>{pause();if(request&&step<2){step++;render();}});
    back.addEventListener('click',()=>{pause();if(request&&step>0){step--;render();}});
    play.addEventListener('click',()=>{
      if(timer!==null){pause();return;}if(!request||reduced.matches)return;
      if(step===2){step=0;render();}play.textContent='Pause';
      timer=window.setInterval(()=>{if(document.hidden||!node.getClientRects().length){pause();return;}step++;render();},1800);
    });
    node.querySelector('[data-fl-reset]').addEventListener('click',()=>{
      pause();request=null;step=0;seen.clear();node.querySelector('form').reset();updateGoals();
      node.querySelectorAll('[data-fl-node]').forEach(n=>{n.classList.remove('is-active');n.removeAttribute('aria-current');});
      node.querySelector('.fl-inspector-title strong').textContent='Ready when you are.';node.querySelector('.fl-inspector-title span').textContent='';node.querySelector('.fl-inspector pre').textContent='Choose an example and prepare its request.';node.querySelector('.fl-address code').textContent='harbor.example';node.querySelector('.fl-note-preview').hidden=true;insight.textContent='Practice reset.';back.disabled=true;next.disabled=true;preference();
    });
    reduced.addEventListener('change',preference);updateGoals();preference();node.querySelector('.fl-address code').textContent='harbor.example';
  }
  function mount(){
    if(typeof document==='undefined')return;
    document.querySelectorAll('[data-foundation-lab]').forEach(node=>{
      if(node.dataset.mounted)return;const id=node.dataset.foundationLab;
      if(own(TERMINAL,id))mountTerminal(node,id);else if(own(WEB,id))mountWeb(node,id);else return;
      node.dataset.mounted='true';
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseAll();});
  }
  return {createTerminal,resolvePath,webRequest,mount,pauseAll};
});
