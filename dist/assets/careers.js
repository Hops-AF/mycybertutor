/* Career exercises and project drafts stay in the same local progress record. */
window.MYCT_CAREERS = (() => {
  const D=window.MYCT_DATA;
  const tracks=D.paths.filter(p=>p.career);
  const exercises=Object.values(D.exercises).flat();
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let api, active=null;
  const lessonById = new Map(D.lessons.map(lesson => [lesson.id, lesson]));
  const targets = ['learn', 'try', 'lesson-checkin', 'recap'];
  function includesLesson(track, lesson) {
    return tracks.some(t => t.id === track) && (D.foundation.includes(lesson) || lessonById.get(lesson)?.path === track);
  }
  function syncProject(state) { projectEditor?.sync(state); }
  let projectEditor = null;
  function cleanResume(track, step) {
    if (step?.kind === 'lesson' && includesLesson(track, step.id))
      return {kind:'lesson', id:step.id, target:targets.includes(step.target) ? step.target : 'learn'};
    if (step?.kind === 'exercise' && D.exercises[track].some(x => x.id === step.id))
      return {kind:'exercise', id:step.id};
    if (step?.kind === 'project' && step.id === track) return {kind:'project', id:track};
  }
  function clean(raw) {
    const result={exercises:[],projects:{}};
    if(!raw || typeof raw!=='object') return result;
    result.exercises=[...new Set((Array.isArray(raw.exercises)?raw.exercises:[]).filter(id=>exercises.some(x=>x.id===id)))];
    for (const x of exercises) {
      const n = raw.partials?.[x.id];
      if (Number.isInteger(n) && n > 0 && n < x.steps.length && !result.exercises.includes(x.id))
        (result.partials ??= {})[x.id] = n;
    }
    for(const t of tracks) {
      const resume = cleanResume(t.id, raw.resume?.[t.id]);
      if (resume) (result.resume ??= {})[t.id] = resume;
      const p=raw.projects?.[t.id]; if(!p || typeof p!=='object')continue;
      const fields=D.projects[t.id].fields.map((_,i)=>typeof p.fields?.[i]==='string'?p.fields[i].slice(0,5000):'');
      const checks=D.projects[t.id].rubric.map((_,i)=>p.checks?.[i]===true);
      result.projects[t.id]={fields,checks,reviewed:p.reviewed===true && fields.every(v=>v.trim().length>=40) && checks.every(Boolean)};
    }
    return result;
  }
  function merge(a,b) {
    const left=clean(a),right=clean(b);
    const partials = {...right.partials};
    for (const [id, n] of Object.entries(left.partials || {})) partials[id] = Math.max(n, partials[id] || 0);
    return clean({exercises:[...left.exercises,...right.exercises], projects:{...right.projects,...left.projects},
      partials, resume:{...right.resume,...left.resume}});
  }
  const get=()=>clean(api.getState().careers);
  function roadmap(state, id) {
    const c = clean(state.careers);
    const lessons = D.lessons.filter(l => l.path === id);
    return [
      {id:'foundation', label:'Shared foundation', done:D.foundation.filter(l => state.completed.includes(l)).length, total:D.foundation.length},
      {id:'track-lessons', label:'Career lessons', done:lessons.filter(l => state.completed.includes(l.id)).length, total:lessons.length},
      {id:'exercises', label:'Guided exercises', done:D.exercises[id].filter(x => c.exercises.includes(x.id)).length, total:D.exercises[id].length},
      {id:'project', label:'Work sample', done:c.projects[id]?.reviewed ? 1 : 0, total:1}
    ];
  }
  function lessonHref(lesson, track, target) {
    return lesson.url + '?career=' + encodeURIComponent(track) + (target && target !== 'learn' ? '#' + target : '');
  }
  function remember(state, track, step) {
    const c = clean(state.careers);
    (c.resume ??= {})[track] = step;
    state.careers = c;
  }
  function nextStep(state, id) {
    const t = tracks.find(t => t.id === id);
    if (!t) return null;
    const route = '/careers/' + t.slug + '/', c = clean(state.careers);
    const cursor = c.resume?.[id];
    const last = cursor?.kind === 'lesson' ? cursor.id : !cursor && state.activePath === id ? state.lastLesson : null;
    const pending = last && includesLesson(id, last) && !state.completed.includes(last) ? lessonById.get(last) : null;
    const first = [...D.foundation.map(key => lessonById.get(key)), ...D.lessons.filter(l => l.path === id)]
      .find(l => !state.completed.includes(l.id));
    const exercise = D.exercises[id].find(x => x.id === cursor?.id && !c.exercises.includes(x.id));
    const draft = c.projects[id], resumeProject = cursor?.kind === 'project' && !draft?.reviewed;
    const lesson = pending || first;
    if (lesson && !exercise && !resumeProject) {
      const stage = D.foundation.includes(lesson.id) ? 'foundation' : 'track-lessons';
      return {kind:'lesson',id:lesson.id, href:lessonHref(lesson,id,pending && cursor?.target), title:lesson.title,
        label:pending || state.completed.length ? 'Continue: ' + lesson.title : 'Start the foundation', stage, minutes:lesson.minutes};
    }
    const next = exercise || D.exercises[id].find(x => !c.exercises.includes(x.id));
    if (next && !resumeProject) return {kind:'exercise', id:next.id, href:route+'?activity='+next.id+'#exercises',
      title:next.title, label:c.partials?.[next.id] ? 'Continue guided exercise' : 'Try the next guided exercise', stage:'exercises',minutes:5};
    return {kind:'project',id,href:route+'?activity=project#project',title:D.projects[id].title,
      label:draft?.reviewed?'Revisit your work sample':draft?.fields.some(v=>v.trim())?'Continue your work sample':'Start your work sample',
      stage:'project',complete:!first && !next && Boolean(draft?.reviewed),minutes:15};
  }
  function mountLesson(track, lesson) {
    if (!includesLesson(track, lesson.id)) return;
    document.body.dataset.lessonCareer = track;
    const t = tracks.find(item => item.id === track);
    const foundation = D.foundation.includes(lesson.id);
    const group = foundation ? D.foundation.map(id => lessonById.get(id)) : D.lessons.filter(l => l.path === track);
    const index = group.findIndex(l => l.id === lesson.id);
    const label = foundation ? 'Shared foundation' : 'Career lessons';
    const route = '/careers/' + t.slug + '/#' + (foundation ? 'foundation' : 'track-lessons');
    const crumb = document.querySelector('.breadcrumb a:last-of-type');
    if (crumb) { crumb.href = route; crumb.textContent = t.name; }
    document.getElementById('lesson-position').textContent = label + ' · Lesson ' + (index+1) + ' of ' + group.length + ' · About ' + lesson.minutes + ' minutes';
    const aside = document.querySelector('.lesson-page-path details');
    if (aside) aside.innerHTML = '<summary>'+esc(t.name)+' · '+label+'</summary><ol>'+group.map(l =>
      '<li><a href="'+esc(lessonHref(l,track))+'"'+(l.id===lesson.id?' aria-current="page"':'')+'>'+esc(l.title)+'</a></li>').join('')+
      '</ol><a class="inline-link" href="'+route+'">Return to career roadmap</a>';
    const neighbors = document.querySelector('.lesson-neighbors');
    if (neighbors) neighbors.innerHTML = [group[index-1],group[index+1]].map((l,i) => l ?
      '<a href="'+esc(lessonHref(l,track))+'"><small>'+(i?'Next lesson':'Previous lesson')+'</small>'+esc(l.title)+'</a>' : '').join('')+
      '<a href="'+route+'"><small>Career roadmap</small>'+esc(t.name)+'</a>';
  }
  function update(state) {
    const c=clean(state.careers);
    for(const t of tracks) {
      const phases=roadmap(state,t.id), next=nextStep(state,t.id);
      const touched=phases.some(p=>p.done)||Boolean(c.projects[t.id]?.fields.some(s=>s.trim()));
      document.querySelectorAll(`[data-career-status="${t.id}"]`).forEach(node=>node.textContent=touched?`${phases[0].done}/${phases[0].total} foundation · ${phases[1].done}/${phases[1].total} career lessons · ${phases[2].done}/${phases[2].total} exercises · ${phases[3].done?'Project self-reviewed':'Work sample to build'}`:`Start with ${D.foundation.length} shared foundation lessons`);
      document.querySelectorAll(`[data-project-status="${t.id}"]`).forEach(node=>node.textContent=c.projects[t.id]?.reviewed?'Self-reviewed work sample. You can keep improving it.':c.projects[t.id]?.fields.some(s=>s.trim())?'Draft saved in this browser.':'Not started');
      document.querySelectorAll(`[data-career-next="${t.id}"]`).forEach(node=>{node.textContent=next.label;node.href=next.href;});
      for(const phase of phases) {
        document.querySelectorAll(`[data-roadmap-step="${t.id}:${phase.id}"]`).forEach(node=>{node.classList.toggle('done',phase.done===phase.total);node.classList.toggle('current',phase.id===next.stage&&!next.complete);});
        document.querySelectorAll(`[data-roadmap-count="${t.id}:${phase.id}"]`).forEach(node=>node.textContent=phase.done===phase.total?'Complete':`${phase.done} of ${phase.total} complete`);
      }
    }
    document.querySelectorAll('[data-career-lesson]').forEach(n=>n.textContent=state.completed.includes(n.dataset.careerLesson)?'Completed · revisit any time':'Ready to learn');
    document.querySelectorAll('[data-lesson-marker]').forEach(n=>{n.classList.toggle('done',state.completed.includes(n.dataset.lessonMarker));});
    document.querySelectorAll('[data-exercise-status]').forEach(n=>n.textContent=c.exercises.includes(n.dataset.exerciseStatus)?'Completed · practice again':c.partials?.[n.dataset.exerciseStatus] ? c.partials[n.dataset.exerciseStatus]+' of 3 decisions saved' : '3 guided decisions');
    syncProject(state);
  }
  function title(text){return `<h2 id="dialog-title" class="dialog-title" tabindex="-1">${esc(text)}</h2>`;}
  function openTrack(id){const t=tracks.find(t=>t.id===id);if(t)location.assign(`/careers/${t.slug}/`);}
  function showExercise(id) {
    const x = exercises.find(x => x.id === id);
    if (!x) return;
    const track = tracks.find(t => D.exercises[t.id].includes(x)).id;
    api.readLatest();
    api.getState().activePath = track;
    remember(api.getState(),track,{kind:'exercise',id});
    active = {id,index:get().partials?.[id] || 0,correct:false};
    api.save();
    window.MYCT_ANALYTICS?.track('exercise_start',{exercise_id:id});
    renderExercise();
  }
  function renderExercise(){const x=exercises.find(x=>x.id===active.id),s=x.steps[active.index];api.setView('career-exercise',`<p class="eyebrow">GUIDED EXERCISE · ${active.index+1} OF ${x.steps.length}</p>${title(x.title)}<div class="example-box"><h3>Your evidence</h3><p>${esc(x.evidence)}</p></div><h3 class="quiz-question">${esc(s.question)}</h3><div class="answer-options">${s.options.map((o,i)=>`<button class="answer-option" data-career-action="answer" data-index="${i}">${esc(o)}</button>`).join('')}</div><div id="career-feedback" role="status"></div><p class="dialog-note">Fictional evidence. No real systems are contacted. Each correct decision saves your place on this device.</p>`);}
  function answer(i){if(!active||active.correct)return;const x=exercises.find(x=>x.id===active.id),s=x.steps[active.index];if(!Number.isInteger(i)||!s.options[i])return;const correct=i===s.answer;const feedback=document.querySelector('#career-feedback');if(!feedback)return;feedback.innerHTML=`<div class="feedback ${correct?'':'wrong'}"><strong>${correct?'That is supported by the evidence.':'Take another look.'}</strong>${esc(s.explanation)}</div>`;if(!correct)return;active.correct=true;document.querySelectorAll('[data-career-action="answer"]').forEach((b,j)=>{b.disabled=true;b.classList.toggle('correct',j===i);});api.readLatest();const c=get();if(active.index===x.steps.length-1){if(c.partials)delete c.partials[x.id];if(!c.exercises.includes(x.id)){c.exercises.push(x.id);window.MYCT_ANALYTICS?.track('exercise_complete',{exercise_id:x.id});}api.getState().careers=c;api.save();feedback.innerHTML+='<p>Exercise complete. Your progress is recorded.</p><button class="button primary" data-career-action="close">Back to my track</button>';}else {
      if (!c.exercises.includes(x.id)) {
        (c.partials ??= {})[x.id] = Math.max(c.partials?.[x.id] || 0, active.index+1);
        api.getState().careers=c;api.save();
      }
      feedback.innerHTML+='<button class="button primary" data-career-action="next">Next decision →</button>';
    }
    feedback.querySelector('button')?.focus({preventScroll:true});
  }
  function openProject(id){const p=D.projects[id];if(!p)return;api.readLatest();api.getState().activePath=id;remember(api.getState(),id,{kind:'project',id});api.save();const saved=get().projects[id]||{fields:[],checks:[],reviewed:false};api.setView('career-project',`<p class="eyebrow">YOUR PORTFOLIO WORKSPACE</p>${title(p.title)}<p class="dialog-lead">${esc(p.brief)}</p><details class="review-row" open><summary>Case evidence</summary><p>${esc(p.evidence)}</p></details><p class="dialog-note">Use only the fictional case. Drafts save as you type on this device. Include them in a backup through My progress. No automated grading or instructor review is provided.</p><form id="career-project-form" data-id="${id}">${p.fields.map(([label,hint],i)=>`<label class="project-field"><strong>${esc(label)}</strong><span>${esc(hint)}</span><textarea data-project-field="${i}" maxlength="5000" rows="5" placeholder="Write your reasoning here…">${esc(saved.fields[i]||'')}</textarea></label>`).join('')}<h3>Review your own work</h3><p>Compare your draft with every criterion. Write at least 40 characters in each section before marking it self-reviewed.</p>${p.rubric.map((r,i)=>`<label class="project-check"><input type="checkbox" data-project-check="${i}" ${saved.checks[i]?'checked':''}><span>${esc(r)}</span></label>`).join('')}<div id="project-conflicts" aria-live="polite"></div><p id="project-status" role="status">${saved.reviewed?'Marked self-reviewed. This is not an assessed credential.':'Your draft saves as you type.'}</p><div class="dialog-actions"><button type="button" class="button primary" data-career-action="review-project" data-id="${id}">Mark self-reviewed</button><button type="button" class="button secondary" data-career-action="download-project" data-id="${id}">Download my work sample</button></div></form>`);mountProjectEditor(id);}
  function mountProjectEditor(id) {
    const form = document.getElementById('career-project-form');
    const status = form.querySelector('#project-status');
    const inputs = [...form.querySelectorAll('[data-project-field], [data-project-check]')];
    const conflictsBox = form.querySelector('#project-conflicts');
    const storageKey = 'myct:project-conflicts:' + id;
    const conflicts = new Map(), pending = new Map();
    const value = input => input.type === 'checkbox' ? input.checked : input.value;
    const setValue = (input,v) => { if (input.type === 'checkbox') input.checked = v; else input.value = v; };
    const slot = input => input.type === 'checkbox' ? ['checks', Number(input.dataset.projectCheck)] : ['fields', Number(input.dataset.projectField)];
    const savedValue = (record,input) => {
      const [group,index] = slot(input);
      return record?.[group]?.[index] ?? (group === 'checks' ? false : '');
    };
    const base = new Map(inputs.map(input => [input,value(input)]));
    const protect = fn => navigator.locks?.request ? navigator.locks.request('mycybertutor.progress.v1', fn) : fn();
    const isVisible = () => form.isConnected && form.closest('dialog')?.open;
    function renderConflicts() {
      conflictsBox.replaceChildren();
      try {
        if (conflicts.size) sessionStorage.setItem(storageKey,JSON.stringify([...conflicts.keys()].map(input => [inputs.indexOf(input),value(input)])));
        else sessionStorage.removeItem(storageKey);
      } catch { /* The two versions are still available in the open editor. */ }
      for (const [input,other] of conflicts) {
        const group = document.createElement('section');
        const label = input.closest('label').querySelector('strong, span')?.textContent || 'Section';
        const p = document.createElement('p');
        p.textContent = label + ' changed in another tab. Your version is still in the editor.';
        const version = document.createElement('blockquote');
        version.textContent = String(other) || '(empty)';
        group.append(p, version);
        for (const [choice,label] of [['mine','Keep my edit'],['saved','Use saved version']]) {
          const button = document.createElement('button');
          button.type = 'button'; button.className = 'button secondary'; button.textContent = label;
          button.addEventListener('click', () => resolve(input,choice));
          group.append(button);
        }
        conflictsBox.append(group);
      }
      if (conflicts.size) status.textContent = 'Choose which edits to keep before reviewing or downloading.';
    }
    function sync(state, settleFocus = false) {
      if (!isVisible()) return;
      const record = state.careers?.projects?.[id];
      let changed = false;
      for (const input of inputs) {
        if (pending.has(input)) continue;
        const remote = savedValue(record,input);
        if (remote === base.get(input) && !conflicts.has(input)) continue;
        // Keep the selection stable while a learner is typing. A later input
        // compares against its original value before committing the edit.
        if (!settleFocus && document.activeElement === input && value(input) === base.get(input) && !conflicts.has(input)) continue;
        if (remote !== value(input) && (value(input) !== base.get(input) || conflicts.has(input))) {
          if (conflicts.get(input) !== remote) { conflicts.set(input,remote); changed = true; }
        } else {
          if (conflicts.delete(input)) changed = true;
          setValue(input,remote); base.set(input,remote);
        }
      }
      if (changed) renderConflicts();
    }
    function recordFor(c) {
      return c.projects[id] ??= {fields:D.projects[id].fields.map(()=>''),checks:D.projects[id].rubric.map(()=>false),reviewed:false};
    }
    function write(input,v,force=false) {
      pending.set(input,(pending.get(input)||0)+1);
      return protect(() => {
        try {
          api.readLatest();
          const c = get(), record = recordFor(c);
          const remote = savedValue(record,input), [group,index] = slot(input);
          if ((remote !== base.get(input) && remote !== v) || (conflicts.has(input) && !force)) {
            conflicts.set(input,remote); renderConflicts();
            return;
          }
          record[group][index] = v;
          if (remote !== v) record.reviewed = false;
          base.set(input,v); conflicts.delete(input);
          api.getState().careers=c; api.save();
          if (!conflicts.size) status.textContent = api.storageAvailable() ? 'Draft saved in this browser.' : 'Draft kept for this page. Download it to keep a copy.';
        } finally {
          const n = pending.get(input)-1;
          if (n) pending.set(input,n); else pending.delete(input);
        }
      });
    }
    function resolve(input,choice) {
      if (!conflicts.has(input)) return;
      if (choice === 'mine') {
        base.set(input,conflicts.get(input)); conflicts.delete(input);
        Promise.resolve(write(input,value(input),true)).then(renderConflicts);
      } else {
        api.readLatest(); const saved = savedValue(get().projects[id],input);
        setValue(input,saved); base.set(input,saved); conflicts.delete(input); renderConflicts();
        if (!conflicts.size) status.textContent = 'Using the saved version.';
      }
      input.focus();
    }
    function withResolved(action) {
      return protect(() => {
        api.readLatest(); sync(api.getState(),true);
        if (conflicts.size) { renderConflicts(); conflictsBox.querySelector('button')?.focus(); return; }
        action(get());
      });
    }
    function review() {
      withResolved(c => {
        const record = recordFor(c);
        const invalid = inputs.find(input => input.type === 'checkbox' ? !input.checked : input.value.trim().length < 40);
        if (invalid) {
          status.textContent = invalid.type === 'checkbox' ? 'Check this criterion after reviewing your draft.' : 'Write at least 40 characters in this section.';
          invalid.setAttribute('aria-describedby','project-status'); invalid.focus(); return;
        }
        record.reviewed = true; api.getState().careers=c; api.save(); status.textContent = 'Marked self-reviewed. This is your own review.';
      });
    }
    form.addEventListener('focusout', event => {
      if (inputs.includes(event.target)) sync(api.getState(),true);
    });
    form.addEventListener('input', event => { if (event.target.matches('[data-project-field]')) write(event.target,value(event.target)); });
    form.addEventListener('change', event => { if (event.target.matches('[data-project-check]')) write(event.target,value(event.target)); });
    projectEditor = {sync,review,download:() => withResolved(() => download(id))};
    try {
      const cached = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
      for (const item of Array.isArray(cached) ? cached : []) {
        const input = inputs[item?.[0]], mine = item?.[1];
        if (!input || typeof mine !== typeof value(input) || mine === value(input)) continue;
        conflicts.set(input,value(input)); setValue(input,typeof mine === 'string' ? mine.slice(0,5000) : mine);
      }
      renderConflicts();
    } catch { /* An unavailable session store does not prevent editing. */ }
  }
  function download(id){const p=D.projects[id];if(!p)return;const saved=get().projects[id]||{fields:[],checks:[],reviewed:false};const text=`${p.title}\nMyCyberTutor fictional learning project\nStatus: ${saved.reviewed?'Self-reviewed':'Draft'}; not independently assessed\n\nCase evidence\n${p.evidence}\n\n`+p.fields.map(([label],i)=>`${label}\n${saved.fields[i]||'(Not written)'}\n`).join('\n')+'\nSelf-review checklist\n'+p.rubric.map((r,i)=>`${saved.checks[i]?'[x]':'[ ]'} ${r}`).join('\n');const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`mycybertutor-${id}-portfolio.txt`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);document.querySelector('#project-status').textContent='Work sample downloaded. Draft changes remain saved here.';}
  function mount(adapter){
    document.addEventListener('submit', event => {
      if (event.target.id === 'career-project-form') event.preventDefault();
    });
    api=adapter;update(api.getState());
    document.addEventListener('click',event => {
      const start = event.target.closest('[data-career-next]');
      if (start && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
        const id = start.dataset.careerNext, step = nextStep(api.getState(),id);
        if (document.body.dataset.career === id && step.kind !== 'lesson') {
          event.preventDefault();
          if (step.kind === 'exercise') showExercise(step.id); else openProject(id);
        }
        return;
      }
      const b=event.target.closest('[data-career-action]'); if(!b || b.disabled)return;
      const id=b.dataset.id;
      switch(b.dataset.careerAction) {
        case 'exercise': showExercise(id);break;
        case 'answer': answer(Number(b.dataset.index));break;
        case 'next': if(active?.correct){active.index++;active.correct=false;renderExercise();}break;
        case 'close': document.querySelector('#learning-dialog').close();break;
        case 'project': openProject(id);break;
        case 'review-project': projectEditor?.review();break;
        case 'download-project': projectEditor?.download();break;
      }
    });
    const track = document.body.dataset.career, activity = new URLSearchParams(location.search).get('activity');
    if (track && activity) {
      const isProject = activity === 'project';
      const valid = isProject || D.exercises[track]?.some(x => x.id === activity);
      if (valid) {
        const opener = document.querySelector(isProject ? '[data-career-action="project"]' : '[data-career-action="exercise"][data-id="'+activity+'"]');
        opener?.focus({preventScroll:true});
        history.replaceState(null,'',location.pathname+(isProject?'#project':'#exercises'));
        if (isProject) openProject(track); else showExercise(activity);
      }
    }
  }
  return {clean,merge,roadmap,nextStep,update,mount,openTrack,includesLesson,remember,mountLesson};
})();
