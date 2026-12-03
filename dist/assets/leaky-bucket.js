/* Leaky Bucket interface. Unfinished ticket checkpoints stay in this browser. */
(() => {
  'use strict';
  const B = window.BucketCore;
  const $ = id => document.getElementById(id);
  const editor = $('lb-editor'), gutter = $('lb-gutter'), logBox = $('lb-log');
  if (!B || !editor) return;

  const KEY = 'mycybertutor.leaky-bucket.v1', PROGRESS = 'mycybertutor.progress.v1';
  const CHECKPOINT = 'mycybertutor.leaky-bucket.checkpoint.v1.';
  function stored(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function read(raw) { try { return JSON.parse(raw); } catch { return null; } }
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const announce = t => { $('lb-announce').textContent = ''; setTimeout(() => { $('lb-announce').textContent = t; }, 30); };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let save = B.cleanSave(read(stored(KEY)));
  function progress(status) { try { const raw = JSON.parse(localStorage.getItem(PROGRESS) || 'null'); localStorage.setItem(PROGRESS, JSON.stringify(B.recordProgress(raw, status))); } catch (_) {} }
  const track = name => window.MYCT_ANALYTICS?.track(name, {challenge_id: 'leaky-bucket', entry_point: 'site'});

  const fromHash = () => { const id = location.hash.replace('#', ''); return B.missionById(id) ? id : null; };
  const last = stored(CHECKPOINT + 'last');
  const unfinished = B.MISSIONS.filter(m => !save.done[m.id]);
  const fallback = unfinished.find(m => read(stored(CHECKPOINT + m.id))?.run) || unfinished[0] || B.MISSIONS[0];
  let missionId = fromHash() || (unfinished.some(m => m.id === last) ? last : fallback.id);
  let lab, hintLevel = 0, coachNotes = [], started = false, errorLines = [], logRows = [], breachPending = false;
  let loadedCheckpoint = null, hasWork = false, draftSaved = false, changedElsewhere = false;
  const mission = () => B.missionById(missionId);
  const checkpointKey = () => CHECKPOINT + missionId;

  function notice(text) {
    const box = $('lb-checkpoint-note');
    box.hidden = !text;
    if (box.textContent !== text) box.textContent = text;
  }
  function rememberTicket() {
    if (save.done[missionId]) return;
    try { localStorage.setItem(CHECKPOINT + 'last', missionId); } catch {}
  }
  function updateCheckpoint(snapshot) {
    const key = checkpointKey();
    try {
      changedElsewhere = localStorage.getItem(key) !== loadedCheckpoint;
      if (changedElsewhere) {
        notice('This ticket changed in another tab. Reload to pick up the saved progress.');
        return false;
      }
      // Leave a marker so an older tab opened before the attempt can’t restore it.
      const next = snapshot ?? JSON.stringify({cleared: Date.now(), nonce: Math.random()});
      localStorage.setItem(key, next);
      loadedCheckpoint = next;
      notice('');
      return true;
    } catch {
      notice('This browser could not save your progress. Keep this tab open to continue.');
      return false;
    }
  }
  function saveCheckpoint() {
    if (!hasWork || lab.complete) return;
    draftSaved = updateCheckpoint(JSON.stringify({
      run: B.snapshotRun(lab), draft: editor.value, hintLevel, logRows, breachPending
    }));
  }
  function keepWork() {
    if (!hasWork) { hasWork = true; progress('started'); }
    saveCheckpoint();
    if (!changedElsewhere) rememberTicket();
  }

  /* ---------- editor ---------- */
  function renderGutter() {
    const n = editor.value.split('\n').length;
    gutter.innerHTML = Array.from({length: n}, (_, i) => errorLines.includes(i + 1) ? `<b>${i + 1}</b>` : String(i + 1)).join('\n');
    gutter.scrollTop = editor.scrollTop;
  }
  function renderState() {
    const st = $('lb-state');
    const dirty = B.unsaved(lab, editor.value);
    st.textContent = lab.locked ? 'Access denied' : dirty ? (draftSaved ? 'Draft saved' : 'Draft edits') : 'Policy applied';
    st.dataset.state = lab.locked ? 'lost' : dirty ? 'off' : 'on';
    $('lb-save').disabled = !!lab.locked;
    $('lb-revert').disabled = !dirty || !!lab.locked;
    editor.readOnly = !!lab.locked;
  }
  editor.addEventListener('input', () => { showErrors([]); keepWork(); renderState(); });
  editor.addEventListener('scroll', () => { gutter.scrollTop = editor.scrollTop; });
  let escaped = false;
  editor.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); doSave(); return; }
    if (e.key === 'Escape') { escaped = true; return; }
    if (e.key === 'Tab' && !escaped && !editor.readOnly) {
      e.preventDefault();
      const s = editor.selectionStart, end = editor.selectionEnd, v = editor.value;
      if (e.shiftKey) {
        const ls = v.lastIndexOf('\n', s - 1) + 1;
        if (v.slice(ls, ls + 2) === '  ') { editor.setRangeText('', ls, ls + 2, 'preserve'); }
      } else editor.setRangeText('  ', s, end, 'end');
      editor.dispatchEvent(new Event('input'));
      return;
    }
    escaped = false;
  });

  function showErrors(errors) {
    const box = $('lb-errors');
    errorLines = errors.map(e => e.line).filter(Boolean);
    renderGutter();
    if (!errors.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.innerHTML = `<strong>Not saved.</strong><ul>${errors.slice(0, 6).map(e => `<li>${esc(e.msg)}</li>`).join('')}</ul>${errors.length > 6 ? `<p>…and ${errors.length - 6} more.</p>` : ''}`;
    box.hidden = false;
  }

  function doSave() {
    if (lab.locked) return;
    if (!started) { started = true; progress('started'); track('challenge_start'); }
    const r = B.save(lab, editor.value);
    if (!r.ok) { showErrors(r.errors); announce('Policy not saved. ' + r.errors[0].msg); return; }
    showErrors([]);
    appendLog([`${stampNow()}  ops-admin    PUTPOLICY (bucket)                                       200   ← policy saved (version ${lab.saves + 1})`], 'lb-you');
    announce('Policy applied.');
    keepWork();
    if (r.events.some(e => e.type === 'lockout')) { renderAll(); openLockout(); return; }
    renderAll();
    // A scanner finds a newly public bucket within a minute.
    const current = lab;
    if (B.anonAny(lab)) setTimeout(() => { if (lab === current) loop(); }, reduced ? 100 : 900);
  }
  const stampNow = () => lab.log.length ? lab.log[lab.log.length - 1].slice(0, 8) : '09:12:00';

  /* ---------- log ---------- */
  function appendLog(lines, cls = '') {
    logRows = logRows.concat(lines.map(line => ({line, cls}))).slice(-160);
    const frag = document.createDocumentFragment();
    lines.forEach(l => {
      const d = document.createElement('div');
      d.className = 'lb-row' + (cls ? ' ' + cls : '') + (/ 403 /.test(l + ' ') ? ' deny' : / 20[04]\b/.test(l) && /anonymous/.test(l) ? ' leak' : '');
      d.textContent = l;
      frag.appendChild(d);
    });
    logBox.appendChild(frag);
    while (logBox.childNodes.length > 160) logBox.removeChild(logBox.firstChild);
    logBox.scrollTop = logBox.scrollHeight;
  }

  /* ---------- missions ---------- */
  function start(id, quiet) {
    missionId = id;
    save = B.cleanSave(read(stored(KEY)) || save);
    loadedCheckpoint = stored(checkpointKey());
    const previous = read(loadedCheckpoint);
    const savedRun = typeof previous?.draft === 'string' ? B.resumeRun(id, previous.run) : null;
    const resumed = savedRun && !(save.done[id] && B.isComplete(savedRun)) ? savedRun : null;
    lab = resumed || B.createLab(id);
    hasWork = draftSaved = !!resumed;
    changedElsewhere = false;
    hintLevel = resumed && Number.isInteger(previous.hintLevel) ? Math.max(0, Math.min(mission().hints.length, previous.hintLevel)) : 0;
    coachNotes = [];
    breachPending = !!resumed && previous.breachPending === true;
    editor.value = resumed ? previous.draft : lab.savedText;
    notice('');
    showErrors([]);
    logBox.textContent = '';
    logRows = [];
    if (resumed && Array.isArray(previous.logRows)) {
      for (const row of previous.logRows.slice(-160)) {
        if (typeof row?.line === 'string') appendLog([row.line], ['lb-note', 'lb-you'].includes(row.cls) ? row.cls : '');
      }
    } else appendLog([`# Ticket ${mission().number}: ${mission().title}. ${mission().intro}`], 'lb-note');
    rememberTicket();
    if (history.replaceState) history.replaceState(null, '', '#' + id);
    renderAll();
    if (lab.locked) openLockout();
    else if (breachPending) openBreach();
    else if (!quiet) editor.focus({preventScroll: true});
  }

  /* ---------- dialogs ---------- */
  function openLockout() {
    const L = lab.locked;
    if (!L) return;
    const stmt = lab.live.find(s => s.Sid === L.sid);
    $('lb-alarm-body').innerHTML = `
      <p class="eyebrow">ACCESS DENIED</p>
      <h2 id="lb-alarm-title">You just locked yourself out of the bucket.</h2>
      <p>Statement <strong>${esc(L.sid)}</strong> denies <code>storage:PutBucketPolicy</code> to a principal that includes you. Your <code>ops-admin</code> role allows every storage action, but in a cloud policy an explicit Deny beats every Allow, including your own.</p>
      ${stmt ? `<div class="fw-ghost"><div class="fw-ghost-title">The statement that did it</div>${esc(JSON.stringify({Sid: stmt.Sid, Effect: stmt.Effect, Principal: stmt.Principal === '*' ? '*' : Object.fromEntries(Object.entries(stmt.Principal).filter(([, v]) => v.length)), Action: stmt.Action, Resource: stmt.Resource}, null, 2))}</div>` : ''}
      <p>You can’t edit the policy, so you can’t remove the line that’s blocking you. Nobody with a normal role can.</p>
      <h3 class="fw-recover-title">Get back in</h3>
      <div class="fw-recover"><button type="button" class="fw-choice primary" data-recover="root"><strong>Call the account owner for break-glass access</strong><span>About 35 minutes. They sign in as the root user and delete the whole bucket policy. Your draft comes back so you can fix it, but the website breaks until you save again.</span></button></div>
      <p class="fw-small">Before you save a Deny, ask: does its Principal include me, and does its Resource include the bucket itself?</p>`;
    const dlg = $('lb-alarm');
    if (!dlg.open) dlg.showModal();
    announce('Access denied. You locked yourself out of the bucket policy.');
    dlg.querySelector('[data-recover]').addEventListener('click', () => {
      dlg.close();
      const r = B.recover(lab);
      editor.value = r.draft;
      appendLog([`# ${r.minutes} minutes later… the account owner signs in as root and deletes the bucket policy. Every request falls to the default deny until you save a new one.`], 'lb-note');
      coach('You’re back in, and the live policy is empty, so the CDN and every other role are refused. Your draft is in the editor. Narrow the Deny so it can’t reach you, then save.', 'back');
      keepWork();
      renderAll(); editor.focus();
    });
  }
  function openBreach() {
    $('lb-alarm-body').innerHTML = `
      <p class="eyebrow">DATA EXPOSED</p>
      <h2 id="lb-alarm-title">A scanner found your bucket.</h2>
      <p>Automated scanners try bucket names all day. Within a minute of your save, one listed <strong>pinecrest-web</strong> and downloaded <code>exports/customers/customers-2026-11.csv</code>: <strong>12,480 customer names, emails and home addresses</strong>.</p>
      <div class="fw-ghost">${lab.log.slice(-4).map(l => `<div>${esc(l)}</div>`).join('')}</div>
      <p>Your statement uses <code>"Principal": "*"</code>. In a cloud policy, <code>*</code> means anyone at all: no account, no password. And its Resource covers more than the images.</p>
      <p>The images do load now. That’s why this mistake is so common: it makes the error go away.</p>
      <div class="fw-dialog-actions"><button type="button" class="fw-btn primary" data-close>Fix the policy</button></div>`;
    const dlg = $('lb-alarm');
    if (!dlg.open) dlg.showModal();
    announce('Customer data exposed to the internet.');
    dlg.querySelector('[data-close]').addEventListener('click', () => { dlg.close(); editor.focus(); });
  }

  /* ---------- coach ---------- */
  function coach(html, id) {
    if (id && coachNotes.some(n => n.id === id)) return;
    coachNotes.unshift({id, html}); coachNotes = coachNotes.slice(0, 3);
    renderCoach();
  }
  function renderCoach() {
    const m = mission();
    const ins = B.insights(lab).filter(i => !coachNotes.some(n => n.id === i.id)).map(i => ({id: i.id, html: esc(i.text)}));
    const notes = ins.concat(coachNotes).slice(0, 4);
    const hints = m.hints.slice(0, hintLevel).map((h, i) => `<li class="fw-hintline"><span>Hint ${i + 1}</span>${h}</li>`).join('');
    const tip = {'broken-images': 'Who actually fetches the images: every visitor, or one service?', 'deny-wins': 'Add what billing needs, then watch the access checks. Did it work?', 'guardrail': 'Today’s policy is only half the ticket. The other half is next year’s careless edit.'}[missionId];
    $('lb-coach').innerHTML = (notes.length ? `<ul class="fw-notes-list">${notes.map(n => `<li>${n.html}</li>`).join('')}</ul>` : `<p>${esc(tip)}</p>`) + (hints ? `<ol class="fw-hints">${hints}</ol>` : '');
    const hb = $('lb-hint');
    hb.disabled = hintLevel >= m.hints.length;
    hb.textContent = hintLevel >= m.hints.length ? 'All hints shown' : hintLevel ? `Another hint (${hintLevel + 1}/${m.hints.length})` : `Show a hint (1/${m.hints.length})`;
  }

  /* ---------- desk ---------- */
  function renderMissions() {
    $('lb-missions').innerHTML = B.MISSIONS.map(m => `<button type="button" data-mission="${m.id}" ${m.id === missionId ? 'aria-current="step"' : ''}><span class="fw-mnum">${m.number}</span><span class="fw-mtext"><strong>${esc(m.title)}</strong><small>${esc(m.concept)}</small></span><span class="fw-mstate">${save.done[m.id] ? 'Closed ✓' : m.id === missionId ? 'Open' : ''}</span></button>`).join('');
  }
  function renderTicket() {
    const m = mission();
    $('lb-ticket').innerHTML = `<p class="fw-ticket-from">${esc(m.ticket.from)}</p><h2 id="lb-ticket-title">${esc(m.ticket.subject)}</h2><p>${esc(m.ticket.body)}</p><p class="fw-where"><span>You are</span>ops-admin · Pinecrest Outfitters cloud account</p>`;
  }
  function renderChecks() {
    $('lb-checklist').innerHTML = B.checks(lab).map(c => `<li class="${c.ok ? 'ok' : ''}"><span class="fw-tick" aria-hidden="true">${c.ok ? '✓' : ''}</span><span>${esc(c.label)}</span><span class="sr-only">${c.ok ? 'done' : 'not yet'}</span></li>`).join('');
  }
  function why(v) {
    if (v.by === 'deny') return `Explicit Deny ${v.sid}${v.overridden.length ? ` (beats ${v.overridden.join(', ')})` : ''}`;
    if (v.by === 'allow') return `Allowed by ${v.sid}`;
    if (v.by === 'identity') return 'Allowed by your role’s own identity policy';
    return 'Default deny: no statement allows it';
  }
  function renderRequests() {
    $('lb-requests').innerHTML = B.requestStatus(lab).map(({req: r, verdict: v, ok}) => `<li class="${ok ? 'ok' : 'bad'}${r.you ? ' you' : ''}">
        <div class="fw-flow-main"><span class="fw-flow-label">${r.you ? '<b class="fw-you">You</b>' : ''}${esc(r.label)}</span><span class="fw-chip ${v.allow ? 'allow' : 'block'}">${v.allow ? 'Allowed' : 'Denied'}</span></div>
        <div class="fw-flow-meta"><code>${esc(B.WHO[r.who].short)} · ${esc(r.action)} · ${esc(r.key || 'pinecrest-web')}</code><span class="fw-expect">${ok ? 'as the ticket wants' : `should be ${r.expect === 'allow' ? 'allowed' : 'denied'}`}</span></div>
        <div class="fw-flow-why">${esc(why(v))}</div></li>`).join('');
    $('lb-exposure').innerHTML = lab.exposed ? `<strong>Exposed this ticket:</strong> ${lab.exposed.toLocaleString('en-US')} customer records · public for ${lab.exposedMinutes} minute${lab.exposedMinutes === 1 ? '' : 's'}. <span>A real breach would now need notification letters.</span>` : B.anonAny(lab) ? '<strong>Warning:</strong> the bucket answers requests from strangers. <span>Scanners will find it.</span>' : '';
  }
  function renderAll() {
    renderState(); renderGutter(); renderMissions(); renderTicket(); renderChecks(); renderRequests(); renderCoach();
    $('lb-recap').hidden = !(Object.keys(save.done).length || lab.lockouts || lab.breaches);
    checkDone();
  }

  /* ---------- completion ---------- */
  function checkDone() {
    if (lab.complete || !B.isComplete(lab)) return;
    lab.complete = true;
    const m = mission();
    save = B.cleanSave(read(stored(KEY)) || save);
    const first = !save.done[m.id];
    save.done[m.id] = true;
    const cur = {exposedMinutes: lab.exposedMinutes, lockouts: lab.lockouts, saves: lab.saves};
    const prev = save.best[m.id];
    if (!prev || cur.exposedMinutes < prev.exposedMinutes || (cur.exposedMinutes === prev.exposedMinutes && cur.lockouts < prev.lockouts)) save.best[m.id] = cur;
    try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {}
    updateCheckpoint(null);
    draftSaved = false;
    renderState();
    const all = B.MISSIONS.every(x => save.done[x.id]);
    if (all) { progress('complete'); if (first) track('challenge_complete'); }
    renderMissions();
    $('lb-recap').hidden = false;
    const current = lab;
    setTimeout(() => { if (lab === current) openDone(cur, all); }, 300);
  }
  function openDone(cur, all) {
    const m = mission(), idx = B.MISSIONS.indexOf(m), next = B.MISSIONS.slice(idx + 1).concat(B.MISSIONS.slice(0, idx)).find(x => !save.done[x.id]);
    $('lb-done-body').innerHTML = `
      <p class="eyebrow">TICKET ${m.number} CLOSED</p>
      <h2 id="lb-done-title">${esc(m.title)}: fixed.</h2>
      <div class="fw-stats">
        <p><strong>${cur.exposedMinutes}</strong><span>minutes public</span></p>
        <p><strong>${cur.lockouts}</strong><span>lockout${cur.lockouts === 1 ? '' : 's'}</span></p>
        <p><strong>${cur.saves}</strong><span>save${cur.saves === 1 ? '' : 's'}</span></p>
      </div>
      <p class="fw-lesson">${esc(m.lesson)}</p>
      <div class="fw-ghost">${esc(lab.savedText)}</div>
      ${all ? '<p class="fw-small">All three tickets closed. Your progress is saved in this browser. The field notes below compare router access lists with cloud policies.</p>' : ''}
      <div class="fw-dialog-actions">
        <button type="button" class="fw-btn secondary" data-done="stay">Keep exploring this ticket</button>
        ${next ? `<button type="button" class="fw-btn primary" data-done="${next.id}">Next: ${esc(next.title)}</button>` : '<button type="button" class="fw-btn primary" data-done="notes">Read the field notes</button>'}
      </div>`;
    const dlg = $('lb-done');
    if ($('lb-alarm').open) $('lb-alarm').close();
    dlg.showModal();
    announce(`Ticket ${m.number} closed.`);
    dlg.querySelectorAll('[data-done]').forEach(b => b.addEventListener('click', () => {
      dlg.close();
      const v = b.dataset.done;
      if (v === 'notes') $('lb-recap').scrollIntoView({behavior: reduced ? 'auto' : 'smooth'});
      else if (v !== 'stay') start(v);
      else editor.focus();
    }));
  }

  /* ---------- controls ---------- */
  $('lb-save').addEventListener('click', doSave);
  $('lb-revert').addEventListener('click', () => { editor.value = lab.savedText; showErrors([]); keepWork(); renderState(); editor.focus(); });
  $('lb-add').addEventListener('click', () => {
    if (lab.locked) return;
    let obj;
    try { obj = JSON.parse(editor.value); } catch (_) { showErrors([{msg: 'Fix the JSON first, then add a statement.'}]); return; }
    const list = Array.isArray(obj.Statement) ? obj.Statement : obj.Statement ? [obj.Statement] : [];
    list.push({Sid: `NewStatement${list.length + 1}`, Effect: 'Allow', Principal: {Role: 'web-app'}, Action: 'storage:GetObject', Resource: 'pinecrest-web/FOLDER/*'});
    obj.Statement = list;
    editor.value = JSON.stringify(obj, null, 2);
    const i = editor.value.lastIndexOf('"Sid"');
    editor.focus(); editor.setSelectionRange(i, i);
    keepWork();
    renderState(); renderGutter();
    coach('A template statement was added at the end. Change the Principal, Action and Resource before you save: <code>FOLDER</code> is a placeholder.', 'template');
  });
  $('lb-missions').addEventListener('click', e => { const b = e.target.closest('[data-mission]'); if (b && b.dataset.mission !== missionId) start(b.dataset.mission); });
  $('lb-hint').addEventListener('click', () => { hintLevel = Math.min(mission().hints.length, hintLevel + 1); keepWork(); renderCoach(); announce(`Hint ${hintLevel} shown.`); });
  $('lb-ref-open').addEventListener('click', () => $('lb-ref').showModal());
  $('lb-restart').addEventListener('click', () => $('lb-restart-dialog').showModal());
  $('lb-restart-dialog').querySelector('form').addEventListener('submit', e => {
    if (e.submitter?.value !== 'restart') return;
    e.preventDefault();
    $('lb-restart-dialog').close('restart');
    if (updateCheckpoint(null) || !changedElsewhere) start(missionId);
  });
  $('lb-alarm').addEventListener('cancel', e => { if (lab.locked) e.preventDefault(); });
  $('lb-alarm').addEventListener('close', () => {
    if ($('lb-alarm').open || !breachPending) return;
    breachPending = false;
    saveCheckpoint();
  });
  window.addEventListener('storage', e => {
    if (e.key === KEY) {
      save = B.cleanSave(read(e.newValue));
      renderMissions();
    }
  });
  window.addEventListener('hashchange', () => {
    const id = fromHash();
    if (!id || id === missionId) return;
    if ($('lb-alarm').open) $('lb-alarm').close();
    if ($('lb-done').open) $('lb-done').close();
    start(id);
  });

  /* ---------- simulated traffic ---------- */
  function loop() {
    if (document.hidden || !lab || lab.locked) return;
    const r = B.tick(lab);
    appendLog(r.lines);
    renderRequests();
    if (r.events.some(e => e.type === 'breach')) {
      breachPending = true;
      renderCoach();
      openBreach();
    }
    saveCheckpoint();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });

  start(missionId, true);
  setInterval(loop, 2500);
})();
