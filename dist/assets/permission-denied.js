/* Permission Denied interface. Ticket checkpoints and scores stay in this browser. */
(() => {
  'use strict';
  const P = window.PermissionCore;
  const $ = id => document.getElementById(id);
  if (!P) return;

  const view = new URL(location.href);
  const playing = view.searchParams.get('play') === '1';
  const briefingRequested = !playing && view.searchParams.get('brief') === '1';
  let practicing = !playing && view.searchParams.get('practice') === '1';
  if (!playing && !practicing && !briefingRequested) {
    if (!P.missionById(view.hash.slice(1))) view.hash = '';
    view.searchParams.set('practice', '1');
    $('ph-enter').href = view.href;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const preview = $('ph-preview'), progress = $('ph-preview-progress');
      const toggle = $('ph-preview-toggle'), replay = $('ph-preview-replay');
      toggle.hidden = false;
      replay.hidden = false;
      toggle.addEventListener('click', () => {
        const paused = preview.toggleAttribute('data-preview-paused');
        toggle.textContent = paused ? 'Resume' : 'Pause';
      });
      replay.addEventListener('click', () => {
        preview.classList.remove('ph-preview-playing');
        preview.removeAttribute('data-preview-paused');
        toggle.textContent = 'Pause';
        toggle.disabled = false;
        requestAnimationFrame(() => requestAnimationFrame(() => preview.classList.add('ph-preview-playing')));
      });
      progress.addEventListener('animationend', () => { toggle.disabled = true; });
      preview.classList.add('ph-preview-playing');
    }
    return;
  }

  $('ph-workspace-heading').prepend($('ph-title'));
  $('ph-intro').hidden = true;
  $('ph-lab').hidden = false;
  $('ph-intro-link').hidden = false;
  const skipLink = $('ph-skip');
  skipLink.href = '#ph-input';
  skipLink.textContent = 'Skip to the server command line';
  view.searchParams.delete('play');
  view.searchParams.delete('practice');
  view.searchParams.delete('brief');

  const out = $('ph-output'), input = $('ph-input'), form = $('ph-form');

  const KEY = 'mycybertutor.permission-denied.v1', PROGRESS = 'mycybertutor.progress.v1';
  const CHECKPOINT = 'mycybertutor.permission-denied.checkpoint.v1.';
  const lastTicketKey = CHECKPOINT + 'last';
  const screen = $('ph-screen'), saveNote = $('ph-save-note');
  const caseDesk = $('ph-desk'), deskToggle = $('ph-desk-open'), reference = $('ph-ref');
  const refToggle = $('ph-ref-open'), referenceContent = $('ph-ref-content');
  const workspace = $('ph-workspace'), missionBrief = $('ph-brief'), beginButton = $('ph-begin');
  const caseTitle = $('ph-case-title'), reviewButton = $('ph-review');
  const checklist = $('ph-checklist'), advance = $('ph-advance');
  const objectiveInstruction = $('ph-objective-instruction'), objectiveStatus = $('ph-objective-status');
  const feedback = $('ph-command-feedback'), feedbackLink = $('ph-feedback-link');
  const deskButtons = [...document.querySelectorAll('[data-ph-panel]')];
  const briefing = {
    uploads: {first: 'Find out which account saves the uploaded photos, and why it can’t write to the uploads folder.', section: 'permissions'},
    secrets: {first: 'Check who can read the shop’s .env file, the old copy in /var/backups and the backup job’s SSH key.', section: 'permissions'},
    shared: {first: 'Compare Maria’s groups with Tom’s and add the one she needs, without taking any away.', section: 'groups'}
  };
  const practiceLabel = 'Find out which groups you belong to';
  const objectivePlan = {
    uploads: {
      'app-writes': 'Photo uploads fail. Find the account PHP runs as, check who owns the uploads folder, and let that account (and only that account) save files there.',
      'no-shell': 'Check Web shell locations in Activity. Inspect each listed directory with ls -la and remove the file jsmith planted there.',
      'no-other': 'Make sure only the app’s account can write to uploads. Check the last three letters of the mode: they apply to every other account.',
      'webroot': 'The app should only write to uploads. Put the rest of /var/www/html back in root’s hands.'
    },
    secrets: {
      'env-private': 'The shop’s .env holds its database password. Make sure accounts like jsmith can’t read it.',
      'env-app': 'The shop reads .env as www-data. Give it read access through the file’s group, not through “other”.',
      'env-copy': 'An old copy of .env sits in /var/backups. Lock it down or delete it.',
      'ssh-key': 'Read /var/log/backup.log. Make the private key readable only by ops so SSH accepts it.'
    },
    shared: {
      'maria-deploy': 'Maria needs the deploy group. Add it with usermod -aG so she keeps her other groups.',
      'maria-dev': 'Maria lost a group she already had. Add developers back.',
      'no-admin': 'Maria is in an admin group she doesn’t need. Remove it.',
      'shared-dir': 'New build folders get the creator’s own group. Set the setgid bit on /srv/releases so they inherit deploy.',
      'old-builds': 'The build folders that already exist still belong to tom’s group. Give them to deploy and make them group-writable.'
    }
  };
  const terminalLimit = 150, textLimit = 3000, checkpointLimit = 960000;
  const lineStyles = ['fw-note', 'fw-err', 'fw-sys ph-alert', 'fw-echo', ''];
  const readLocal = key => { try { return localStorage.getItem(key); } catch (_) { return null; } };
  function readScores(fallback = P.cleanSave(null)) {
    try {
      const raw = localStorage.getItem(KEY);
      return raw === null ? fallback : P.cleanSave(JSON.parse(raw));
    } catch (_) { return fallback; }
  }
  const noteSave = text => { if (saveNote.textContent !== text) saveNote.textContent = text; };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const announce = t => { $('ph-announce').textContent = ''; setTimeout(() => { $('ph-announce').textContent = t; }, 30); };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let save = readScores();
  function progress(status) { try { const raw = JSON.parse(localStorage.getItem(PROGRESS) || 'null'); localStorage.setItem(PROGRESS, JSON.stringify(P.recordProgress(raw, status))); } catch (_) {} }
  const track = name => window.MYCT_ANALYTICS?.track(name, {challenge_id: 'permission-denied', entry_point: 'site'});

  const fromHash = () => { const id = location.hash.replace('#', ''); return P.missionById(id) ? id : null; };
  const last = readLocal(lastTicketKey);
  const resumeLast = P.missionById(last) && (!save.done[last] || loadCheckpoint(last).restored);
  let missionId = fromHash() || (practicing ? 'uploads' : null) || (resumeLast ? last : null) || P.MISSIONS.find(m => !save.done[m.id])?.id || P.MISSIONS[0].id;
  let lab, histIdx = 0, hintLevel = 0, coachNotes = [], started = false, activity = [], seenCauses = new Set();
  let terminal = [], previousCheckpoint = null, working = false, storageConflict = false;
  let coachContent = '', deskPanel = 'objectives', activityUnread = false;
  let warmupDone = false, objectiveId = null, displayedChecks = '';
  let pendingMission = null, missionReport = null;
  const mission = () => P.missionById(missionId);

  function loadCheckpoint(id) {
    const raw = readLocal(CHECKPOINT + id);
    try {
      if (!raw || raw.length > checkpointLimit) return {raw};
      const data = JSON.parse(raw);
      const restored = data?.version === 1 && P.restore(id, data.server);
      return restored ? {raw, data, restored} : {raw};
    } catch (_) { return {raw}; }
  }
  function writeCheckpoint(value) {
    const key = CHECKPOINT + missionId;
    try {
      if (localStorage.getItem(key) !== previousCheckpoint) {
        storageConflict = true;
        noteSave('This ticket changed in another tab. Reload to resume it.');
        return false;
      }
      localStorage.setItem(key, value);
      previousCheckpoint = value;
      return true;
    } catch (_) {
      noteSave('This browser couldn’t save this ticket. Keep this tab open to continue.');
      return false;
    }
  }
  function rememberTicket() {
    try { localStorage.setItem(lastTicketKey, missionId); } catch (_) {}
  }
  function saveCheckpoint() {
    if (!working || lab.complete || storageConflict) return;
    const value = JSON.stringify({
      version: 1, server: P.snapshot(lab), terminal, draft: input.value, hintLevel,
      activity: activity.slice(0, 5), seenCauses: [...seenCauses], activityUnread,
      warmupDone, objectiveId,
    });
    if (value.length > checkpointLimit) {
      noteSave('This ticket is too large to save. Keep this tab open to continue.');
    } else if (writeCheckpoint(value)) {
      noteSave('Ticket saved in this browser.');
    }
  }
  function discardCheckpoint() {
    // A marker lets an older tab distinguish a reset from a ticket it never saved.
    return writeCheckpoint(JSON.stringify({discarded: Date.now()}));
  }

  /* ---------- terminal ---------- */
  function appendLine(output, text, kind = '', prompt = '') {
    const line = document.createElement('div');
    line.className = kind ? 'fw-l ' + kind : 'fw-l';
    if (prompt) {
      const label = document.createElement('span');
      label.className = 'fw-p';
      label.textContent = prompt;
      line.append(label);
    }
    line.append(text || ' ');
    output.append(line);
  }
  function addLine(text, kind, prompt = '') {
    appendLine(out, text, kind, prompt);
    terminal.push({text: text.slice(0, textLimit), kind, prompt: prompt.slice(0, textLimit)});
    if (terminal.length > terminalLimit) terminal.shift();
    while (out.childNodes.length > 1500) out.removeChild(out.firstChild);
  }
  function print(lines, cls = '') {
    for (const line of [].concat(lines)) {
      const error = /Permission denied|not permitted|command not found|No such file|cannot |Failed to|skipped in this lab|invalid (?:mode|user|group)|does not exist|not in the sudoers/i.test(line);
      addLine(line, cls || (error ? 'fw-err' : ''));
    }
    screen.scrollTop = screen.scrollHeight;
  }
  function echo(text) { addLine(text, 'fw-echo', practicing ? '$ ' : P.prompt(lab)); }
  function clearOutput() {
    terminal = [];
    out.textContent = '';
  }
  function setPrompt() {
    $('ph-prompt').textContent = practicing ? '$ ' : P.prompt(lab);
    $('ph-session-label').textContent = practicing ? `${lab.host} · Warm-up` : `analyst@${lab.host}`;
    $('ph-clock').textContent = P.clock(lab.minute);
  }
  function focusTerminal() {
    input.focus();
    screen.scrollTop = screen.scrollHeight;
  }

  /* ---------- missions ---------- */
  function start(id, quiet, fromPractice = false) {
    const practiceLab = fromPractice ? lab : null;
    const practiceLines = fromPractice ? terminal.slice() : [];
    missionId = id;
    missionReport = null;
    reviewButton.hidden = true;
    save = readScores(save);
    const {raw, data, restored} = loadCheckpoint(id);
    previousCheckpoint = raw;
    lab = restored || (practiceLab?.mission.id === id ? practiceLab : P.createLab(id));
    if (practiceLab && practiceLab !== lab) {
      lab.history = lab.history.concat(practiceLab.history).slice(-100);
    }
    working = Boolean(restored);
    warmupDone = fromPractice || (restored && data.warmupDone === true);
    const checks = missionChecks();
    objectiveId = (restored && checks.find(check => check.id === data.objectiveId)
      || nextObjective(checks)).id;
    storageConflict = false;
    activityUnread = data?.activityUnread === true;
    hintLevel = Number.isInteger(data?.hintLevel) ? Math.max(0, Math.min(mission().hints.length, data.hintLevel)) : 0;
    histIdx = lab.history.length;
    coachNotes = [];
    activity = Array.isArray(data?.activity) ? data.activity.slice(0, 5).filter(item =>
      Number.isSafeInteger(item?.at) && typeof item.text === 'string') : [];
    seenCauses = new Set(Array.isArray(data?.seenCauses) ? data.seenCauses.filter(cause =>
      typeof cause === 'string' && Object.hasOwn(CAUSE_TEXT, cause)) : []);
    input.value = typeof data?.draft === 'string' ? data.draft.slice(0, textLimit) : '';
    if (!fromPractice || restored) {
      clearOutput();
      if (Array.isArray(data?.terminal)) {
        for (const line of data.terminal.slice(-terminalLimit)) {
          if (typeof line?.text === 'string' && typeof line.prompt === 'string' && lineStyles.includes(line.kind)) {
            addLine(line.text.slice(0, textLimit), line.kind, line.prompt.slice(0, textLimit));
          }
        }
      }
      for (const line of practiceLines) addLine(line.text, line.kind, line.prompt);
    }
    if (fromPractice || !restored) print([restored ? `Resumed your ticket on ${lab.host}.` : `Connected to ${lab.host}.`], 'fw-note');
    if (!quiet || restored) rememberTicket();
    noteSave(restored ? 'Resumed your saved ticket.' : 'Ticket progress saves in this browser.');
    if (history.replaceState) history.replaceState(null, '', '#' + id);
    view.hash = id;
    $('ph-intro-link').href = view.href;
    closeMissionDialogs();
    renderTicket();
    selectDesk('objectives');
    showCommandFeedback(null);
    renderAll();
    screen.scrollTop = screen.scrollHeight;
    if (!quiet) input.focus({preventScroll: true});
  }

  function setPracticeControls() {
    for (const id of ['ph-clock', 'ph-desk-open', 'ph-terminal-tools', 'ph-save-note']) {
      $(id).hidden = practicing;
    }
  }

  function startPractice() {
    lab = P.createLab('uploads');
    view.hash = missionId;
    $('ph-intro-link').href = view.href;
    setPracticeControls();
    setPrompt();
    renderChecks();
    input.focus({preventScroll: true});
  }

  function setMissionRoute(phase, id) {
    view.hash = id;
    $('ph-intro-link').href = view.href;
    skipLink.href = phase === 'brief' ? '#ph-brief-title' : '#ph-input';
    skipLink.textContent = phase === 'brief' ? 'Skip to the mission brief' : 'Skip to the server command line';
    const route = new URL(view.href);
    route.searchParams.set(phase, '1');
    history.replaceState(null, '', route.href);
  }

  function closeMissionDialogs() {
    for (const dialog of [caseDesk, $('ph-alarm'), $('ph-done'), $('ph-restart-dialog')]) {
      if (dialog.open) dialog.close();
    }
  }

  function openMissionBrief(id, fromPractice = false) {
    const next = P.missionById(id);
    pendingMission = {id, fromPractice};
    practicing = false;
    closeReference(false);
    closeMissionDialogs();
    $('ph-recap').hidden = true;
    workspace.hidden = true;
    caseTitle.hidden = true;
    $('ph-brief-title').textContent = next.title;
    $('ph-brief-from').textContent = `${next.ticket.from} · ${next.ticket.subject}`;
    $('ph-brief-body').textContent = next.ticket.body;
    $('ph-brief-objective').textContent = briefing[id].first;
    beginButton.textContent = loadCheckpoint(id).restored ? 'Resume mission' : 'Begin mission';
    setMissionRoute('brief', id);
    missionBrief.hidden = false;
    $('ph-brief-title').focus();
  }

  function beginMission() {
    if (!pendingMission) return;
    const {id, fromPractice} = pendingMission;
    pendingMission = null;
    missionBrief.hidden = true;
    workspace.hidden = false;
    caseTitle.hidden = false;
    setMissionRoute('play', id);
    setPracticeControls();
    start(id, false, fromPractice);
    markWorking();
    saveCheckpoint();
    focusTerminal();
  }

  function submitPractice(line) {
    const command = line.trim();
    echo(line);
    if (!['groups', 'id', 'whoami'].includes(command)) {
      print(['To see your groups in this warm-up, try groups.'], 'fw-err');
      return;
    }
    const result = P.exec(lab, command);
    print(result.lines);
    histIdx = lab.history.length;
    if (command === 'whoami') {
      print(['That’s your account. Now try groups to see what it belongs to.'], 'fw-note');
      return;
    }
    if (warmupDone) return;
    print(['When a file belongs to one of your groups, the middle three letters of its mode (like r-x in rwxr-x---) are what you get.'], 'fw-note');
    warmupDone = true;
    renderChecks();
    advance.focus();
  }

  function submit(line) {
    if (!line.trim()) return;
    if (practicing) {
      submitPractice(line);
      return;
    }
    markWorking();
    if (!started) { started = true; track('challenge_start'); }
    echo(line);
    const r = P.exec(lab, line);
    if (r.events.some(e => e.type === 'clear')) clearOutput();
    print(r.lines);
    histIdx = lab.history.length;
    const help = commandHelp(r.errorLines);
    showCommandFeedback(help);
    coachFromLine(line, r);
    renderAll();
    saveCheckpoint();
  }

  function commandHelp(lines) {
    if (lines.some(line => /skipped in this lab/i.test(line))) {
      return {text: 'That change is too broad for this ticket. Aim at the one file or folder the problem is about.', section: 'changes'};
    }
    if (lines.some(line => /permission denied|not permitted/i.test(line))) {
      return {text: 'The account running this doesn’t have that access. Check the owner, group and mode with ls -l, or put sudo in front to act as root.', section: 'permissions'};
    }
    if (lines.some(line => /invalid (?:mode|user|group)|does not exist/i.test(line))) {
      return {text: 'Check the mode, user or group name you typed. id and getent group list the real names.', section: 'groups'};
    }
    if (lines.some(line => /no such file|not a directory|cannot find (?:file|path)/i.test(line))) {
      return {text: 'The terminal couldn’t find that path. Check where you are and how the path is spelled.', section: 'files'};
    }
    if (lines.some(line => /syntax error|unexpected EOF|unclosed|unterminated|invalid option|unrecognized option|unknown command verb|^usage:/i.test(line))) {
      return {text: 'Check the options, arguments or quotes in what you typed.', section: 'syntax'};
    }
    if (lines.some(line => /command not found/i.test(line))) {
      return {text: 'That command isn’t recognized. Check its spelling or look for a tool that fits the task.', section: briefing[missionId].section};
    }
    return null;
  }
  function showCommandFeedback(help) {
    feedback.hidden = !help;
    $('ph-feedback-text').textContent = help?.text ?? '';
    if (!help) return;
    feedbackLink.dataset.section = help.section;
    feedbackLink.textContent = $(`ph-ref-${help.section}`).textContent;
  }
  function openReference(section) {
    reference.hidden = false;
    refToggle.setAttribute('aria-expanded', 'true');
    const target = $(section ? `ph-ref-${section}` : 'ph-ref-title');
    referenceContent.scrollTop = section
      ? referenceContent.scrollTop + target.getBoundingClientRect().top - referenceContent.getBoundingClientRect().top - 8
      : 0;
    target.focus({preventScroll: true});
    const rect = reference.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > window.innerHeight) target.scrollIntoView({block: 'nearest'});
  }
  function closeReference(returnFocus = true) {
    reference.hidden = true;
    refToggle.setAttribute('aria-expanded', 'false');
    if (returnFocus) focusTerminal();
  }

  function markWorking() {
    if (working) return;
    working = true;
    rememberTicket();
    progress('started');
  }
  function coachFromLine(line, r) {
    const t = line.trim();
    if (!r.errorLines.length && /^sudo\s+(chown|chmod|chgrp)\b/.test(t) && missionId === 'uploads' && P.canCreateIn(lab, 'www-data', '/var/www/html/uploads')) {
      coach('Prove it as the app: <code>sudo -u www-data touch /var/www/html/uploads/test.jpg</code>. Then try the same as jsmith.', 'test-as-app');
    }
    if (!r.errorLines.length && /^sudo\s+chmod\s+600\s+\S*\.env\b/.test(t)) coach('Only the owner can read a 600 file. Who owns <code>.env</code>, and which account does the shop run as?', 'env-600');
    if (/^(sudo\s+)?usermod\s+-G\b/.test(t) && !/-a/.test(t)) coach('Check <code>id maria</code> now. What happened to the groups she had before?', 'usermod-G');
  }

  /* ---------- when something breaks or is abused ---------- */
  const CAUSE_TEXT = {
    'world-writable': {title: 'jsmith used it.', body: 'The folder is writable by “other”, which means every account on the server. The stolen jsmith account dropped a file there within minutes. The app’s problem is fixed, but so is the attacker’s.', next: 'Give write access to the one account that needs it: <code>sudo chown www-data DIR</code>, then <code>sudo chmod 755 DIR</code>. Find what jsmith left with <code>find / -user jsmith</code>.'},
    readable: {title: 'jsmith read the secrets.', body: 'These files are readable by “other”, so any account on the server can open them, including the stolen one. Every password in them should now be treated as leaked.', next: 'Look at the last three letters of <code>ls -l</code> for each file. Use the file’s group to share it with exactly one account.'},
    'app-write': {title: 'Uploads broke again.', body: 'The app’s account (www-data) lost write access to the uploads folder, so customer photos are failing again.', next: 'Check <code>ls -ld /var/www/html/uploads</code>. www-data needs <code>w</code> and <code>x</code> on that folder, as its owner or through its group.'},
    'app-read': {title: 'The shop is down.', body: 'The shop reads <code>.env</code> as www-data on every page. www-data is now “other” for that file and “other” has no read permission, so every page returns an error.', next: 'Let the shop read it through the group: <code>sudo chown root:www-data /var/www/shop/.env</code> and <code>sudo chmod 640 /var/www/shop/.env</code>.'},
    'key-read': {title: 'The backup failed.', body: 'The backup job can’t use its SSH key any more. ops must be able to read the key, and nobody else may.', next: 'The key should belong to ops with mode 600: <code>sudo chown ops:ops /home/ops/.ssh/id_ed25519</code> and <code>sudo chmod 600 /home/ops/.ssh/id_ed25519</code>.'},
    'lost-group': {title: 'Maria lost her source code access.', body: '<code>usermod -G</code> sets the <em>whole</em> list of extra groups. Maria is in deploy now, but she was taken out of developers, so she can’t read <code>/srv/src</code>.', next: 'Add developers back: <code>sudo usermod -aG developers maria</code>. Next time, always use <code>-aG</code>.'},
    'no-deploy': {title: 'A developer can’t publish.', body: 'Someone who used to publish to <code>/srv/releases</code> can’t create folders there any more.', next: 'Check <code>id</code> for tom and maria and <code>ls -ld /srv/releases</code>. The deploy group needs <code>w</code> and <code>x</code> on the folder.'},
    'group-mismatch': {title: 'Release day failed again.', body: 'The first person created the build folder, so it got their own private group (like <code>tom</code>). The second person is in deploy, but that doesn’t help: for this folder they count as “other”.', next: 'Make new folders inherit the deploy group: <code>sudo chmod g+s /srv/releases</code>. Fix the folders that already exist with <code>chgrp -R</code> and <code>chmod -R g+w</code>.'}
  };
  function onEvents(events, fromWatch) {
    events.filter(e => e.type === 'abuse' || e.type === 'outage').forEach(e => {
      const what = e.what.join(', ');
      const text = e.type === 'abuse' ? `jsmith got: ${what}.` : `Broken: ${what}.`;
      print([`[${P.clock(lab.minute)}] ⚠ ${text}`], 'fw-sys ph-alert');
      activity.unshift({at: lab.minute, text: text + (e.via ? ` Because ${e.via}.` : ''), bad: true});
      activityUnread = !caseDesk.open || deskPanel !== 'activity';
      renderActivityNotice();
      announce(text);
      if (!seenCauses.has(e.cause) && CAUSE_TEXT[e.cause]) {
        seenCauses.add(e.cause);
        openAlarm(e, fromWatch);
      } else {
        coach(`${esc(text)}${e.via ? ` Because ${esc(e.via)}.` : ''}`, 'again-' + e.cause + lab.minute);
      }
    });
  }
  function openAlarm(e, fromWatch) {
    const t = CAUSE_TEXT[e.cause];
    $('ph-alarm-body').innerHTML = `
      <p class="eyebrow">${fromWatch ? 'WHILE YOU WATCHED' : e.type === 'abuse' ? 'ABUSED' : 'OUTAGE'} · ${esc(P.clock(lab.minute))}</p>
      <h2 id="ph-alarm-title">${t.title}</h2>
      <div class="fw-down"><h3>${e.type === 'abuse' ? 'What jsmith got' : 'What broke'}</h3><ul>${e.what.map(r => `<li>${esc(r)}</li>`).join('')}</ul>${e.via ? `<p class="fw-small">Because ${esc(e.via)}.</p>` : ''}</div>
      <p>${t.body}</p>
      <h3>What to do</h3>
      <p>${t.next}</p>
      <div class="fw-dialog-actions"><button type="button" class="fw-btn primary" data-close>Back to the terminal</button></div>`;
    const dlg = $('ph-alarm');
    if (!dlg.open) dlg.showModal();
    coach(t.next, 'next-' + e.cause);
    dlg.querySelector('[data-close]').addEventListener('click', () => {
      dlg.close();
      if (caseDesk.open) caseDesk.close();
      focusTerminal();
    });
  }

  /* ---------- coach ---------- */
  function coach(html, id) {
    if (id && coachNotes.some(n => n.id === id)) return;
    coachNotes.unshift({id, html}); coachNotes = coachNotes.slice(0, 3);
    renderCoach();
  }
  function renderCoach() {
    const m = mission();
    const ins = P.insights(lab).filter(i => !coachNotes.some(n => n.id === i.id)).map(i => ({id: i.id, html: esc(i.text)}));
    const notes = ins.concat(coachNotes).slice(0, 4);
    const hints = m.hints.slice(0, hintLevel).map((h, i) => `<li class="fw-hintline"><span>Hint ${i + 1}</span>${h}</li>`).join('');
    const tip = {uploads: 'Before changing anything: which account needs access, and what does it have now?', secrets: 'Everything readable by “other” is readable by jsmith. And by the app, if the app isn’t the owner or in the group.', shared: 'For each folder, ask: which class does this person fall into, owner, group or other?'}[missionId];
    const content = (notes.length ? `<ul class="fw-notes-list">${notes.map(n => `<li>${n.html}</li>`).join('')}</ul>` : `<p>${esc(tip)}</p>`) + (hints ? `<ol class="fw-hints">${hints}</ol>` : '');
    if (content !== coachContent) {
      $('ph-coach').innerHTML = content;
      coachContent = content;
    }
    const hb = $('ph-hint');
    hb.disabled = hintLevel >= m.hints.length;
    hb.textContent = hintLevel >= m.hints.length ? 'All hints shown' : hintLevel ? `Another hint (${hintLevel + 1}/${m.hints.length})` : `Show a hint (1/${m.hints.length})`;
  }

  /* ---------- desk ---------- */
  function selectDesk(id) {
    deskPanel = id;
    if (id === 'activity') activityUnread = false;
    renderActivityNotice();
    for (const button of deskButtons) {
      const selected = button.dataset.phPanel === id;
      button.setAttribute('aria-pressed', String(selected));
      $(button.getAttribute('aria-controls')).hidden = !selected;
    }
  }
  function renderActivityNotice() {
    $('ph-activity-notice').hidden = !activityUnread;
    $('ph-activity-unread').hidden = !activityUnread;
    deskToggle.setAttribute('aria-label', activityUnread ? 'Case desk, new activity' : 'Case desk');
  }
  function renderTicket() {
    const m = mission();
    caseTitle.textContent = m.title;
    $('ph-ticket-body').textContent = m.ticket.body;
  }
  function missionChecks() {
    const order = Object.keys(objectivePlan[missionId]);
    const rank = check => {
      const index = order.indexOf(check.id);
      return index === -1 ? order.length : index;
    };
    return P.checks(lab).sort((a, b) => rank(a) - rank(b));
  }
  function nextObjective(checks, afterId) {
    const pending = check => !check.quiet && !check.ok;
    const after = checks.findIndex(check => check.id === afterId);
    return checks.slice(after + 1).find(pending) ?? checks.find(pending) ?? checks.find(check => check.quiet);
  }
  function renderChecks() {
    const checks = practicing ? [] : missionChecks();
    const practiceCheck = {label: practiceLabel, ok: warmupDone};
    let active = practicing ? practiceCheck : lab.complete ? null : checks.find(check => check.id === objectiveId);
    if (active?.quiet) {
      active = nextObjective(checks, objectiveId);
      objectiveId = active.id;
    }
    const rows = practicing || warmupDone ? [practiceCheck, ...checks] : checks;
    const html = rows.map(check => {
      const waiting = check.quiet && lab.quietSince !== null;
      return `<li class="${check.ok ? 'ok' : waiting ? 'wait' : ''}"${check === active ? ' aria-current="step"' : ''}><span class="fw-tick" aria-hidden="true">${check.ok ? '✓' : waiting ? '…' : ''}</span><span>${esc(check.label)}<span class="sr-only">${check.ok ? ' (complete)' : ' (incomplete)'}</span></span></li>`;
    }).join('');
    if (html !== displayedChecks) {
      checklist.innerHTML = html;
      displayedChecks = html;
    }
    const instruction = practicing
      ? 'Type <code>groups</code> at the prompt and press Enter.'
      : active?.quiet ? 'Watch for an hour to verify the changes hold.' : objectivePlan[missionId][active?.id] ?? '';
    const showInstruction = Boolean(instruction && !active?.ok);
    if (objectiveInstruction.innerHTML !== instruction) objectiveInstruction.innerHTML = instruction;
    objectiveInstruction.hidden = !showInstruction;
    if (showInstruction) input.setAttribute('aria-describedby', objectiveInstruction.id);
    else input.removeAttribute('aria-describedby');
    const label = practicing ? (missionId === 'uploads' ? 'Start the first ticket' : 'Continue to ticket')
      : active?.quiet ? 'Close ticket' : 'Continue';
    if (advance.textContent !== label) advance.textContent = label;
    advance.hidden = !active?.ok;
    const status = active?.ok ? `Objective complete. ${label} when ready.` : '';
    if (objectiveStatus.textContent !== status) objectiveStatus.textContent = status;
    $('ph-watch-controls').hidden = !active?.quiet || active.ok;
  }
  function advanceObjective() {
    if (practicing) {
      if (!warmupDone) return;
      openMissionBrief(missionId, true);
      return;
    }
    const checks = missionChecks();
    const active = checks.find(check => check.id === objectiveId);
    if (lab.complete || !active?.ok) return;
    if (active.quiet) {
      checkDone();
      renderChecks();
      return;
    }
    objectiveId = nextObjective(checks, objectiveId).id;
    renderChecks();
    saveCheckpoint();
    focusTerminal();
  }
  function renderVitals() {
    const rows = P.vitals(lab);
    $('ph-vitals').innerHTML = rows.map(r => `<li class="${r.bad ? 'bad' : 'ok'}"><span>${esc(r.k)}</span><strong>${esc(r.v)}</strong></li>`).join('');
    $('ph-activity').innerHTML = activity.slice(0, 5).map(a => `<li class="${a.bad ? 'bad' : ''}"><time>${P.clock(a.at)}</time>${esc(a.text)}</li>`).join('');
    const m = $('ph-vitals').closest('.fw-card');
    m.classList.toggle('ph-alarming', rows.slice(0, 3).some(r => r.bad));
  }
  function renderAll() {
    setPrompt(); renderChecks(); renderVitals(); renderCoach();
  }

  /* ---------- watch the next hour ---------- */
  function watch() {
    markWorking();
    if (!started) { started = true; track('challenge_start'); }
    print(['', `# Fast-forwarding from ${P.clock(lab.minute)}…`], 'fw-note');
    const r = P.watchHour(lab);
    if (r.events.length) {
      print([`# Stopped after ${r.minutes} minute${r.minutes === 1 ? '' : 's'} at ${P.clock(lab.minute)}.`], 'fw-note');
      onEvents(r.events, true);
    } else if (P.isComplete(lab)) {
      print([`# ${r.minutes} quiet minutes. Everything worked and nothing was abused.`], 'fw-note');
      activity.unshift({at: lab.minute, text: 'A quiet hour: everything worked'});
    } else {
      print([`# ${r.minutes} minutes passed, ${P.clock(lab.minute)} now. Nothing broke this hour, but the checklist isn’t done yet.`], 'fw-note');
      activity.unshift({at: lab.minute, text: 'An hour passed'});
    }
    renderAll();
    saveCheckpoint();
    if (!$('ph-alarm').open) input.focus({preventScroll: true});
  }

  /* ---------- completion ---------- */
  function checkDone() {
    if (lab.complete || !P.isComplete(lab)) return;
    lab.complete = true;
    save = readScores(save);
    const m = mission(), first = !save.done[m.id];
    save.done[m.id] = true;
    const cur = {minutes: lab.minute, abuses: lab.abuses, outages: lab.outages};
    const prev = save.best[m.id], bad = x => x.abuses + x.outages;
    if (!prev || bad(cur) < bad(prev) || (bad(cur) === bad(prev) && cur.minutes < prev.minutes)) save.best[m.id] = cur;
    try {
      localStorage.setItem(KEY, JSON.stringify(save));
      if (discardCheckpoint()) noteSave('Ticket closed. Your result is saved in this browser.');
    } catch (_) { noteSave('This browser couldn’t save your ticket result.'); }
    const all = P.MISSIONS.every(x => save.done[x.id]);
    if (all) { progress('complete'); if (first) track('challenge_complete'); }
    missionReport = cur;
    reviewButton.hidden = false;
    const closedLab = lab;
    setTimeout(() => { if (lab === closedLab) openDone(); }, 400);
  }
  function openDone() {
    const dlg = $('ph-done');
    if (!missionReport || pendingMission || dlg.open) return;
    const cur = missionReport;
    const all = P.MISSIONS.every(x => save.done[x.id]);
    const m = mission(), idx = P.MISSIONS.indexOf(m), next = P.MISSIONS.slice(idx + 1).concat(P.MISSIONS.slice(0, idx)).find(x => !save.done[x.id]);
    $('ph-done-body').innerHTML = `
      <p class="eyebrow">TICKET ${m.number} CLOSED</p>
      <h2 id="ph-done-title">${esc(m.title)}: fixed.</h2>
      <div class="fw-stats">
        <p><strong>${cur.abuses}</strong><span>time${cur.abuses === 1 ? '' : 's'} jsmith got in</span></p>
        <p><strong>${cur.outages}</strong><span>outage${cur.outages === 1 ? '' : 's'}</span></p>
        <p><strong>${cur.minutes}</strong><span>minutes on the server</span></p>
      </div>
      <p class="fw-lesson">${esc(m.lesson)}</p>
      ${all ? '<p class="fw-small">All three tickets closed. Your progress is saved in this browser. The field notes below sum up how to fix permissions without opening them to everyone.</p>' : ''}
      <div class="fw-dialog-actions">
        <button type="button" class="fw-btn secondary" data-done="stay">Keep exploring this server</button>
        ${next ? `<button type="button" class="fw-btn primary" data-done="${next.id}">Next mission</button>` : '<button type="button" class="fw-btn primary" data-done="notes">Read the field notes</button>'}
      </div>`;
    if ($('ph-alarm').open) $('ph-alarm').close();
    if (caseDesk.open) caseDesk.close();
    dlg.showModal();
    announce(`Ticket ${m.number} closed.`);
    dlg.querySelectorAll('[data-done]').forEach(b => b.addEventListener('click', () => {
      dlg.close();
      const v = b.dataset.done;
      if (v === 'notes') {
        $('ph-recap').hidden = false;
        $('ph-recap-title').focus({preventScroll: true});
        $('ph-recap').scrollIntoView({behavior: reduced ? 'auto' : 'smooth'});
      }
      else if (v !== 'stay') openMissionBrief(v);
      else input.focus();
    }));
  }

  /* ---------- input ---------- */
  form.addEventListener('submit', e => {
    e.preventDefault();
    const command = input.value;
    input.value = '';
    submit(command);
    if (document.activeElement !== advance) focusTerminal();
  });
  function saveDraft() {
    if (practicing) return;
    markWorking();
    saveCheckpoint();
  }
  input.addEventListener('input', saveDraft);
  function doTab() {
    if (practicing) return false;
    const completion = P.complete(lab, input.value);
    if (!completion || completion === input.value) return false;
    input.value = completion;
    saveDraft();
    return true;
  }
  function doHist(dir) {
    const h = lab.history;
    if (!h.length) return;
    histIdx = Math.max(0, Math.min(h.length, histIdx + dir));
    input.value = h[histIdx] || '';
    saveDraft();
    requestAnimationFrame(() => input.setSelectionRange(input.value.length, input.value.length));
  }
  function insert(text) { const s = input.selectionStart ?? input.value.length; input.setRangeText(text, s, input.selectionEnd ?? s, 'end'); input.focus(); }
  input.addEventListener('keydown', e => {
    if (e.key === 'Tab' && input.value.trim() && !e.shiftKey && doTab()) { e.preventDefault(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); doHist(-1); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); doHist(1); return; }
    if (e.ctrlKey && (e.key === 'c' || e.key === 'C') && input.selectionStart === input.selectionEnd) { e.preventDefault(); echo(input.value + '^C'); input.value = ''; saveDraft(); return; }
    if (e.ctrlKey && (e.key === 'l' || e.key === 'L')) { e.preventDefault(); clearOutput(); saveDraft(); }
  });
  $('ph-screen').addEventListener('click', () => { if (!getSelection().toString()) input.focus({preventScroll: true}); });
  document.querySelector('.fw-keys').addEventListener('click', e => {
    const k = e.target.closest('[data-key]')?.dataset.key;
    if (!k) return;
    ({tab: doTab, up: () => doHist(-1), down: () => doHist(1), sudo: () => insert('sudo '), pipe: () => insert(' | '), ctrlc: () => { echo(input.value + '^C'); input.value = ''; saveDraft(); }})[k]();
    if (!input.disabled) input.focus({preventScroll: true});
  });
  deskButtons.forEach(button => button.addEventListener('click', () => {
    const panel = button.dataset.phPanel;
    selectDesk(panel);
    if (panel === 'activity') saveCheckpoint();
  }));
  deskToggle.addEventListener('click', () => {
    selectDesk(activityUnread ? 'activity' : deskPanel);
    caseDesk.showModal();
    deskButtons.find(button => button.dataset.phPanel === deskPanel).focus();
    if (deskPanel === 'activity') saveCheckpoint();
  });
  $('ph-hint').addEventListener('click', () => { hintLevel = Math.min(mission().hints.length, hintLevel + 1); renderCoach(); markWorking(); saveCheckpoint(); announce(`Hint ${hintLevel} shown.`); });
  $('ph-watch').addEventListener('click', watch);
  advance.addEventListener('click', advanceObjective);
  beginButton.addEventListener('click', beginMission);
  reviewButton.addEventListener('click', openDone);
  skipLink.addEventListener('click', event => {
    event.preventDefault();
    if (pendingMission) $('ph-brief-title').focus();
    else focusTerminal();
  });
  refToggle.addEventListener('click', () => {
    if (reference.hidden) openReference();
    else closeReference();
  });
  $('ph-ref-close').addEventListener('click', () => closeReference());
  $('ph-ref-terminal').addEventListener('click', focusTerminal);
  reference.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    closeReference();
  });
  feedbackLink.addEventListener('click', () => openReference(feedbackLink.dataset.section));
  $('ph-restart').addEventListener('click', () => $('ph-restart-dialog').showModal());
  $('ph-restart-dialog').querySelector('form').addEventListener('submit', event => {
    if (event.submitter?.value !== 'restart') return;
    event.preventDefault();
    $('ph-restart-dialog').close('restart');
    if (discardCheckpoint() || !storageConflict) openMissionBrief(missionId);
  });
  window.addEventListener('storage', event => {
    if (event.key === KEY) {
      save = readScores(event.newValue === null ? P.cleanSave(null) : save);
    }
  });
  window.addEventListener('hashchange', () => {
    const id = fromHash();
    if (!practicing && id && id !== (pendingMission?.id || missionId)) openMissionBrief(id);
  });

  /* ---------- server clock: one minute every five seconds ---------- */
  function loop() {
    if (document.hidden || practicing || pendingMission || !lab || lab.complete || storageConflict) return;
    // Keep a verified result on screen until the player chooses to continue.
    if (!advance.hidden) return;
    if ($('ph-alarm').open || $('ph-done').open) return;
    const r = P.tick(lab);
    if (r.events.length) onEvents(r.events, false);
    setPrompt(); renderChecks(); renderVitals();
    saveCheckpoint();
  }

  if (practicing) startPractice();
  else if (playing && loadCheckpoint(missionId).restored) {
    setPracticeControls();
    start(missionId, true);
  } else openMissionBrief(missionId);
  setInterval(loop, 5000);
})();
