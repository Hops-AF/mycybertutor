/* MyCyberTutor: dependency-free, local-first learning application. No network API calls. */
(() => {
  'use strict';
  const D = window.MYCT_DATA;
  const learning = window.MYCT_LEARNING;
  if (!D || !Array.isArray(D.lessons)) return;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${esc(name)}"/></svg>`;
  const lessonById = new Map(D.lessons.map(l => [l.id, l]));
  const pathById = new Map(D.paths.map(p => [p.id, p]));
  const beginnerRoute = [
    {id:'essentials-3', label:'Spot a phishing message'},
    {id:'essentials-2', label:'Passwords and two-step sign-in'},
    {id:'essentials-8', label:'Set up a way back in'}
  ];
  const beginnerRouteIndex = new URLSearchParams(location.search).get('route') === 'beginner'
    ? beginnerRoute.findIndex(step => step.id === document.body.dataset.lesson)
    : -1;
  const validTerms = new Set(D.flashcards.map(f => f.id));
  const STORAGE_KEY = 'mycybertutor.progress.v1';
  const dialog = $('#learning-dialog');
  const content = $('#dialog-content');
  const defaultState = () => ({version:1, completed:[], known:[], labs:[], quizzes:[], lastLesson:null});
  let state = defaultState();
  let storageAvailable = true;
  let currentView = '';
  let activeFilter = 'all';
  let lessonSelection = null;
  let lessonChecked = false;
  let activeLessonStage = null;
  let restorePractice;
  let currentLesson = null;
  let quiz = null;
  let flashIndex = 0;
  let flashFlipped = false;
  let flashOrder = [...D.flashcards];
  let flags = new Set();
  let labStage = '';
  let toastTimer;
  let previousFocus;
  let shareMessage = null;

  function validState(raw, strict = false) {
    if (!raw || typeof raw !== 'object' || raw.version !== 1 || !Array.isArray(raw.completed) || !Array.isArray(raw.known) || !Array.isArray(raw.labs) || !Array.isArray(raw.quizzes)) {
      if (strict) throw new Error('This is not a supported MyCyberTutor progress backup.');
      return defaultState();
    }
    const out = defaultState();
    out.completed = [...new Set(raw.completed.filter(id => typeof id === 'string' && lessonById.has(id)))];
    out.known = [...new Set(raw.known.filter(id => typeof id === 'string' && validTerms.has(id)))];
    out.labs = [...new Set(raw.labs.filter(id => ['phishing','triage','suspicious-inbox'].includes(id)))];
    out.quizzes = raw.quizzes.filter(q => q && ['quiz','assessment','review','quick'].includes(q.mode) && Number.isInteger(q.total) && q.total > 0 && q.total <= D.lessons.length && Number.isInteger(q.score) && q.score >= 0 && q.score <= q.total && typeof q.date === 'string' && Number.isFinite(Date.parse(q.date))).slice(-50).map(q => ({mode:q.mode,total:q.total,score:q.score,date:q.date}));
    if (Array.isArray(raw.review)) out.review = learning.clean(raw.review, D);
    if (typeof raw.beginnerRouteStarted === 'boolean') {
      out.beginnerRouteStarted = raw.beginnerRouteStarted;
    } else if ((!raw.activePath || raw.activePath === 'essentials') &&
               beginnerRoute.some(step => step.id === raw.lastLesson || (!raw.lastLesson && out.completed.includes(step.id)))) {
      // Older progress records did not distinguish route visits from standalone lessons.
      out.beginnerRouteStarted = true;
    }
    for (const {id} of beginnerRoute) {
      const checkpoint = learning.lessonCheckpoint(id, raw.lessonCheckpoints?.[id]);
      if (checkpoint) (out.lessonCheckpoints ??= {})[id] = checkpoint;
    }
    out.lastLesson = lessonById.has(raw.lastLesson) ? raw.lastLesson : null;
    if (pathById.has(raw.activePath)) out.activePath = raw.activePath;
    if (raw.careers) out.careers = window.MYCT_CAREERS.clean(raw.careers);
    if (raw.missions) out.missions = window.MYCT_MISSIONS?.clean(raw.missions) || {};
    if (raw.practiceCheckpoints) {
      const checkpoints=window.MYCT_MISSIONS?.mergePracticeCheckpoints(null,raw.practiceCheckpoints)||{};
      if (Object.keys(checkpoints).length) out.practiceCheckpoints=checkpoints;
    }
    return out;
  }
  try {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing) state = validState(JSON.parse(existing));
    // Test writing even on the first visit; private browsing and blocked storage can fail.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    storageAvailable = false;
    $('#storage-warning').hidden = false;
  }
  function readLatestProgress() {
    if (!storageAvailable) return;
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      state = value ? validState(JSON.parse(value)) : defaultState();
    } catch {
      storageAvailable = false;
      $('#storage-warning').hidden = false;
    }
  }
  function persistState() {
    if (storageAvailable) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
      catch (error) { storageAvailable = false; $('#storage-warning').hidden = false; }
    }
  }
  function save() {
    persistState();
    renderPaths();
    window.MYCT_CAREERS.update(state);
    renderContinue();
    updatePageLessonStatus();
    $('#nav-progress').textContent = state.completed.length;
    $('#nav-progress').hidden = state.completed.length === 0;
  }
  if (document.querySelector('[data-inbox-page]')) {
    const id='suspicious-inbox';
    window.MYCT_INBOX = {
      read() {
        return {stage:state.practiceCheckpoints?.[id]?.stage||'message', complete:state.labs.includes(id), saved:storageAvailable};
      },
      record(stage, complete=false) {
        readLatestProgress();
        const checkpoint=window.MYCT_MISSIONS.practiceCheckpoint(id,{stage});
        if (!checkpoint) return false;
        if (complete && !state.labs.includes(id)) state.labs.push(id);
        if (state.labs.includes(id)) {
          if (state.practiceCheckpoints) delete state.practiceCheckpoints[id];
        } else {
          (state.practiceCheckpoints ??= {})[id]=checkpoint;
        }
        persistState();
        return storageAvailable;
      },
    };
  }
  function finishedBeginnerFocus() {
    return state.beginnerRouteStarted && !nextBeginnerLesson() && !pathById.get(state.activePath)?.career
      && (!state.lastLesson || beginnerRoute.some(step => step.id === state.lastLesson));
  }
  function beginnerFollowUp() {
    if (state.missions?.['code-chat'] === 'complete') {
      return {href:'/#progress', label:'View my progress', description:'You finished all three lessons and kept Leo’s sign-in code private in the chat challenge.'};
    }
    return {href:'/challenges/code-chat/?from=beginner-route', label:'Try the sign-in code challenge',
      description:'A message from Sam asks for Leo’s sign-in code. Take one minute to decide how to check who’s asking and keep his account safe.'};
  }
  function updatePageLessonStatus() {
    const id = document.body.dataset.lesson;
    const status = $('#page-lesson-status');
    if (!status || !lessonById.has(id)) return;
    const completed = state.completed.includes(id);
    status.textContent = completed ? (storageAvailable ? 'Lesson completed. Your small win is saved in this browser.' : 'Lesson complete on this page. Export a backup before leaving.') : 'Complete the check-in to save this lesson to your progress.';
    const onBeginnerRoute = beginnerRouteIndex !== -1;
    const pending = onBeginnerRoute ? nextBeginnerLesson() : null;
    const finished = onBeginnerRoute && !pending;
    status.classList.toggle('lesson-completed', completed);
    const actions = $('#lesson-recap-actions');
    const heading = $('#recap-heading');
    const template = $('#lesson-next-action');
    if (actions && heading && template) {
      if (finished) {
        const step = beginnerFollowUp();
        heading.dataset.lessonTitle ??= heading.textContent;
        heading.textContent = 'Beginner route complete.';
        status.textContent = storageAvailable ? 'All three lessons are saved in this browser.' : 'All three lessons are complete on this page. Export a backup before leaving.';
        actions.innerHTML = `<a class="button primary" href="${esc(step.href)}">${esc(step.label)}</a>`;
        let description = $('#route-finish-description');
        if (!description) {
          description = document.createElement('p');
          description.id = 'route-finish-description';
          description.className = 'stage-description';
        }
        description.textContent = step.description;
        heading.after(description, actions, status);
      } else {
        if (heading.dataset.lessonTitle) {
          heading.textContent = heading.dataset.lessonTitle;
          delete heading.dataset.lessonTitle;
          $('#route-finish-description')?.remove();
          template.before(actions, status);
        }
        let nextAction = template.innerHTML;
        const active = pathById.get(document.body.dataset.lessonCareer || state.activePath);
        if (onBeginnerRoute) {
          nextAction = `<a class="button primary" href="${esc(beginnerLessonUrl(pending))}">${esc(beginnerContinueLabel(pending))}</a>`;
        } else if (active?.career) {
          const step = window.MYCT_CAREERS.nextStep(state, active.id);
          nextAction = `<a class="button primary" href="${esc(step.href)}">${esc(step.label)}</a>`;
        }
        actions.innerHTML = completed ? `${nextAction}<button class="button secondary" data-action="share-progress" data-id="${id}">Share this win</button>` : '<a class="button primary" href="#lesson-checkin">Go to the check-in</a>';
      }
    }
    $$('[data-path-progress]').forEach(n => n.textContent = `${completedIn(n.dataset.pathProgress)} of ${pathLessons(n.dataset.pathProgress).length} lessons complete`);
  }
  function toast(message) {
    clearTimeout(toastTimer);
    $('#toast').textContent = message;
    $('#toast').hidden = false;
    toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 4500);
  }
  function sizeProgressBars(root) {
    for (const fill of root.querySelectorAll('[data-progress-fill]')) {
      const bar = fill.parentElement;
      const max = Number(bar.getAttribute('aria-valuemax'));
      const value = Number(bar.getAttribute('aria-valuenow'));
      fill.style.width = (max > 0 ? Math.min(1, Math.max(0, value / max)) * 100 : 0) + '%';
    }
  }
  function setView(name, html, focus = true) {
    currentView = name;
    window.MYCT_MOTION?.pauseAll();
    window.MYCT_FOUNDATION_LABS?.pauseAll();
    $$('.lesson-clip video').forEach(video => video.pause());
    content.innerHTML = html;
    sizeProgressBars(content);
    window.MYCT_MOTION?.mount();
    if (!dialog.open) {
      previousFocus = document.activeElement;
      dialog.showModal();
    }
    dialog.scrollTop = 0;
    if (focus) requestAnimationFrame(() => $('#dialog-title', content)?.focus({preventScroll:true}));
  }
  function closeDialog() { dialog.close(); }
  dialog.addEventListener('close', () => { currentView = ''; previousFocus?.focus?.({preventScroll:true}); });
  $('#dialog-close').addEventListener('click', closeDialog);
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeDialog();
  });
  const title = (text) => `<h2 id="dialog-title" class="dialog-title" tabindex="-1">${esc(text)}</h2>`;
  const sourceLinks = (refs) => `<div class="source-links">Read the source: ${[...new Set(refs)].filter(r => D.sources[r]).map(r => `<a href="${esc(D.sources[r].url)}" target="_blank" rel="noopener noreferrer">${esc(D.sources[r].title)} ${icon('up-right')}</a>`).join(' · ')}</div>`;
  const pathLessons = id => D.lessons.filter(l => l.path === id);
  const completedIn = id => pathLessons(id).filter(l => state.completed.includes(l.id)).length;
  const nextIn = id => pathLessons(id).find(l => !state.completed.includes(l.id)) || pathLessons(id)[0];
  const shuffle = arr => { const copy = [...arr]; for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [copy[i],copy[j]] = [copy[j],copy[i]]; } return copy; };

  function renderPaths() {
    if (!$('#path-grid')) return;
    const query = ($('#path-search')?.value || '').trim().toLowerCase();
    const matches = D.paths.filter(p => (activeFilter === 'all' || p.level === activeFilter) && `${p.name} ${p.description} ${p.topics.join(' ')} ${pathLessons(p.id).map(l => l.title).join(' ')}`.toLowerCase().includes(query));
    $('#path-grid').innerHTML = matches.map(p => {
      const n = D.paths.indexOf(p) + 1;
      const completed = completedIn(p.id);
      const total = pathLessons(p.id).length;
      return `<article class="path-card"><div class="path-card-top ${esc(p.color)}"><span class="path-card-icon">${icon(p.icon)}</span><span class="level">${esc(p.level)}</span><span class="path-card-index" aria-hidden="true">0${n}</span></div><div class="path-card-body"><span class="path-label">${esc(p.label)}</span><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><div class="path-card-meta"><span>${icon('book')} ${total} lessons</span><span>${icon('clock')} Self-paced</span></div>${completed ? `<div class="card-progress" role="progressbar" aria-label="${esc(p.name)} completed lessons" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${completed}"><span data-progress-fill></span></div>` : ''}<button class="path-card-cta" data-action="course" data-id="${esc(p.id)}">${p.career ? 'View career track' : completed === total ? 'Revisit this path' : completed ? `Continue · ${completed}/${total} complete` : 'Explore this path'} ${icon('arrow')}</button></div></article>`;
    }).join('');
    sizeProgressBars($('#path-grid'));
    $('#path-empty').hidden = matches.length > 0;
    $('#path-count').textContent = `${matches.length} learning ${matches.length === 1 ? 'path' : 'paths'} shown.`;
  }
  function learningFocus() {
    const active = pathById.get(document.body.dataset.career || state.activePath || lessonById.get(state.lastLesson)?.path || 'essentials');
    if (active?.career) {
      const step = window.MYCT_CAREERS.nextStep(state,active.id);
      const phase = window.MYCT_CAREERS.roadmap(state,active.id).find(p=>p.id===step.stage);
      return {path:active, step, done:phase.done, total:phase.total, milestone:step.complete?'Your work sample is self-reviewed. Keep building on it.':`${phase.label}: ${phase.done} of ${phase.total} complete.`};
    }
    const recommended=learning.next(state,D);
    const next=!state.lastLesson&&state.missions?.['fake-store']==='complete'&&!state.completed.includes('essentials-3')?lessonById.get('essentials-3'):recommended;
    const path = active || pathById.get(next?.path) || D.paths[0];
    const done=completedIn(path.id), total=pathLessons(path.id).length;
    const goal=done<3?Math.min(3,total):total;
    const remaining=goal-done;
    return {path, done, total:goal, milestone:remaining?`${remaining} more ${remaining===1?'lesson':'lessons'} to ${goal===total?'finish this foundation':'reach your first 3-lesson milestone'}.`:'Foundation complete. Ready to put it into practice.',step:next?{kind:'lesson',id:next.id,href:next.url,title:next.title,label:state.completed.length||state.lastLesson?'Continue learning':'Start my first lesson',minutes:next.minutes}:null};
  }
  function focusAction(focus) {
    const step=focus.step;
    return step ? `<a class="button primary" href="${esc(step.href)}" ${focus.path.career?`data-career-next="${focus.path.id}"`:''}>${esc(step.label)}</a>` : '<button class="button primary" data-action="quick">Practice what I learned</button>';
  }
  function nextBeginnerLesson() {
    return beginnerRoute.find(step => !state.completed.includes(step.id));
  }
  function beginnerLessonUrl(step) {
    const target = state.lessonCheckpoints?.[step.id]?.target;
    return lessonById.get(step.id).url + '?route=beginner' + (target ? '#' + target : '');
  }
  function beginnerContinueLabel(step) {
    return `Continue to lesson ${beginnerRoute.indexOf(step) + 1} of ${beginnerRoute.length} · ${step.label}`;
  }
  function nextLearningFocus() {
    const progress = beginnerRoute.filter(step => state.completed.includes(step.id)).length;
    const unfinished = beginnerRoute.find(step => step.id === state.lastLesson && !state.completed.includes(step.id));
    const lastWasBeginner = beginnerRoute.some(step => step.id === state.lastLesson);
    const hasChosenPath = Boolean(document.body.dataset.career || state.activePath || state.lastLesson);
    const currentCareer = pathById.get(document.body.dataset.career || state.activePath)?.career;
    if (currentCareer || (hasChosenPath && !(state.beginnerRouteStarted && (lastWasBeginner || !state.lastLesson)))) {
      return learningFocus();
    }

    if (!hasChosenPath && !state.beginnerRouteStarted && !state.completed.length) {
      const started = window.MYCT_MISSIONS.savedActivities(state).filter(item => item.status === 'started');
      if (started.length === 1) {
        const activity = started[0];
        return {path:{name:'Your practice'}, milestone:'One activity in progress.', done:0, total:1, hideMeter:true,
          step:{title:activity.title, label:'Open ' + activity.title, href:activity.href}};
      }
    }
    const next = unfinished || nextBeginnerLesson();
    const path = {name:'Beginner route'};
    if (!next) {
      return {path, done:progress, total:beginnerRoute.length, finished:true,
        milestone:state.missions?.['code-chat'] === 'complete'
          ? 'All three lessons and the sign-in code challenge are complete.' : 'All three beginner lessons complete.',
        step:beginnerFollowUp()};
    }
    const lesson = lessonById.get(next.id);
    return {path, done:progress, total:beginnerRoute.length,
      milestone:`${progress} of ${beginnerRoute.length} lessons complete.`,
      step:{kind:'lesson', id:lesson.id, title:next.label, minutes:lesson.minutes, href:beginnerLessonUrl(next),
        label:state.beginnerRouteStarted || progress ? beginnerContinueLabel(next) : 'Start the 3-lesson beginner path'}};
  }
  function hasLearningRecord() {
    return Boolean(state.lastLesson || state.activePath || state.beginnerRouteStarted ||
      state.completed.length || state.known.length || state.labs.length || state.quizzes.length ||
      state.review?.length || Object.keys(state.missions || {}).length);
  }
  function renderContinue() {
    const hero = $('#beginner-route-start');
    const panel = $('#continue-learning');
    if (!hero && !panel) return;
    const focus = nextLearningFocus();
    const returning = hasLearningRecord();
    const beginner = focus.path.name === 'Beginner route';
    const next = nextBeginnerLesson();
    const secondaryStart = $('[data-beginner-route-start]:not(#beginner-route-start)');
    if (secondaryStart) {
      secondaryStart.href = next ? beginnerLessonUrl(next) : beginnerFollowUp().href;
      secondaryStart.firstElementChild.textContent = !next ? beginnerFollowUp().label :
        state.beginnerRouteStarted || state.completed.some(id => beginnerRoute.some(step => step.id === id))
          ? beginnerContinueLabel(next) : secondaryStart.dataset.startLabel;
    }
    if (hero) {
      const lead = $('.field-home-copy .hero-lead');
      lead.dataset.originalLead ??= lead.textContent;
      const label = $('.home-path-label');
      const alternate = $('.home-career-entry');
      const step = focus.step;
      hero.href = step?.href || '/#progress';
      hero.firstElementChild.textContent = step ? (!beginner && step.kind === 'lesson' ? 'Continue: ' + step.title : step.label) : 'View my progress';
      label.textContent = returning ? focus.path.name : 'Beginner path · Start here';
      lead.textContent = returning ? (focus.finished ? 'Beginner route complete. ' + step.description :
        focus.milestone) : lead.dataset.originalLead;
      if (alternate) alternate.hidden = returning;
    }
    if (!panel) return;
    panel.hidden = true;
    panel.replaceChildren();
  }
  function viewCourse(id) {
    const p = pathById.get(id); if (!p) return;
    if (p.career) { window.MYCT_CAREERS.openTrack(id); return; }
    window.MYCT_ANALYTICS?.track('track_view',{track_id:id});
    setView('course', `<p class="eyebrow">YOUR LEARNING PATH</p>${title(p.name)}<p class="dialog-lead">${esc(p.description)}</p><div class="dialog-meta"><span class="pill">${icon(p.icon)} ${esc(p.level)}</span><span>${pathLessons(id).length} short lessons</span><span>${completedIn(id)} of ${pathLessons(id).length} complete</span></div><div class="outcome"><strong>BY THE END OF THIS PATH</strong>${esc(p.outcome)}</div><div class="lesson-list">${pathLessons(id).map((l,i) => `<a class="lesson-row" href="${esc(l.url)}"><span class="lesson-number ${state.completed.includes(l.id) ? 'done' : ''}">${state.completed.includes(l.id) ? icon('check') : '0'+(i+1)}</span><span><strong>${esc(l.title)}</strong><small>${state.completed.includes(l.id) ? 'Completed · revisit any time' : 'Read, reflect, and check your understanding'}</small></span>${icon('chevron')}</a>`).join('')}</div><p class="dialog-note">Work through the lessons in order, or jump into a topic. You can revisit anything at any time.</p>`);
  }
  function answerOptions(q, action) {
    return `<div class="answer-options" role="group" aria-label="Answer choices">${q.options.map((opt,i) => `<button class="answer-option" data-action="${esc(action)}" data-index="${i}" aria-pressed="false"><span class="option-letter">${String.fromCharCode(65+i)}</span><span>${esc(opt)}</span></button>`).join('')}</div>`;
  }
  function lessonQuiz(l) {
    return `<section class="knowledge-box" aria-labelledby="lesson-question"><p class="eyebrow">A SMALL CHECK-IN</p><h3 id="lesson-question">${esc(l.quiz.question)}</h3>${answerOptions(l.quiz,'lesson-answer')}<div id="lesson-feedback" aria-live="polite"></div><div class="dialog-actions" id="lesson-actions"><button class="button primary" data-action="lesson-check" id="lesson-check" disabled>Check my answer</button></div></section>`;
  }
  function viewLesson(id) {
    const l = lessonById.get(id); if (!l) return;
    if (document.body.dataset.lesson === id) {
      if (dialog.open) closeDialog();
      beginLesson(id);
      showLessonStage('learn');
    } else location.assign(l.url);
  }
  function renderLessonCheckin() {
    const l = lessonById.get(currentLesson), surface = $('#lesson-checkin');
    if (!l || !surface) return;
    lessonSelection = null; lessonChecked = false;
    surface.innerHTML = state.completed.includes(l.id)
      ? `<div class="lesson-completed">${icon('check')} You completed this lesson. ${storageAvailable?'Your small win is saved.':'Export a backup before leaving this page.'}</div><button class="button primary" data-lesson-stage="recap">See your recap and next step</button>`
      : lessonQuiz(l);
  }
  function beginLesson(id, requestedCareer) {
    const l = lessonById.get(id); if (!l) return;
    currentLesson = id;
    if (beginnerRouteIndex !== -1) {
      state.beginnerRouteStarted = true;
      state.activePath = l.path;
    } else if (state.beginnerRouteStarted === undefined) {
      state.beginnerRouteStarted = false;
    }
    state.lastLesson = id;
    const career = window.MYCT_CAREERS;
    const selected = career.includesLesson(requestedCareer, id) ? requestedCareer : state.activePath;
    state.activePath = beginnerRouteIndex === -1 && career.includesLesson(selected,id) ? selected : l.path;
    if (career.includesLesson(state.activePath,id)) {
      const previous = state.careers?.resume?.[state.activePath];
      career.remember(state,state.activePath,{kind:'lesson',id,target:previous?.id === id ? previous.target : 'learn'});
    }
    save(); renderLessonCheckin();
  }
  function rememberCheckpoint(changes) {
    const career = window.MYCT_CAREERS;
    const track = document.body.dataset.lessonCareer || state.activePath;
    if (changes.target && career.includesLesson(track, currentLesson)) {
      readLatestProgress();
      career.remember(state,track,{kind:'lesson',id:currentLesson,target:changes.target});
      persistState();
    }
    if (!beginnerRoute.some(step => step.id === currentLesson)) return;
    readLatestProgress();
    const previous = state.lessonCheckpoints?.[currentLesson];
    const checkpoint = learning.lessonCheckpoint(currentLesson, {...previous, ...changes});
    if (JSON.stringify(previous) === JSON.stringify(checkpoint)) return;
    (state.lessonCheckpoints ??= {})[currentLesson] = checkpoint;
    state.lastLesson = currentLesson;
    if (beginnerRouteIndex !== -1) { state.beginnerRouteStarted = true; state.activePath = lessonById.get(currentLesson).path; }
    persistState();
  }
  function rememberCheckin() {
    if (activeLessonStage !== 'try' || !beginnerRoute.some(step => step.id === currentLesson)) return;
    if (location.hash !== '#lesson-checkin') history.replaceState(null, '', '#lesson-checkin');
    rememberCheckpoint({target:'lesson-checkin'});
  }
  function restoreLessonPractice() {
    const checkpoint = state.lessonCheckpoints?.[currentLesson];
    restorePractice?.(checkpoint?.practice);
    if (!beginnerRoute.some(step => step.id === currentLesson)) return;
    const answer = $('#learn .answer-reveal');
    if (answer) answer.open = Boolean(checkpoint?.revealed);
  }
  function showLessonStage(stage, focus = true) {
    if (!['learn','try','recap'].includes(stage) || !document.body.dataset.lesson) return;
    activeLessonStage = stage;
    if (focus) rememberCheckpoint({target:stage});
    window.MYCT_MOTION?.pauseAll();
    window.MYCT_FOUNDATION_LABS?.pauseAll();
    $$('.lesson-clip video').forEach(video => video.pause());
    $$('[data-lesson-panel]').forEach(panel => panel.hidden = panel.dataset.lessonPanel !== stage);
    $$('.lesson-steps [data-lesson-stage]').forEach(button => {
      if (button.dataset.lessonStage === stage) button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    });
    if (focus) {
      history.replaceState(null,'',location.pathname+location.search+'#'+stage);
      const panel = $(`[data-lesson-panel="${stage}"]`);
      panel?.querySelector('.stage-heading')?.focus({preventScroll:true});
      // The stage controls may already be pinned, so scroll to the panel itself.
      panel?.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  function mountLessonPage() {
    const id = document.body.dataset.lesson;
    if (!lessonById.has(id)) return;
    const position = $('#lesson-position');
    if (beginnerRouteIndex !== -1 && position) {
      position.textContent = `Beginner route · Lesson ${beginnerRouteIndex + 1} of ${beginnerRoute.length} · About ${lessonById.get(id).minutes} minutes`;
    }
    beginLesson(id, new URLSearchParams(location.search).get('career'));
    const lessonTrack = state.activePath;
    window.MYCT_CAREERS.mountLesson(lessonTrack,lessonById.get(id));
    window.MYCT_ANALYTICS?.track('lesson_start',{lesson_id:id});
    $$('.lesson-steps, .lesson-stage-actions, #lesson-recap-actions').forEach(node => node.hidden = false);
    const checkin = $('#lesson-checkin');
    function openStageFromHash(initial = false) {
      const checkpoint = state.lessonCheckpoints?.[id];
      const cursor = state.careers?.resume?.[lessonTrack];
      const savedTarget = (cursor?.id === id && cursor.target !== 'learn' && cursor.target) || checkpoint?.target || (beginnerRoute.some(step => step.id === id) && state.completed.includes(id) ? 'recap' : 'learn');
      const requested = document.getElementById(location.hash.slice(1));
      if (!initial && location.hash && !requested?.closest('[data-lesson-panel]')) return;
      const target = requested?.closest('[data-lesson-panel]') ? requested : document.getElementById(savedTarget);
      const panel = target?.closest('[data-lesson-panel]');
      if (!panel) return;
      showLessonStage(panel.dataset.lessonPanel, false);
      rememberCheckpoint({target:target === checkin ? 'lesson-checkin' : panel.dataset.lessonPanel});
      if (target !== panel || (initial && !location.hash && savedTarget !== 'learn')) {
        const focusTarget = target === panel ? $('.stage-heading', panel) : target;
        focusTarget.tabIndex = -1;
        focusTarget.focus({preventScroll:true});
        target.scrollIntoView({block:'start',behavior:'instant'});
        // Lab scripts mount after the app and change the check-in's vertical position.
        if (initial && target === checkin && document.readyState !== 'complete') {
          window.addEventListener('load', () => {
            if (document.activeElement === checkin && activeLessonStage === 'try') checkin.scrollIntoView({block:'start',behavior:'instant'});
          }, {once:true});
        }
      }
    }
    restoreLessonPractice();
    openStageFromHash(true);
    if (beginnerRoute.some(step => step.id === id)) {
      window.MYCT_LESSON_PRACTICE = {
        mount(restore) { restorePractice = restore; restore(state.lessonCheckpoints?.[id]?.practice); },
        write(practice) {
          history.replaceState(null, '', '#try');
          rememberCheckpoint({target:'try', practice});
        }
      };
      checkin.addEventListener('focusin', rememberCheckin);
      // A learner can read the question without selecting an answer.
      let userScrolled = false;
      const markScroll = () => { userScrolled = activeLessonStage === 'try'; };
      window.addEventListener('wheel', markScroll, {passive:true});
      window.addEventListener('touchmove', markScroll, {passive:true});
      window.addEventListener('keydown', event => {
        if (['PageDown','PageUp','ArrowDown','ArrowUp','Home','End',' '].includes(event.key)) markScroll();
      });
      document.addEventListener('scrollend', () => {
        if (!userScrolled || activeLessonStage !== 'try') return;
        userScrolled = false;
        const bounds = checkin.getBoundingClientRect();
        if (bounds.top < innerHeight / 2 && bounds.bottom > 0) rememberCheckin();
        else if (bounds.top >= innerHeight && location.hash === '#lesson-checkin') {
          history.replaceState(null, '', '#try');
          rememberCheckpoint({target:'try'});
        }
      });
      const answer = $('#learn .answer-reveal');
      answer?.addEventListener('toggle', () => {
        if (answer.open !== Boolean(state.lessonCheckpoints?.[id]?.revealed)) rememberCheckpoint({revealed:answer.open});
      });
    }
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-lesson-stage]');
      if (button) showLessonStage(button.dataset.lessonStage);
    });
    window.addEventListener('hashchange', () => openStageFromHash());
  }
  function selectLessonAnswer(index) {
    const l = lessonById.get(currentLesson);
    if (!l || lessonChecked || !Number.isInteger(index) || index < 0 || index >= l.quiz.options.length) return;
    lessonSelection = index;
    $$('[data-action="lesson-answer"]', $('#lesson-checkin')).forEach((b,i) => { b.classList.toggle('selected', i === index); b.setAttribute('aria-pressed', String(i === index)); });
    $('#lesson-check').disabled = false;
  }
  async function submitAnswer(id, mode, selected) {
    const response = await fetch('/api/quiz-answer', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({id, mode, selected}),
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error('Answer check failed');
    return response.json();
  }
  async function checkLesson() {
    const lesson = lessonById.get(currentLesson);
    if (!lesson || lessonSelection === null || lessonChecked) return;
    const feedback = $('#lesson-feedback');
    const button = $('#lesson-check');
    const options = $$('[data-action="lesson-answer"]', $('#lesson-checkin'));
    const selected = lessonSelection;
    lessonChecked = true;
    button.disabled = true;
    options.forEach(option => option.disabled = true);
    feedback.textContent = 'Checking your answer…';
    let result;
    try {
      result = await submitAnswer(lesson.id, 'lesson', selected);
      if (!Number.isInteger(result?.answer) || result.answer < 0 || result.answer >= lesson.quiz.options.length ||
          typeof result.explanation !== 'string') throw new Error('Invalid answer result');
    } catch {
      if (feedback !== $('#lesson-feedback')) return;
      lessonChecked = false;
      button.disabled = false;
      options.forEach(option => option.disabled = false);
      feedback.textContent = 'Could not check your answer. Try again when you’re connected.';
      button.focus({preventScroll:true});
      return;
    }
    if (feedback !== $('#lesson-feedback')) return;
    const correct = selected === result.answer;
    if (correct) {
      const record = () => {
        if (feedback !== $('#lesson-feedback')) return;
        readLatestProgress();
        completeLesson(lesson);
      };
      if (window.navigator?.locks) await window.navigator.locks.request(STORAGE_KEY, record);
      else record();
    } else {
      readLatestProgress();
      state.review = learning.record(state, D, lesson.id, false);
      save();
    }
    if (feedback !== $('#lesson-feedback')) return;
    options.forEach((option, index) => {
      option.classList.toggle('correct', index === result.answer);
      option.classList.toggle('wrong', index === selected && !correct);
    });
    const success = storageAvailable ? 'Correct. Lesson saved.' : 'Correct. Export a backup before leaving this page.';
    feedback.innerHTML = `<div class="feedback ${correct ? '' : 'wrong'}"><strong>${correct ? success : 'Not quite. Here’s the important distinction.'}</strong>${esc(result.explanation)}</div>`;
    $('#lesson-actions').innerHTML = correct
      ? '<button class="button primary" data-lesson-stage="recap">See your recap and next step</button>'
      : '<button class="button secondary" data-action="lesson-retry">Try the check-in again</button>';
    if (activeLessonStage === 'try') {
      const nextAction = $('#lesson-actions button');
      nextAction.focus({preventScroll:true});
      nextAction.scrollIntoView?.({block:'nearest'});
    }
  }
  function completeLesson(lesson) {
    if (state.completed.includes(lesson.id)) return;
    state.completed.push(lesson.id);
    save();
    window.MYCT_ANALYTICS?.track('lesson_complete',{lesson_id:lesson.id});
    if (pathLessons(lesson.path).every(item => state.completed.includes(item.id))) {
      window.MYCT_ANALYTICS?.track('track_lessons_complete',{track_id:lesson.path});
    }
  }

  function startQuiz(mode) {
    let items;
    if (mode === 'review' || mode === 'quick') {
      items = learning.practice(state, D, mode).map(l => ({...l, quiz:l.practice}));
      if (!items.length) {
        setView('results', `${title('Nothing waiting for review.')}<p class="dialog-lead">Missed topics from new check-ins and quizzes will appear here. Older saved scores do not include individual topics.</p><div class="dialog-actions"><button class="button primary" data-action="quick">Try 5 questions</button><button class="button secondary" data-action="progress">My progress</button></div>`);
        return;
      }
    } else items = mode === 'assessment' ? D.lessons.filter(l => ['essentials-1','essentials-2','systems-1','systems-2','networks-1','networks-2','web-1','web-2','cloud-1','cloud-2','soc-1','soc-2'].includes(l.id)) : shuffle(D.lessons);
    quiz = {mode,items,index:0,selection:null,checked:false,answers:[],recorded:false};
    window.MYCT_ANALYTICS?.track('quiz_start',{quiz_mode:mode});
    renderQuiz();
  }
  function renderQuiz() {
    if (!quiz) return;
    if (quiz.index >= quiz.items.length) return quizResults();
    const l = quiz.items[quiz.index];
    const short = ['review','quick'].includes(quiz.mode);
    setView('quiz', `<p class="eyebrow">${quiz.mode === 'assessment' ? 'LET’S FIND YOUR STARTING POINT' : 'THE KNOWLEDGE CHECK'}</p>${title(quiz.mode === 'review' ? 'Review what I missed.' : quiz.mode === 'quick' ? 'Your five-question practice.' : quiz.mode === 'assessment' ? 'Start with what you know.' : 'A little practice goes a long way.')}<p class="dialog-lead">${short ? 'Apply the concept in a new situation. Missed topics stay on your review list; correct answers clear them.' : quiz.mode === 'assessment' ? 'An informal check, not an exam. Your answers will suggest a place to begin.' : 'Take your time. Every answer comes with an explanation, and you can always revisit a lesson.'}</p><div class="quiz-meta"><span>Question ${quiz.index+1} of ${quiz.items.length}</span><span>${esc(pathById.get(l.path).name)}</span></div><div class="progress-track" role="progressbar" aria-label="Questions answered" aria-valuemin="0" aria-valuemax="${quiz.items.length}" aria-valuenow="${quiz.index}"><span data-progress-fill></span></div><h3 class="quiz-question">${esc(l.quiz.question)}</h3>${answerOptions(l.quiz,'quiz-answer')}<div id="quiz-feedback" aria-live="polite"></div><div class="dialog-actions" id="quiz-actions"><button class="button primary" data-action="quiz-check" id="quiz-check" disabled>Check my answer ${icon('arrow')}</button>${quiz.mode === 'assessment' ? '<button class="button text-button" data-action="quiz-skip">I’m not sure yet</button>' : ''}</div><p class="dialog-note">${quiz.mode === 'assessment' ? 'This suggests a learning path, not a professional skill rating.' : 'This is independent practice, not an official certification exam.'} Checked topics are saved as you go. A quiz score is saved only when you finish.</p>`);
  }
  function selectQuizAnswer(index) {
    if (!quiz || quiz.checked || quiz.pending || !Number.isInteger(index) || index < 0 || index >= quiz.items[quiz.index].quiz.options.length) return;
    quiz.selection = index;
    $$('[data-action="quiz-answer"]', content).forEach((b,i) => { b.classList.toggle('selected',i===index); b.setAttribute('aria-pressed',String(i===index)); });
    $('#quiz-check').disabled = false;
  }
  async function checkQuiz(skipped = false) {
    if (!quiz || quiz.checked || quiz.pending || (quiz.selection === null && !skipped)) return;
    const session = quiz;
    const lesson = session.items[session.index];
    if (skipped) {
      session.answers.push({id: lesson.id, correct: false, selected: null});
      state.review = learning.record(state, D, lesson.id, false);
      save();
      session.checked = true;
      quizNext();
      return;
    }
    const selected = session.selection;
    const feedback = $('#quiz-feedback');
    const controls = $$('[data-action="quiz-answer"], #quiz-actions button', content);
    session.pending = true;
    controls.forEach(control => control.disabled = true);
    feedback.textContent = 'Checking your answer…';
    let result;
    try {
      result = await submitAnswer(lesson.id, session.mode, selected);
    } catch {
      if (quiz !== session || currentView !== 'quiz' || feedback !== $('#quiz-feedback')) return;
      session.pending = false;
      controls.forEach(control => {
        control.disabled = control.id === 'quiz-check' && session.selection === null;
      });
      feedback.textContent = 'Could not check your answer. Try again when you’re connected.';
      $('#quiz-check').focus({preventScroll:true});
      return;
    }
    if (quiz !== session || currentView !== 'quiz' || feedback !== $('#quiz-feedback')) return;
    session.pending = false;
    session.checked = true;
    const correct = selected === result.answer;
    session.answers.push({id: lesson.id, correct, selected, answer: result.answer, explanation: result.explanation});
    state.review = learning.record(state, D, lesson.id, correct); save();
    $$('[data-action="quiz-answer"]', content).forEach((option, index) => {
      option.classList.toggle('correct', index === result.answer);
      option.classList.toggle('wrong', !correct && index === selected);
    });
    feedback.innerHTML = `<div class="feedback ${correct ? '' : 'wrong'}"><strong>${correct ? 'You’ve got it.' : 'Not quite. Here’s why.'}</strong>${esc(result.explanation)}${sourceLinks(lesson.sources)}</div>`;
    $('#quiz-actions').innerHTML = `<button class="button primary" data-action="quiz-next">${session.index === session.items.length-1 ? 'See my results' : 'Next question'} ${icon('arrow')}</button>`;
    $('#quiz-actions button').focus({preventScroll:true});
  }
  function quizNext() { if (!quiz || !quiz.checked) return; quiz.index++; quiz.selection = null; quiz.checked = false; renderQuiz(); }
  function quizResults() {
    const score = quiz.answers.filter(a => a.correct).length;
    const totals = D.paths.map(p => ({...p,total:quiz.items.filter(l => l.path === p.id).length,score:quiz.answers.filter(a => lessonById.get(a.id).path === p.id && a.correct).length}));
    if (!quiz.recorded) {
      window.MYCT_ANALYTICS?.track('quiz_complete',{quiz_mode:quiz.mode});
      state.quizzes.push({mode:quiz.mode,score,total:quiz.items.length,date:new Date().toISOString()});
      state.quizzes = state.quizzes.slice(-50); save(); quiz.recorded = true;
    }
    const short = ['review','quick'].includes(quiz.mode);
    // Begin with the earliest incomplete foundational area. All-correct checks point to applied SOC practice.
    const recommendation = totals.find(p => p.total > 0 && p.score < p.total) || (quiz.mode === 'assessment' ? totals.find(p => p.id === 'soc') : totals.find(p => p.total > 0)) || totals[0];
    setView('results', `<div class="result-hero"><p class="eyebrow">ANOTHER SMALL WIN</p><div class="result-score"><span>${score}<small> / ${quiz.items.length}</small></span></div>${title(short ? 'A little more confident.' : quiz.mode === 'assessment' ? 'Here’s a good place to begin.' : 'Keep the curiosity going.')}<p>${quiz.mode === 'assessment' ? `Your suggested path: <strong>${esc(recommendation.name)}</strong>.` : `${score} of ${quiz.items.length} correct. The explanations are as important as the score.`}</p></div>${quiz.mode === 'assessment' ? `<div class="outcome"><strong>WHY THIS PATH?</strong>${score === quiz.items.length ? 'You answered every question correctly. Try the applied SOC lessons next, or explore any path that interests you.' : `This is the first area in the learning sequence with a missed or skipped question. Start here, then work forward. This small check is guidance, not a complete skill assessment.`}</div>` : ''}${short ? `<div class="outcome"><strong>${learning.clean(state.review, D).length ? `${learning.clean(state.review, D).length} topics still to revisit` : 'Your review list is clear'}</strong>${learning.clean(state.review, D).length ? 'Keep going when you are ready. Each review includes up to five topics.' : 'You have answered your saved review topics correctly. Keep practicing or continue your learning path.'}</div>` : ''}<div class="result-grid">${totals.filter(p => p.total > 0).map(p => `<div class="result-cell"><span>${esc(p.name)}</span><strong>${p.score}/${p.total}</strong></div>`).join('')}</div><div class="dialog-actions">${learning.clean(state.review, D).length ? `<button class="button primary" data-action="review">Review what I missed (${learning.clean(state.review, D).length}) ${icon('refresh')}</button>` : ''}<button class="button secondary" data-action="course" data-id="${recommendation.id}">${quiz.mode === 'assessment' ? 'Explore my suggested path' : 'Review a learning path'} ${icon('arrow')}</button><button class="button secondary" data-action="${quiz.mode === 'review' ? 'quick' : quiz.mode}">${quiz.mode === 'review' ? 'Try 5 questions' : 'Try again'} ${icon('refresh')}</button></div><h3 class="quiz-answers-title">Your answers, explained</h3>${quiz.answers.map(a => { const l = quiz.items.find(l => l.id === a.id); return `<details class="review-row"><summary>${a.correct ? '✓' : '○'} ${esc(l.title)}</summary><p><strong>Your answer:</strong> ${a.selected === null ? 'Not sure yet' : esc(l.quiz.options[a.selected])}</p>${a.selected === null ? '' : `<p><strong>Correct answer:</strong> ${esc(l.quiz.options[a.answer])}</p><p>${esc(a.explanation)}</p>${sourceLinks(l.sources)}`}<button class="inline-link" data-action="lesson" data-id="${l.id}">Review this lesson ${icon('arrow')}</button></details>`; }).join('')}<p class="dialog-note">${storageAvailable ? 'This result is saved in this browser.' : 'This result is saved for this session only.'} Quiz results do not automatically mark lessons complete.</p>`);
  }

  function viewProgress() {
    const fullQuizzes = state.quizzes.filter(q => q.mode === 'quiz');
    const best = fullQuizzes.length ? Math.max(...fullQuizzes.map(q => Math.round(100*q.score/q.total))) + '%' : 'Not yet';
    const focus = nextLearningFocus();
    const challengeDone = state.missions?.['code-chat'] === 'complete';
    const reviews = learning.clean(state.review,D).length;
    const practice = window.MYCT_MISSIONS?.summary(state) || '';
    const labNames = {phishing:'Inbox investigator', triage:'Alert triage', 'suspicious-inbox':'The suspicious inbox'};
    const labs = state.labs.map(id => `<li><span>${esc(labNames[id])}</span><span>Completed</span></li>`).join('');
    const fullRecord=D.paths.map(p=>`<div class="path-progress-row"><div class="path-progress-title"><strong>${esc(p.name)}</strong><span>${completedIn(p.id)} of ${pathLessons(p.id).length}</span></div><div class="progress-track" role="progressbar" aria-label="${esc(p.name)} lessons complete" aria-valuemin="0" aria-valuemax="${pathLessons(p.id).length}" aria-valuenow="${completedIn(p.id)}"><span data-progress-fill></span></div>${p.career?`<a class="inline-link" href="/careers/${p.slug}/">Open career roadmap</a>`:`<a class="inline-link" href="${nextIn(p.id).url}">${completedIn(p.id)===pathLessons(p.id).length?'Revisit this path':'Continue this path'}</a>`}</div>`).join('');
    setView('progress', `${title('My progress')}
      <section class="progress-focus"><h3>${esc(focus.path.name)}</h3><p>${esc(focus.milestone)}</p>
        ${focus.hideMeter ? '' : `<div class="milestone-meter" role="progressbar" aria-label="Current milestone progress" aria-valuemin="0" aria-valuemax="${focus.total}" aria-valuenow="${focus.done}"><span data-progress-fill></span></div>`}
        ${focus.step?.title ? `<p class="progress-next-label">Next up${focus.step.minutes ? ' · '+esc(focus.step.minutes)+' min' : ''}</p><h4>${esc(focus.step.title)}</h4>` : ''}
        ${focus.finished && challengeDone ? '' : focusAction(focus)}
      </section>
      ${practice || labs ? `<section class="progress-activity"><h3>Your practice</h3><ul>${practice}${labs}</ul></section>` : ''}
      ${reviews ? `<p><button class="inline-link" data-action="review">Review ${reviews} missed ${reviews === 1 ? 'topic' : 'topics'}</button></p>` : ''}
      <details class="progress-record"><summary>Full learning record</summary>
        <div class="dashboard-stats">
          <div class="stat-card"><strong>${state.completed.length}<small> / ${D.lessons.length}</small></strong><span>Lessons completed</span></div>
          <div class="stat-card"><strong>${state.known.length}<small> / ${D.flashcards.length}</small></strong><span>Cards marked known</span></div>
          <div class="stat-card"><strong>${best}</strong><span>Best knowledge check</span></div>
        </div>${fullRecord}
        <p class="dialog-note">${state.labs.length} of 3 practice scenarios complete. Your most recent 50 completed quiz results are kept.</p>
        <div class="dialog-actions"><a class="inline-link" href="/challenges/">Browse challenges</a><a class="inline-link" href="/games/">Browse games</a><button class="inline-link" data-action="quick">Try 5 questions</button></div>
      </details>
      <details class="progress-tools"><summary>Share, back up or reset progress</summary>
        <p>${storageAvailable ? 'Your progress is saved in this browser. Export a backup to move it to another device.' : 'Storage is unavailable. Export your progress before leaving this page.'}</p>
        <div class="data-actions"><button class="button secondary" data-action="share-progress">Share my progress</button><button class="button secondary" data-action="export">${icon('download')} Export progress</button><button class="button secondary" data-action="import">Import a backup</button><button class="danger-link" data-action="reset-confirm">Reset progress</button></div>
        <div id="reset-area"></div><p class="dialog-note">Backups include career exercises and portfolio drafts. Existing project drafts take priority when merging.</p>
      </details>`);

  }
  function viewShareProgress(lessonId) {
    const destinations = [['linkedin','in','LinkedIn','Open with site link'],['facebook','f','Facebook','Open with site link'],['x','𝕏','X','Open with caption'],['whatsapp',icon('mail'),'WhatsApp','Choose a conversation'],['sms',icon('mail'),'Text message','Open your messages']];
    setView('share', `<div class="share-sheet"><p class="eyebrow">A SMALL WIN WORTH SHARING</p>${title('Make your progress visible.')}<div id="share-card-studio"></div><div class="share-primary-actions"><button class="button secondary" data-action="share-copy">Copy caption</button>${typeof navigator.share === 'function' ? '<button class="button secondary" data-action="share-native">Share text & link</button>' : ''}</div><p id="share-status" class="share-status" role="status" aria-live="polite"></p><details class="share-details"><summary>Your caption & platform links</summary><label class="share-message-label" for="share-message">Your caption</label><textarea id="share-message" class="share-message" rows="5" readonly></textarea><div class="share-destinations" aria-label="Sharing options">${destinations.map(([id,mark,name,hint])=>`<a class="share-destination" id="share-${id}" ${['facebook','linkedin','sms'].includes(id) ? 'data-action="share-copy-social"' : ''} ${id !== 'sms' ? 'target="_blank" rel="noopener noreferrer"' : ''}><span class="share-platform-icon platform-${id}" aria-hidden="true">${mark}</span><span><strong>${name}</strong><small>${hint}</small></span>${icon('up-right')}</a>`).join('')}</div><p>These links cannot attach your card. Save the image first, then attach it in the app. For Instagram or TikTok, start in that app and choose the saved image. Facebook and LinkedIn may require you to paste the caption.</p></details><p class="share-privacy">${icon('lock')} Cards are made on this device. Only your chosen milestone, optional name, and optional score appear. Answers and project drafts stay private.</p><button class="inline-link share-back" data-action="progress">Back to my progress</button></div>`);
    window.MYCT_CARDS.mount($('#share-card-studio'),state,D,message=>{
      shareMessage=message.earned?message:window.MYCT_SHARE.createMessage(state,D);
      $('#share-message').value=shareMessage.fullText;
      Object.entries(window.MYCT_SHARE.links(shareMessage)).forEach(([name,href])=>{$(`#share-${name}`).href=href;});
      $('#share-status').textContent='';
    },lessonId);
  }
  async function copyShareMessage() {
    if (!shareMessage || currentView !== 'share') return;
    const message = shareMessage.fullText;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(message);
      window.MYCT_ANALYTICS?.track('share_caption_copy');
      if (currentView === 'share') $('#share-status').textContent = 'Message copied. Paste it into your post or conversation.';
    } catch (_) {
      if (currentView !== 'share') return;
      const field = $('#share-message'); const details = field.closest?.('details'); if (details) details.open = true; field.focus(); field.select();
      $('#share-status').textContent = 'Automatic copying is unavailable. Your message is selected; use Copy from your device’s menu.';
    }
  }
  async function shareNative() {
    if (!shareMessage || currentView !== 'share') return;
    if (typeof navigator.share !== 'function') return copyShareMessage();
    const button = $('[data-action="share-native"]', content);
    if (button) button.disabled = true;
    try {
      window.MYCT_ANALYTICS?.track('share_link_open',{platform:'native'});
      await navigator.share({title:shareMessage.title, text:shareMessage.text, url:shareMessage.url});
      // Platform completion does not prove that a post or message was sent.
      if (currentView === 'share') $('#share-status').textContent = 'Share menu closed. Nothing changes in your saved progress.';
    } catch (error) {
      if (currentView === 'share') $('#share-status').textContent = error.name === 'AbortError'
        ? 'Sharing canceled. Your progress is unchanged.'
        : 'The share menu is unavailable here. Choose a platform below or copy your message.';
    } finally {
      if (button) button.disabled = false;
    }
  }
  function exportProgress() {
    const blob = new Blob([JSON.stringify({...state,exportedAt:new Date().toISOString()},null,2)],{type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download=`mycybertutor-progress-${new Date().toISOString().slice(0,10)}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url),2000);
    toast('Progress backup exported. Keep it somewhere safe.');
  }
  $('#progress-import').addEventListener('change', async e => {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      if (file.size > 1000000) throw new Error('This file is too large. Choose a MyCyberTutor JSON backup under 1 MB.');
      const imported = validState(JSON.parse(await file.text()),true);
      // Merge valid records, never inject imported content into markup or overwrite existing completion.
      state.completed = [...new Set([...state.completed,...imported.completed])];
      state.known = [...new Set([...state.known,...imported.known])];
      state.labs = [...new Set([...state.labs,...imported.labs])];
      state.quizzes = [...new Map([...state.quizzes,...imported.quizzes].map(q => [`${q.date}|${q.mode}|${q.score}|${q.total}`,q])).values()].sort((a,b) => Date.parse(a.date)-Date.parse(b.date)).slice(-50);
      state.review = learning.clean([...(state.review || []), ...(imported.review || [])], D);
      if (imported.careers) state.careers = window.MYCT_CAREERS.merge(state.careers, imported.careers);
      if (imported.missions) state.missions = window.MYCT_MISSIONS.merge(state.missions, imported.missions);
      if (imported.practiceCheckpoints || state.practiceCheckpoints) {
        const checkpoints=window.MYCT_MISSIONS.mergePracticeCheckpoints(state.practiceCheckpoints,imported.practiceCheckpoints);
        for (const id of Object.keys(checkpoints)) {
          if (state.missions?.[id]==='complete' || state.labs.includes(id)) delete checkpoints[id];
        }
        if (Object.keys(checkpoints).length) state.practiceCheckpoints=checkpoints;
        else delete state.practiceCheckpoints;
      }
      if (imported.beginnerRouteStarted !== undefined && imported.lastLesson) state.beginnerRouteStarted = imported.beginnerRouteStarted;
      state.lastLesson = imported.lastLesson || state.lastLesson;
      state.activePath = state.activePath || imported.activePath;
      for (const [id, checkpoint] of Object.entries(imported.lessonCheckpoints || {})) {
        const checkpoints = state.lessonCheckpoints ??= {};
        checkpoints[id] = learning.mergeLessonCheckpoint(id, checkpoints[id], checkpoint);
      }
      if (currentLesson) { renderLessonCheckin(); restoreLessonPractice(); }
      save(); document.dispatchEvent(new Event('myct:practice-restore')); viewProgress(); toast('Backup merged with your existing progress.');
    } catch (error) { toast(error instanceof SyntaxError ? 'That file is not valid JSON. Choose a MyCyberTutor progress backup.' : error.message || 'Unable to read that backup.'); }
    e.target.value='';
  });
  function resetConfirm() {
    $('#reset-area').innerHTML = `<div class="confirm-box"><p>This removes this site’s lessons, flashcards, lab completions, quiz history, career exercises, challenge milestones and practice checkpoints, and portfolio drafts from this browser. An exported backup will not be deleted.</p><div class="dialog-actions"><button class="button secondary" data-action="reset">Yes, reset my progress</button><button class="button text-button" data-action="progress">Keep my progress</button></div></div>`;
    $('#reset-area [data-action="progress"]').focus();
  }

  function startFlashcards() { flashOrder=[...D.flashcards]; flashIndex=0; flashFlipped=false; viewFlashcards(); }
  function viewFlashcards(focus = true) {
    const f = flashOrder[flashIndex];
    const known = state.known.includes(f.id);
    setView('flashcards', `<p class="eyebrow">FLIP. REFLECT. REPEAT.</p>${title('Make the concepts stick.')}<p class="dialog-lead">Say the meaning to yourself, then flip the card. Mark it known when you feel comfortable, or keep practicing.</p><div class="quiz-meta"><span>Card ${flashIndex+1} of ${flashOrder.length}</span><span>${state.known.length} marked known</span></div><button class="flashcard" data-action="flash-flip" aria-label="${flashFlipped ? 'Show term' : 'Reveal definition for '+esc(f.term)}"><span class="tiny-label">${flashFlipped ? 'IN PLAIN LANGUAGE' : 'WHAT DOES THIS MEAN?'}</span>${flashFlipped ? `<p>${esc(f.definition)}</p>` : `<strong>${esc(f.term)}</strong>`}<small>${icon('refresh')} ${flashFlipped ? 'Tap to see the term' : 'Tap to reveal the explanation'}</small></button><div class="flashcard-controls"><button class="button secondary" data-action="flash-prev" ${flashIndex===0 ? 'disabled' : ''}>Previous</button><button class="button ${known ? 'secondary' : 'primary'}" data-action="flash-known">${icon(known ? 'check' : 'bulb')} ${known ? 'Known · mark for practice' : 'I know this one'}</button><button class="button secondary" data-action="flash-next">${flashIndex===flashOrder.length-1 ? 'Back to first' : 'Next card'} ${icon('arrow')}</button></div><p class="flash-status" aria-live="polite">${known ? 'This card is in your known set.' : 'Keep practicing. There’s no rush.'}</p><div class="dialog-actions"><button class="inline-link" data-action="lesson" data-id="${f.lesson}">Read the related lesson ${icon('arrow')}</button><button class="inline-link" data-action="flash-shuffle">Shuffle the deck ${icon('refresh')}</button></div>` ,focus);
    if (!focus) $('.flashcard').focus({preventScroll:true});
  }
  function toggleKnown() { const id=flashOrder[flashIndex].id; state.known=state.known.includes(id) ? state.known.filter(k=>k!==id) : [...state.known,id]; save(); viewFlashcards(false); }

  function viewGlossary() {
    setView('glossary', `<p class="eyebrow">THE PLAIN-LANGUAGE GUIDE</p>${title('A little less jargon.')}<p class="dialog-lead">${D.flashcards.length} concepts from the learning paths. Each explanation links back to its lesson and original references.</p><label class="search-box glossary-search">${icon('search')}<input id="glossary-search" type="search" placeholder="Search a term or definition" aria-label="Search the glossary" autocomplete="off"></label><p id="glossary-count" class="dialog-note" aria-live="polite"></p><div id="glossary-list" class="glossary-list"></div>`);
    renderGlossary(); $('#glossary-search').addEventListener('input',renderGlossary);
  }
  function renderGlossary() {
    const q = $('#glossary-search').value.trim().toLowerCase();
    const matches = D.flashcards.filter(f => `${f.term} ${f.definition}`.toLowerCase().includes(q)).sort((a,b)=>a.term.localeCompare(b.term));
    $('#glossary-count').textContent=`${matches.length} ${matches.length===1 ? 'term' : 'terms'} found`;
    $('#glossary-list').innerHTML = matches.length ? matches.map(f=>`<article class="glossary-item"><h3>${esc(f.term)}</h3><p>${esc(f.definition)}</p><button data-action="lesson" data-id="${f.lesson}">See it in a lesson</button></article>`).join('') : '<p class="dialog-note">No matches yet. Try “identity,” “network,” or “access.”</p>';
  }
  function viewSources() {
    setView('sources', `<p class="eyebrow">FOLLOW THE IDEAS BACK TO THE SOURCE</p>${title('Content & references')}<div class="prose"><p>The introductory lessons use original explanations and fictional examples. These primary references provide further reading on the concepts. Links are provided for learning, not as endorsements.</p><p>Each lesson links to its original references for further reading. Standards and guidance can change. Consult the source directly before applying a control in a real environment.</p></div><div class="source-list">${Object.values(D.sources).map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ${icon('up-right')}</a>`).join('')}</div><div class="prose"><h3>What this material is</h3><p>Foundational, independent study. It is not a complete security architecture, an organization-specific response plan, an accredited course, or official certification preparation.</p></div>`);
  }
  function viewPrivacy() {
    setView('privacy', `<p class="eyebrow">YOUR LEARNING, YOUR DEVICE</p>${title('Privacy & local data')}<div class="prose"><h3>What is stored</h3><p>This version stores completed lesson IDs, flashcards marked known, completed practice scenarios, up to 50 finished quiz results, lesson IDs for topics to review, the last lesson opened and current path, the current beginner lesson section and fictional practice observations, challenge milestones, quick-challenge steps and inspected clues, Suspicious Inbox reading progress and completion, completed career exercises, and portfolio draft text and self-review checklists in your browser’s local storage. SOC Shift separately saves case checkpoints, search history, evidence attachments, event timelines, response receipts, and notes on this browser and domain. Its detailed notes are available through the game’s report download; the homepage backup includes only its started/completed status. It does not require an account, email, password, or payment information. Share cards offer an optional display name that is not saved.</p><h3>Optional analytics</h3><p>The public edition ships with usage analytics turned off. If the operator configures Google Analytics 4, the Usage analytics switch in the footer shows your current setting. <a href="/analytics/">Read about analytics and opting out</a>.</p><h3>Hosting and sharing</h3><p>The site operator chooses the host, which may keep request logs separately from application analytics. When you share, only the displayed caption, link, and chosen card image are provided to the selected app. Optional names and quiz scores appear only when selected. Other platforms have their own privacy practices.</p><h3>Your controls</h3><p>Open My progress to export a JSON backup, merge a backup from another device, or reset local progress. Clearing browser site data also removes the local record. A download or exported backup stays wherever you save it until you delete it.</p><h3>Storage limitations</h3><p>Progress does not automatically sync between devices, different browsers, the preview file, and the hosted domain. When storage is blocked, export your progress before leaving or reloading the page. A notice appears in that case.</p><h3>No account or live tutor</h3><p>This is a self-guided, static learning site. No user authentication system, generative AI tutor, or live human chat is connected.</p></div><div class="dialog-actions"><button class="button primary" data-action="progress">Manage my progress ${icon('arrow')}</button></div>`);
  }
  function viewTerms() {
    setView('terms', `<p class="eyebrow">LEARN THOUGHTFULLY</p>${title('Learning guidelines')}<div class="prose"><h3>Practice safely</h3><p>Use these exercises for education. The email addresses, domains, organizations, identities, and logs in the scenarios are fictional. The website does not scan, attack, or authenticate to a real system.</p><h3>Permission comes first</h3><p>Only test systems you own or have explicit authorization to assess. Follow your organization’s policies and approved response plans. A training answer does not authorize an action on someone else’s system.</p><h3>No credential or guarantee</h3><p>A completed path is a local record of study, not a professional certification, exam pass guarantee, job placement guarantee, or assurance that a system is secure. This material is introductory and may not address the requirements of your specific environment.</p><h3>Use the original references</h3><p>Technology changes. Review current official documentation and obtain the appropriate organizational approvals before applying an operational change.</p></div>`);
  }

  // Safe, fictional practice exercises. The .example domains and documentation IPs are not live targets.
  function startPhishing() { flags=new Set(); labStage='flags'; viewPhishing(); }
  const flagDetails = {
    sender:'The sender uses acme-reset.example, not the company’s stated acme.example domain. The familiar display name does not establish identity.',
    urgency:'The 15-minute deadline creates pressure. An urgent demand is a reason to verify, not to bypass your usual checks.',
    destination:'The displayed destination differs from the trusted portal. This is text only; no link is opened or visited.'
  };
  function viewPhishing() {
    setView('phishing', `<p class="eyebrow">GUIDED SCENARIO 01 · INBOX INVESTIGATOR</p>${title('A familiar name. An unfamiliar request.')}<p class="dialog-lead">You work at the fictional Acme organization, whose domain is <strong>acme.example</strong>. Inspect this message. Select the three details that deserve a closer look.</p><div class="simulation-banner">Fictional email. The destination is inert text. Nothing will be sent or opened.</div><div class="investigator-email"><div class="email-toolbar">${icon('mail')} TRAINING INBOX <span>MESSAGE 001</span></div><div class="email-content"><div class="email-safe-detail">To: learner@acme.example</div><button class="hotspot" data-action="flag" data-id="sender" aria-pressed="false"><strong>From:</strong> IT Support &lt;help@acme-reset.example&gt;<span class="flag-mark"></span></button><div id="flag-sender" class="flag-feedback" hidden></div><button class="hotspot" data-action="flag" data-id="urgency" aria-pressed="false"><strong>Subject:</strong> Your password expires in 15 minutes<span class="flag-mark"></span></button><div id="flag-urgency" class="flag-feedback" hidden></div><p>Hello,<br>To keep access to your work account, confirm your password through the portal below. Please complete this immediately to avoid interruption.</p><button class="hotspot" data-action="flag" data-id="destination" aria-pressed="false"><span class="fake-email-cta">Confirm my account</span><br><small>Displayed destination: https://acme-reset.example/verify</small><span class="flag-mark"></span></button><div id="flag-destination" class="flag-feedback" hidden></div><p>Thank you,<br>IT Support</p></div></div><p id="flag-count" class="lab-progress" aria-live="polite">0 of 3 details investigated.</p><div class="dialog-actions"><button id="phish-next" class="button primary" data-action="phish-decision" disabled>Decide what to do next ${icon('arrow')}</button></div><p class="dialog-note">This introductory exercise highlights the selectable evidence. Real suspicious messages may be much less obvious.</p>`);
  }
  function toggleFlag(id) {
    if (labStage !== 'flags' || !flagDetails[id]) return;
    flags.has(id) ? flags.delete(id) : flags.add(id);
    const b = $(`[data-action="flag"][data-id="${id}"]`,content);
    b.classList.toggle('flagged',flags.has(id)); b.setAttribute('aria-pressed',String(flags.has(id)));
    $('.flag-mark',b).textContent=flags.has(id) ? 'FLAGGED' : '';
    $(`#flag-${id}`).hidden=!flags.has(id); $(`#flag-${id}`).textContent=flagDetails[id];
    $('#flag-count').textContent=`${flags.size} of 3 details investigated.`;
    $('#phish-next').disabled=flags.size!==3;
  }
  function phishDecision() {
    if (flags.size !== 3) return;
    labStage='phish-decision';
    setView('phish-decision', `<p class="eyebrow">GUIDED SCENARIO 01 · MAKE THE CALL</p>${title('You spotted the red flags. Now what?')}<p class="dialog-lead">The sender, urgency, and destination all deserve scrutiny. Which action protects the account while verifying the request?</p>${answerOptions({options:['Use the message’s link and enter the password to check whether it works.','Verify through the known company portal or a trusted IT contact, and report the message.','Reply and ask the sender to prove who they are.']},'phish-answer')}<div id="lab-feedback" aria-live="polite"></div><p class="dialog-note">The safe outcome is independent verification, not interacting further with the suspicious request.</p>`);
  }
  function labAnswer(type,index) {
    if ((type==='phishing' && labStage!=='phish-decision') || (type==='triage' && labStage!=='triage-decision')) return;
    const correct = index === 1;
    const action = type==='phishing' ? 'phish-answer' : 'triage-answer';
    const buttons = $$(`[data-action="${action}"]`,content);
    if (index < 0 || index >= buttons.length) return;
    if (!correct) {
      buttons[index].classList.add('wrong');
      $('#lab-feedback').innerHTML=`<div class="feedback wrong"><strong>Take another look.</strong>${type==='phishing' ? 'Use a route you already trust. The suspicious message should not supply the proof of its own legitimacy.' : 'The evidence justifies investigation, but does not prove the cause. Prioritize context and preserve the record before making a conclusion.'} Try another answer.</div>`;
      return;
    }
    buttons.forEach((b,i)=>{b.disabled=true;b.classList.toggle('correct',i===1);b.classList.remove('wrong');});
    labStage='complete';
    if (!state.labs.includes(type)) { state.labs.push(type); save(); }
    $('#lab-feedback').innerHTML=`<div class="feedback"><strong>${type==='phishing' ? 'Good call. Verify independently.' : 'Good call. Investigate before concluding.'}</strong>${type==='phishing' ? 'In this fictional exercise, the suspicious details justify a pause and a report through the organization’s established process.' : 'Preserve the log, verify whether the account activity is expected through a trusted channel, and review related sign-in and post-login evidence. Coordinate any containment through the approved response process.'}${sourceLinks(type==='phishing' ? ['phishing'] : ['mitre','ir'])}</div><div class="dialog-actions"><button class="button primary" data-action="progress">View my progress ${icon('chart')}</button><button class="button secondary" data-action="${type==='phishing' ? 'triage' : 'phishing'}">Try the other scenario ${icon('arrow')}</button></div><p class="dialog-note">Scenario complete. ${storageAvailable ? 'Saved in this browser.' : 'Saved for this session only.'}</p>`;
    $('#lab-feedback .dialog-actions button').focus({preventScroll:true});
  }
  function startTriage() {
    labStage='triage-decision';
    setView('triage', `<p class="eyebrow">GUIDED SCENARIO 02 · ALERT TRIAGE</p>${title('Signal or false alarm?')}<p class="dialog-lead">A sign-in rule flagged this activity for a fictional account. The source has not been confirmed as expected. Read the evidence, then choose your next move.</p><div class="simulation-banner">Synthetic log evidence. All timestamps are UTC. IP addresses are documentation examples, not targets.</div><div class="log-table-wrap"><table class="log-table"><caption class="sr-only">Synthetic authentication evidence for account analyst01</caption><thead><tr><th scope="col">Time (UTC)</th><th scope="col">Account</th><th scope="col">Source IP</th><th scope="col">Result</th></tr></thead><tbody><tr><td>09:40–09:44</td><td>analyst01</td><td>203.0.113.24</td><td class="log-fail">18 failures</td></tr><tr><td>09:45:02</td><td>analyst01</td><td>203.0.113.24</td><td class="log-success">Success</td></tr><tr><td>09:45:20</td><td>analyst01</td><td>203.0.113.24</td><td>New session</td></tr></tbody></table></div><div class="outcome"><strong>WHAT YOU KNOW</strong>Repeated failures were followed by a successful sign-in from the same source. You do not yet know whether the user expected this activity or what happened inside the session.</div><h3 class="quiz-question">What is the most defensible next step?</h3>${answerOptions({options:['Close the alert, because the successful login proves the user was legitimate.','Preserve the evidence, verify expected activity, and review related events using the response process.','Declare the entire organization compromised and immediately erase every device.']},'triage-answer')}<div id="lab-feedback" aria-live="polite"></div><p class="dialog-note">This is a reasoning exercise. It does not contact the source, inspect a real account, or take containment actions.</p>`);
  }

  document.addEventListener('click', e => {
    const b=e.target.closest('[data-action]'); if(!b || b.disabled) return;
    const action=b.dataset.action, id=b.dataset.id, i=Number(b.dataset.index);
    if (b.tagName === 'A' && action === 'lesson') {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
      return;
    }
    switch(action) {
      case 'course': viewCourse(id); break;
      case 'lesson': viewLesson(id); break;
      case 'lesson-answer': selectLessonAnswer(i); break;
      case 'lesson-check': checkLesson(); break;
      case 'lesson-retry': renderLessonCheckin(); $('#lesson-question')?.scrollIntoView({block:'center'}); break;
      case 'quiz': case 'assessment': case 'review': case 'quick': startQuiz(action); break;
      case 'quiz-answer': selectQuizAnswer(i); break;
      case 'quiz-check': checkQuiz(); break;
      case 'quiz-skip': checkQuiz(true); break;
      case 'quiz-next': quizNext(); break;
      case 'progress': viewProgress(); break;
      case 'share-progress': viewShareProgress(id); break;
      case 'share-native': shareNative(); break;
      case 'share-copy': case 'share-copy-social': copyShareMessage(); break;
      case 'export': exportProgress(); break;
      case 'import': $('#progress-import').click(); break;
      case 'reset-confirm': resetConfirm(); break;
      case 'reset':
        state = defaultState();
        save();
        document.dispatchEvent(new Event('myct:practice-restore'));
        if (currentLesson) {
          renderLessonCheckin();
          restoreLessonPractice();
          history.replaceState(null, '', location.pathname + location.search);
          showLessonStage('learn', false);
        }
        viewProgress();
        toast(storageAvailable ? 'Progress reset in this browser.' : 'Progress reset for this session.');
        break;
      case 'flashcards': startFlashcards(); break;
      case 'flash-flip': flashFlipped=!flashFlipped; viewFlashcards(false); break;
      case 'flash-known': toggleKnown(); break;
      case 'flash-prev': flashIndex=Math.max(0,flashIndex-1); flashFlipped=false; viewFlashcards(false); break;
      case 'flash-next': flashIndex=(flashIndex+1)%flashOrder.length; flashFlipped=false; viewFlashcards(false); break;
      case 'flash-shuffle': flashOrder=shuffle(D.flashcards);flashIndex=0;flashFlipped=false;viewFlashcards();break;
      case 'glossary': viewGlossary(); break;
      case 'sources': viewSources(); break;
      case 'privacy': viewPrivacy(); break;
      case 'terms': viewTerms(); break;
      case 'phishing': startPhishing(); break;
      case 'flag': toggleFlag(id); break;
      case 'phish-decision': phishDecision(); break;
      case 'phish-answer': labAnswer('phishing',i); break;
      case 'triage': startTriage(); break;
      case 'triage-answer': labAnswer('triage',i); break;
    }
  });
  $$('[data-foundation-count]').forEach(n => n.textContent=D.paths.filter(p=>!p.career).length);
  $$('[data-career-count]').forEach(n => n.textContent=D.paths.filter(p=>p.career).length);
  $$('.filter').forEach(b=>b.addEventListener('click',()=>{activeFilter=b.dataset.filter;$$('.filter').forEach(f=>{f.classList.toggle('active',f===b);f.setAttribute('aria-pressed',String(f===b));});renderPaths();}));
  $('#path-search')?.addEventListener('input',renderPaths);
  const menuButton = $('.menu-toggle');
  const mainNav = $('#primary-nav');
  const navActions = menuButton.closest('.nav-actions');
  const navRow = navActions.parentElement;
  const smallMenu = window.matchMedia('(max-width: 950px)');
  function setMenuOpen(open) {
    mainNav.classList.toggle('open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }
  function placeNavigation() {
    const focused = document.activeElement;
    setMenuOpen(false);
    if (smallMenu.matches) navActions.after(mainNav);
    else navActions.before(mainNav);
    if (mainNav.contains(focused) || focused === menuButton) {
      (smallMenu.matches ? menuButton : mainNav.querySelector('a')).focus({preventScroll:true});
    }
  }
  placeNavigation();
  navRow.dataset.menuReady = '';
  smallMenu.addEventListener('change', placeNavigation);
  menuButton.addEventListener('click', () => setMenuOpen(!mainNav.classList.contains('open')));
  document.addEventListener('pointerdown', event => {
    if (!mainNav.contains(event.target) && !menuButton.contains(event.target)) setMenuOpen(false);
  });
  document.addEventListener('focusin', event => {
    if (!mainNav.contains(event.target) && event.target !== menuButton) setMenuOpen(false);
  });
  mainNav.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || !smallMenu.matches || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    setMenuOpen(false);
    if (link.origin !== location.origin || link.pathname !== location.pathname || !link.hash) return;
    const destination = document.getElementById(link.hash.slice(1));
    const heading = destination?.querySelector('h1,h2') || destination;
    if (heading) {
      heading.tabIndex = -1;
      requestAnimationFrame(() => heading.focus({preventScroll:true}));
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !mainNav.classList.contains('open') || dialog.open) return;
    setMenuOpen(false);
    menuButton.focus({preventScroll:true});
  });
  function refreshStoredProgress(value) {
    const wasComplete = state.completed.includes(currentLesson);
    state = value ? validState(JSON.parse(value)) : defaultState();
    document.dispatchEvent(new Event('myct:practice-restore'));
    renderPaths(); renderContinue(); updatePageLessonStatus();
    if (wasComplete !== state.completed.includes(currentLesson)) renderLessonCheckin();
    if (currentLesson) restoreLessonPractice();
    $('#nav-progress').textContent = state.completed.length;
    $('#nav-progress').hidden = !state.completed.length;
    window.MYCT_CAREERS.update(state);
    if (currentView === 'progress') viewProgress();
  }
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    try { refreshStoredProgress(localStorage.getItem(STORAGE_KEY)); } catch { /* Keep usable session progress. */ }
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted || !storageAvailable) return;
    try { refreshStoredProgress(localStorage.getItem(STORAGE_KEY)); } catch { /* Storage can become unavailable. */ }
  });
  $$('[data-curriculum-count]').forEach(node => { node.textContent = D[node.dataset.curriculumCount].length; });
  $('#copyright-year').textContent=String(new Date().getFullYear());
  // Optional native ChatGPT browser tools, using the same learning views.
  if (document.modelContext?.registerTool) {
    const lifecycle = new AbortController();
    const tools = [{
      name: 'get_learning_catalog',
      title: 'Read learning catalog',
      description: 'List MyCyberTutor learning paths and lesson IDs without changing progress.',
      inputSchema: {type:'object', properties:{}, additionalProperties:false},
      annotations: {readOnlyHint:true, untrustedContentHint:false},
      execute(input) {
        if (!input || typeof input !== 'object' || Object.keys(input).length) throw new Error('No parameters expected.');
        return {paths:D.paths.map(p=>({id:p.id,name:p.name,lessons:pathLessons(p.id).map(l=>({id:l.id,title:l.title}))}))};
      }
    }, {
      name: 'open_learning_activity',
      title: 'Open learning activity',
      description: 'Open a lesson, assessment, quiz, flashcards, glossary, progress dashboard, or simulated scenario. Does not answer questions or mark activities complete. Opening a lesson saves the last opened lesson locally.',
      inputSchema: {type:'object', properties:{activity:{type:'string',enum:['lesson','assessment','quiz','flashcards','glossary','progress','phishing','triage']},lessonId:{type:'string'}}, required:['activity'],additionalProperties:false},
      annotations: {readOnlyHint:false, untrustedContentHint:false},
      execute(input) {
        const actions={assessment:()=>startQuiz('assessment'),quiz:()=>startQuiz('quiz'),flashcards:startFlashcards,glossary:viewGlossary,progress:viewProgress,phishing:startPhishing,triage:startTriage};
        if (!input || typeof input !== 'object' || Object.keys(input).some(k=>!['activity','lessonId'].includes(k))) throw new Error('Invalid activity request.');
        if (input.activity==='lesson') {
          if (!lessonById.has(input.lessonId)) throw new Error('Unknown lesson ID.');
          viewLesson(input.lessonId);
        } else {
          if (!Object.hasOwn(actions,input.activity) || input.lessonId!==undefined) throw new Error('Unknown activity or unexpected lesson ID.');
          actions[input.activity]();
        }
        return {opened:input.activity,title:input.activity==='lesson'?lessonById.get(input.lessonId).title:$('#dialog-title').textContent,completedLessons:state.completed.length};
      }
    }];
    tools.forEach(tool=>{try { Promise.resolve(document.modelContext.registerTool(tool,{signal:lifecycle.signal})).catch(()=>{}); } catch (_) { /* The normal interface remains available. */ }});
    window.addEventListener('pagehide',()=>lifecycle.abort(),{once:true});
  }
  window.MYCT_CAREERS.mount({getState:()=>state, readLatest:readLatestProgress, save, setView, storageAvailable:()=>storageAvailable});
  window.MYCT_MISSIONS?.mount();
  mountLessonPage();
  updatePageLessonStatus();
  renderPaths(); renderContinue(); $('#nav-progress').textContent=state.completed.length; $('#nav-progress').hidden=!state.completed.length;
  // Direct entries from the standalone hero; use the existing learning views and local progress.
  const entryRoutes = {'#practice/quick': () => startQuiz('quick'), '#progress': viewProgress};
  const openEntryRoute = () => { if (Object.hasOwn(entryRoutes, location.hash)) entryRoutes[location.hash](); };
  window.addEventListener('hashchange', openEntryRoute);
  dialog.addEventListener('close', () => {
    if (Object.hasOwn(entryRoutes, location.hash)) history.replaceState(null, '', location.pathname + location.search);
  });
  openEntryRoute();
})();
