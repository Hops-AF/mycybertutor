/* Firewall Lockout interface. Commands and configs stay in memory; only closed tickets are saved. */
(() => {
  'use strict';
  const C = window.FirewallCore;
  const $ = id => document.getElementById(id);
  const out = $('fw-output'), input = $('fw-input'), form = $('fw-form');
  if (!C || !out || !input) return;

  const KEY = 'mycybertutor.firewall-lockout.v1', PROGRESS = 'mycybertutor.progress.v1';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const announce = t => { $('fw-announce').textContent = ''; setTimeout(() => { $('fw-announce').textContent = t; }, 30); };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let save = {version: 1, done: {}, best: {}};
  try { save = C.cleanSave(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (_) {}
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (_) {} }
  function progress(status) { try { const raw = JSON.parse(localStorage.getItem(PROGRESS) || 'null'); localStorage.setItem(PROGRESS, JSON.stringify(C.recordProgress(raw, status))); } catch (_) {} }
  const track = name => window.MYCT_ANALYTICS?.track(name, {challenge_id: 'firewall-lockout', entry_point: 'site'});

  const fromHash = () => { const id = location.hash.replace('#', ''); return C.missionById(id) ? id : null; };
  let missionId = fromHash() || C.MISSIONS.find(m => !save.done[m.id])?.id || C.MISSIONS[0].id;
  let lab, histIdx = 0, hintLevel = 0, coachNotes = [], started = false, timer = null, busy = false;
  const mission = () => C.missionById(missionId);

  /* ---------- terminal output ---------- */
  function print(lines, cls) {
    const frag = document.createDocumentFragment();
    [].concat(lines).forEach(l => { const d = document.createElement('div'); d.className = 'fw-l' + (cls ? ' ' + cls : ''); d.textContent = l === '' ? ' ' : l; if (!cls && /^%|^\s*\^$/.test(l)) d.classList.add('fw-err'); if (!cls && /%SEC-6|%SYS-5|%LINK|%LINEPROTO/.test(l)) d.classList.add('fw-sys'); frag.appendChild(d); });
    out.appendChild(frag);
    while (out.childNodes.length > 900) out.removeChild(out.firstChild);
    const screen = $('fw-screen'); screen.scrollTop = screen.scrollHeight;
  }
  function echo(text) { const d = document.createElement('div'); d.className = 'fw-l fw-echo'; d.innerHTML = `<span class="fw-p">${esc(C.prompt(lab))}</span>${esc(text)}`; out.appendChild(d); }
  function setPrompt() {
    const p = C.prompt(lab);
    $('fw-prompt').textContent = p;
    const off = lab.session.kind === 'none';
    form.hidden = off;
    input.disabled = off || busy;
    const m = mission();
    $('fw-session-label').textContent = lab.session.kind === 'console' ? 'console · FW1 (9600 baud)' : `ssh admin@${m.sshTo}`;
    const st = $('fw-session-state');
    st.textContent = lab.locked ? 'Connection lost' : lab.session.kind === 'none' ? 'Disconnected' : lab.session.kind === 'console' ? 'Console cable' : 'Connected';
    st.dataset.state = lab.locked ? 'lost' : lab.session.kind === 'none' ? 'off' : 'on';
  }

  /* ---------- mission start ---------- */
  function start(id, quiet) {
    missionId = id;
    lab = C.createLab(id);
    hintLevel = 0; coachNotes = []; histIdx = 0; busy = false;
    out.textContent = '';
    const m = mission();
    print([`# Ticket ${m.number}: ${m.title}`, `# ${m.intro}`, ''], 'fw-note');
    print(C.banner(lab, 'ssh'));
    if (history.replaceState) history.replaceState(null, '', '#' + id);
    renderAll();
    $('fw-term-actions').hidden = true;
    if (!quiet) input.focus({preventScroll: true});
  }

  /* ---------- running commands ---------- */
  function submit(line) {
    if (busy || lab.session.kind === 'none') return;
    if (!started) { started = true; progress('started'); track('challenge_start'); }
    echo(line);
    const res = C.exec(lab, line);
    print(res.lines);
    histIdx = lab.history.length;
    handleEvents(res.events, line);
    renderAll();
  }
  function handleEvents(events, line) {
    events.forEach(e => {
      if (e.hint === 'mask') coach(`<strong>${esc(e.text)}</strong> looks like a subnet mask. Access lists use <em>wildcard</em> masks, the inverse: a /24 network is <code>0.0.0.255</code>.`, 'mask');
      if (e.hint === 'srcport') coach('You put the port right after the <em>source</em> address, so that line matches the source port. The service port usually goes after the destination.', 'srcport');
      if (e.type === 'reload-scheduled') coach(`Safety net set. If you lose the session, FW1 restarts in ${e.minutes} minutes with the saved configuration. Once your change works, <code>reload cancel</code> and <code>write memory</code>.`, 'safety');
      if (e.type === 'saved-before-reload') coach('You answered <code>yes</code>, so the current running-config was saved first. A scheduled reload restores whatever is saved, so save only what you trust.', 'savedreload');
    });
    if (/\beq\s+(ssh|https?|rdp|dns)\b/i.test(line)) coach(`IOS has no <code>${esc(/\beq\s+(\S+)/i.exec(line)[1].toLowerCase())}</code> keyword here. Use the port number: SSH is 22, HTTPS 443, HTTP 80 (or <code>www</code>), DNS 53 (<code>domain</code>), RDP 3389.`, 'portname');
    if (/^\s*(ip\s+)?access-group\b/i.test(line) && lab.session.mode === 'config') coach('Access groups are applied from inside an interface. Go there first with <code>interface g0/0</code> (or whichever interface), then use <code>ip access-group</code>.', 'group');
    if (/\b\d+\.\d+\.\d+\.\d+\s+(any|host)\b/i.test(line) && /deny|permit/i.test(line) && !/\bhost\s+\d+\.\d+\.\d+\.\d+\s+(any|host)/i.test(line)) coach('A network address needs its wildcard mask right after it, like <code>10.10.30.0 0.0.0.255</code>. For one machine, write <code>host 10.10.30.66</code>.', 'wild');
    if (events.some(e => e.type === 'logout')) {
      print(['', `Connection to ${mission().sshTo} closed.`], 'fw-note');
      actions([['Reconnect', () => { C.reconnect(lab); $('fw-term-actions').hidden = true; print(C.banner(lab, lab.session.kind)); renderAll(); input.focus(); }]]);
    }
    if (events.some(e => e.type === 'rebooted')) rebootSequence();
    if (events.some(e => e.type === 'lockout')) lockoutSequence();
  }
  function actions(list) {
    const box = $('fw-term-actions');
    box.innerHTML = '';
    list.forEach(([label, fn, tone]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'fw-btn ' + (tone || 'primary'); b.textContent = label; b.addEventListener('click', fn); box.appendChild(b); });
    box.hidden = false;
    box.querySelector('button')?.focus();
  }

  /* ---------- lockout ---------- */
  function lockoutSequence() {
    busy = true; setPrompt();
    const m = mission();
    const wait = reduced ? 300 : 1800;
    setTimeout(() => {
      print(['', `client_loop: send disconnect: Broken pipe`, `packet_write_wait: Connection to ${m.sshTo} port 22: Broken pipe`, ''], 'fw-dead');
      print(['$ ssh admin@' + m.sshTo, `ssh: connect to host ${m.sshTo} port 22: Operation timed out`], 'fw-dead');
      busy = false; renderAll();
      announce('Connection lost. You are locked out of the firewall.');
      actions([['What just happened?', openLockout]]);
      setTimeout(openLockout, reduced ? 100 : 900);
    }, wait);
  }
  function ghostList(aclName) {
    const acl = lab.running.acls[aclName];
    if (!acl) return '';
    const rows = C.showAcls(lab, aclName).slice(1).map(l => `<div>${esc(l)}</div>`).join('');
    return `<div class="fw-ghost"><div class="fw-ghost-title">${esc(C.showAcls(lab, aclName)[0])}</div>${rows}<div class="fw-ghost-line"><span>       deny ip any any</span><em>← the implicit deny. Never shown. Never counted.</em></div></div>`;
  }
  function openLockout() {
    const m = mission(), L = lab.locked;
    if (!L) return;
    const step = L.verdict.steps[L.verdict.steps.length - 1] || {};
    const iface = step.iface ? `${C.SHORT(step.iface)} ${step.dir}` : '';
    let why;
    if (L.cause === 'shutdown') why = `<p>You shut down <strong>${esc(C.SHORT(L.verdict.down))}</strong>, the interface your own SSH session was using. Nothing crosses a down interface, including you.</p>`;
    else if (L.cause === 'implicit') why = `<p>Your SSH packets reached access list <strong>${esc(step.acl)}</strong> on <strong>${esc(iface)}</strong>. They didn’t match any line you wrote, so they fell to the bottom, where an IOS-style access list hides one more line:</p>${ghostList(step.acl)}<p>That line drops <em>everything</em> you didn’t permit. You told FW1 what to block, but not what to allow.</p>`;
    else why = `<p>Line <strong>${esc(step.rule)}</strong> of access list <strong>${esc(step.acl)}</strong> on <strong>${esc(iface)}</strong> matches your own SSH session, and it says deny.</p>${ghostList(step.acl)}`;
    const broken = L.snapshot.filter(s => !/^Your SSH/.test(s));
    const reload = lab.reload;
    $('fw-lockout-body').innerHTML = `
      <p class="eyebrow">LOCKED OUT</p>
      <h2 id="fw-lockout-title">You just cut your own connection.</h2>
      ${why}
      ${broken.length ? `<div class="fw-down"><h3>Also down right now</h3><ul>${broken.map(b => `<li>${esc(b)}</li>`).join('')}</ul></div>` : ''}
      <h3 class="fw-recover-title">Get back in</h3>
      <div class="fw-recover">
        ${reload ? `<button type="button" class="fw-choice primary" data-recover="reload"><strong>Wait for your scheduled reload</strong><span>${reload.minutes} minutes. FW1 restarts with the saved config, so your unsaved change disappears.</span></button>` : ''}
        <button type="button" class="fw-choice ${reload ? '' : 'primary'}" data-recover="console"><strong>${esc(m.console.label)}</strong><span>About ${m.console.minutes} minutes. The change is still there; you fix it from the console.</span></button>
      </div>
      ${reload ? '<p class="fw-small">You set <code>reload in</code> before the change. That was the right instinct.</p>' : '<p class="fw-small">Next time, try <code>reload in 10</code> before a risky remote change. It is an undo button that works even when you can’t reach the device.</p>'}`;
    const dlg = $('fw-lockout');
    if (!dlg.open) dlg.showModal();
    dlg.querySelectorAll('[data-recover]').forEach(b => b.addEventListener('click', () => recover(b.dataset.recover)));
  }
  function recover(how) {
    $('fw-lockout').close();
    $('fw-term-actions').hidden = true;
    const m = mission();
    const r = C.recover(lab, how);
    if (r.how === 'reload') {
      print(['', `# ${r.minutes} minutes later… FW1 reboots and loads startup-config.`, ''], 'fw-note');
      print(['System Bootstrap, Version 15.9(3)M, RELEASE SOFTWARE', 'Initializing flash...', 'Loading startup-config from nvram:', '[OK]', ''], 'fw-boot');
      print(C.banner(lab, 'ssh'));
      coach('FW1 is back exactly as it was saved. Your access-list change is gone, so start again, and this time plan for the last line.', 'back-reload');
    } else {
      print(['', `# ${m.console.text}`, ''], 'fw-note');
      print(C.banner(lab, 'console'));
      coach('You are on the console now. Your broken change is still running, so the outage continues until you fix it. Start with <code>enable</code> and <code>show access-lists</code>.', 'back-console');
    }
    renderAll();
    input.focus();
  }
  function rebootSequence() {
    busy = true; setPrompt();
    const kind = lab.lastKind === 'console' ? 'console' : 'ssh';
    if (kind === 'ssh') print(['', `Connection to ${mission().sshTo} closed by remote host.`], 'fw-dead');
    setTimeout(() => {
      print(['', '# FW1 restarts (about 3 minutes)…', '', 'System Bootstrap, Version 15.9(3)M, RELEASE SOFTWARE', 'Loading startup-config from nvram:', '[OK]', ''], 'fw-boot');
      C.connect(lab, kind); print(C.banner(lab, kind)); busy = false; renderAll(); input.focus();
    }, reduced ? 200 : 1400);
  }

  /* ---------- coach ---------- */
  function coach(html, id) {
    if (id && coachNotes.some(n => n.id === id)) return;
    coachNotes.unshift({id, html});
    coachNotes = coachNotes.slice(0, 3);
    renderCoach();
  }
  function renderCoach() {
    const m = mission();
    const ins = C.insights(lab).filter(i => !coachNotes.some(n => n.id === i.id)).map(i => ({id: i.id, html: esc(i.text)}));
    const notes = ins.concat(coachNotes);
    const hints = m.hints.slice(0, hintLevel).map((h, i) => `<li class="fw-hintline"><span>Hint ${i + 1}</span>${h}</li>`).join('');
    $('fw-coach').innerHTML = (notes.length ? `<ul class="fw-notes-list">${notes.map(n => `<li>${n.html}</li>`).join('')}</ul>` : `<p>${esc(defaultTip())}</p>`) + (hints ? `<ol class="fw-hints">${hints}</ol>` : '');
    const hb = $('fw-hint');
    hb.disabled = hintLevel >= m.hints.length;
    hb.textContent = hintLevel >= m.hints.length ? 'All hints shown' : hintLevel ? `Another hint (${hintLevel + 1}/${m.hints.length})` : `Show a hint (1/${m.hints.length})`;
  }
  function defaultTip() {
    if (lab.session.kind === 'none') return 'No session, no fixes. Pick a way back in.';
    if (lab.session.mode === 'user') return 'You start in user mode (FW1>). Type enable to get to FW1#, then ? to see what you can do.';
    return {
      'after-hours': 'Before you type the first rule, read the ticket again. Which traffic has to keep flowing, including yours?',
      'rule-order': 'Counters are clues. A rule with zero matches is either unnecessary or unreachable.',
      'explicit-deny': 'You can’t show an auditor a counter that doesn’t exist.'
    }[missionId];
  }

  /* ---------- desk rendering ---------- */
  function renderMissions() {
    $('fw-missions').innerHTML = C.MISSIONS.map(m => `<button type="button" data-mission="${m.id}" ${m.id === missionId ? 'aria-current="step"' : ''}><span class="fw-mnum">${m.number}</span><span class="fw-mtext"><strong>${esc(m.title)}</strong><small>${esc(m.concept)}</small></span><span class="fw-mstate">${save.done[m.id] ? 'Closed ✓' : m.id === missionId ? 'Open' : ''}</span></button>`).join('');
  }
  function renderTicket() {
    const m = mission();
    $('fw-ticket').innerHTML = `<p class="fw-ticket-from">${esc(m.ticket.from)}</p><h2 id="fw-ticket-title">${esc(m.ticket.subject)}</h2><p>${esc(m.ticket.body)}</p><p class="fw-where"><span>You are</span>${esc(m.where)} · from ${esc(m.sshFrom)}</p>`;
  }
  function renderChecks() {
    $('fw-checklist').innerHTML = C.checks(lab).map(c => `<li class="${c.ok ? 'ok' : c.warn ? 'warn' : c.pending ? 'wait' : ''}"><span class="fw-tick" aria-hidden="true">${c.ok ? '✓' : c.warn ? '!' : c.pending ? '…' : ''}</span><span>${esc(c.label)}${c.pending ? ' (waiting for traffic)' : ''}</span><span class="sr-only">${c.ok ? 'done' : 'not yet'}</span></li>`).join('');
  }
  function describe(v) {
    if (v.down) return `Interface ${C.SHORT(v.down)} is shut down`;
    if (!v.steps.length) return 'No access list on this path';
    const s = v.steps[v.steps.length - 1];
    const where = `${s.acl} · ${C.SHORT(s.iface)} ${s.dir}`;
    if (s.rule === 'implicit') return `Fell through to the implicit deny (${where})`;
    if (s.rule === 'missing') return `${where}: list is empty or missing, so nothing is filtered`;
    return `Line ${s.rule} ${s.entry.action === 'permit' ? 'permitted' : 'denied'} it (${where})`;
  }
  function renderFlows() {
    $('fw-flows').innerHTML = C.flowStatus(lab).map(({flow: f, verdict: v, ok}) => {
      const allowed = v.permit;
      return `<li class="${ok ? 'ok' : 'bad'}${f.admin ? ' you' : ''}">
        <div class="fw-flow-main"><span class="fw-flow-label">${f.admin ? '<b class="fw-you">You</b>' : ''}${esc(f.label)}</span><span class="fw-chip ${allowed ? 'allow' : 'block'}">${allowed ? 'Allowed' : 'Blocked'}</span></div>
        <div class="fw-flow-meta"><code>${esc(f.src)} → ${esc(f.dst)} ${f.proto.toUpperCase()} ${f.dport}</code><span class="fw-expect">${ok ? 'as the ticket wants' : `should be ${f.expect === 'permit' ? 'allowed' : 'blocked'}`}</span></div>
        <div class="fw-flow-why">${esc(describe(v))}</div></li>`;
    }).join('');
    const imp = Object.entries(lab.implicit).filter(([, n]) => n > 0);
    $('fw-implicit').innerHTML = imp.length ? `<strong>Dropped by the implicit deny:</strong> ${imp.map(([a, n]) => `${esc(a)} · ${n.toLocaleString('en-US')} packets`).join(', ')}. <span>FW1 never shows this number. Only this simulation can.</span>` : '';
  }
  function renderTopology() {
    const cfg = lab.running, m = mission();
    const tag = n => { const f = cfg.ifaces[n]; const t = [f.in && `in: ${f.in}`, f.out && `out: ${f.out}`].filter(Boolean).join(' · '); return f.shutdown ? 'shutdown' : t || 'no filter'; };
    const you = m.sshFrom.startsWith('10.10.20') ? 'staff' : 'internet';
    const node = (x, y, w, label, sub, n, isYou) => `<g class="fw-node${isYou ? ' you' : ''}"><rect x="${x}" y="${y}" width="${w}" height="44" rx="6"/><text x="${x + 10}" y="${y + 19}" class="t1">${label}</text><text x="${x + 10}" y="${y + 35}" class="t2">${sub}</text>${isYou ? `<text x="${x + w - 10}" y="${y + 19}" class="t3" text-anchor="end">YOU</text>` : ''}</g>`;
    const link = (x1, y1, x2, y2, n, lx, ly, anchor) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cfg.ifaces[n].shutdown ? 'down' : ''}${cfg.ifaces[n].in || cfg.ifaces[n].out ? ' filtered' : ''}"/><text x="${lx}" y="${ly}" class="t4" text-anchor="${anchor}">${C.SHORT(n)}</text>`;
    const names = ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'GigabitEthernet0/2', 'GigabitEthernet0/3'];
    const role = {'GigabitEthernet0/0': 'Internet', 'GigabitEthernet0/1': 'Staff', 'GigabitEthernet0/2': 'Guest', 'GigabitEthernet0/3': 'Servers'};
    $('fw-topology').innerHTML = `<svg viewBox="0 0 520 196" role="img" aria-label="FW1 connects the internet on Gi0/0, staff on Gi0/1, guest Wi-Fi on Gi0/2 and servers on Gi0/3. ${esc(['GigabitEthernet0/0', 'GigabitEthernet0/1', 'GigabitEthernet0/2', 'GigabitEthernet0/3'].map(n => C.SHORT(n) + ': ' + tag(n)).join('; '))}.">
      ${link(140, 98, 212, 98, 'GigabitEthernet0/0', 176, 90, 'middle')}
      ${link(308, 86, 372, 30, 'GigabitEthernet0/1', 352, 50, 'end')}
      ${link(308, 98, 372, 98, 'GigabitEthernet0/2', 340, 90, 'middle')}
      ${link(308, 110, 372, 166, 'GigabitEthernet0/3', 352, 154, 'end')}
      ${node(4, 76, 136, 'Internet', you === 'internet' ? 'you: 198.51.100.7' : 'visitors, vendors', 'x', you === 'internet')}
      <g class="fw-node fw"><rect x="212" y="70" width="96" height="56" rx="8"/><text x="260" y="95" text-anchor="middle" class="t1">FW1</text><text x="260" y="112" text-anchor="middle" class="t2">firewall</text></g>
      ${node(372, 8, 144, 'Staff', '10.10.20.0/24', 'x', you === 'staff')}
      ${node(372, 76, 144, 'Guest Wi-Fi', '10.10.30.0/24', 'x', false)}
      ${node(372, 144, 144, 'Servers', '10.10.40.0/24', 'x', false)}
    </svg><ul class="fw-ports">${names.map(n => { const f = cfg.ifaces[n]; const on = f.in || f.out; return `<li class="${f.shutdown ? 'down' : on ? 'on' : ''}"><b>${C.SHORT(n)}</b> ${role[n]}<span>${esc(tag(n))}</span></li>`; }).join('')}</ul>`;
  }
  let lastTopo = '';
  function renderAll() {
    setPrompt();
    renderMissions();
    renderTicket();
    renderChecks();
    renderFlows();
    const topoKey = JSON.stringify(lab.running.ifaces) + mission().id;
    if (topoKey !== lastTopo) { lastTopo = topoKey; renderTopology(); }
    renderCoach();
    $('fw-recap').hidden = !(Object.keys(save.done).length || lab.lockouts);
    checkDone();
  }
  function renderLive() { renderChecks(); renderFlows(); checkDone(); }

  /* ---------- completion ---------- */
  function checkDone() {
    if (lab.complete || !C.isComplete(lab)) return;
    lab.complete = true;
    const m = mission(), first = !save.done[m.id];
    save.done[m.id] = true;
    const prev = save.best[m.id];
    const cur = {downtime: lab.downtime, lockouts: lab.lockouts, safetyNet: lab.safetyNet};
    if (!prev || cur.downtime < prev.downtime || (cur.downtime === prev.downtime && cur.lockouts < prev.lockouts)) save.best[m.id] = cur;
    persist();
    const all = C.MISSIONS.every(x => save.done[x.id]);
    if (all) { progress('complete'); if (first) track('challenge_complete'); }
    renderMissions();
    $('fw-recap').hidden = false;
    setTimeout(() => openDone(cur, all), 250);
  }
  function openDone(cur, all) {
    const m = mission(), idx = C.MISSIONS.indexOf(m), next = C.MISSIONS.slice(idx + 1).concat(C.MISSIONS.slice(0, idx)).find(x => !save.done[x.id]);
    const aclNames = lab.running.order.filter(n => Object.values(lab.running.ifaces).some(f => f.in === n || f.out === n));
    const listing = aclNames.map(n => `<div class="fw-ghost"><div class="fw-ghost-title">${esc(C.showAcls(lab, n)[0])}</div>${C.showAcls(lab, n).slice(1).map(l => `<div>${esc(l)}</div>`).join('')}<div class="fw-ghost-line quiet"><span>       deny ip any any</span><em>← still there, still invisible</em></div></div>`).join('');
    $('fw-done-body').innerHTML = `
      <p class="eyebrow">TICKET ${m.number} CLOSED</p>
      <h2 id="fw-done-title">${esc(m.title)}: fixed.</h2>
      <div class="fw-stats">
        <p><strong>${cur.downtime}</strong><span>minutes of outage</span></p>
        <p><strong>${cur.lockouts}</strong><span>lockout${cur.lockouts === 1 ? '' : 's'}</span></p>
        <p><strong>${cur.safetyNet ? 'Yes' : 'No'}</strong><span>safety net used</span></p>
      </div>
      <p class="fw-lesson">${esc(m.lesson)}</p>
      ${listing}
      ${all ? '<p class="fw-small">All three tickets closed. Your progress is saved in this browser. The field notes below the console compare implicit and explicit deny side by side.</p>' : ''}
      <div class="fw-dialog-actions">
        <button type="button" class="fw-btn secondary" data-done="stay">Keep exploring this ticket</button>
        ${next ? `<button type="button" class="fw-btn primary" data-done="${next.id}">Next: ${esc(next.title)}</button>` : '<button type="button" class="fw-btn primary" data-done="notes">Read the field notes</button>'}
      </div>`;
    const dlg = $('fw-done');
    dlg.showModal();
    announce(`Ticket ${m.number} closed.`);
    dlg.querySelectorAll('[data-done]').forEach(b => b.addEventListener('click', () => {
      dlg.close();
      const v = b.dataset.done;
      if (v === 'notes') $('fw-recap').scrollIntoView({behavior: reduced ? 'auto' : 'smooth'});
      else if (v !== 'stay') start(v);
      else input.focus();
    }));
  }

  /* ---------- input handling ---------- */
  form.addEventListener('submit', e => { e.preventDefault(); const v = input.value; input.value = ''; submit(v); });
  function doHelp() {
    if (lab.session.kind === 'none' || busy) return;
    const line = input.value;
    echo(line + '?');
    print(C.help(lab, line + '?'));
    input.focus();
  }
  function doTab() { const c = C.complete(lab, input.value); if (c) input.value = c; input.focus(); }
  function doHist(dir) {
    const h = lab.history;
    if (!h.length) return;
    histIdx = Math.max(0, Math.min(h.length, histIdx + dir));
    input.value = h[histIdx] || '';
    requestAnimationFrame(() => input.setSelectionRange(input.value.length, input.value.length));
  }
  function doCtrlC() {
    if (lab.session.kind === 'none') return;
    echo(input.value + '^C'); input.value = '';
    C.abortPending(lab);
    setPrompt();
  }
  function doCtrlZ() {
    if (lab.session.kind === 'none' || lab.pending) return;
    input.value = '';
    if (['config', 'acl', 'if'].includes(lab.session.mode)) { echo('^Z'); const res = C.exec(lab, 'end'); lab.history.pop(); print(res.lines); renderAll(); }
  }
  input.addEventListener('keydown', e => {
    if (e.key === '?' && !lab.pending) { e.preventDefault(); doHelp(); return; }
    if (e.key === 'Tab' && input.value.trim() && !e.shiftKey) { e.preventDefault(); doTab(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); doHist(-1); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); doHist(1); return; }
    if (e.ctrlKey && (e.key === 'c' || e.key === 'C')) { if (input.selectionStart === input.selectionEnd) { e.preventDefault(); doCtrlC(); } return; }
    if (e.ctrlKey && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); doCtrlZ(); }
  });
  input.addEventListener('input', () => {
    const i = input.value.indexOf('?');
    if (i < 0 || (lab && lab.pending)) return;
    const before = input.value.slice(0, i);
    input.value = before;
    doHelp();
  });
  $('fw-screen').addEventListener('click', () => { if (!getSelection().toString() && !input.disabled) input.focus({preventScroll: true}); });
  document.querySelector('.fw-keys').addEventListener('click', e => {
    const k = e.target.closest('[data-key]')?.dataset.key;
    if (!k) return;
    ({help: doHelp, tab: doTab, up: () => doHist(-1), down: () => doHist(1), ctrlc: doCtrlC, ctrlz: doCtrlZ})[k]();
    if (!input.disabled) input.focus({preventScroll: true});
  });
  $('fw-missions').addEventListener('click', e => {
    const b = e.target.closest('[data-mission]');
    if (b && b.dataset.mission !== missionId) start(b.dataset.mission);
  });
  $('fw-hint').addEventListener('click', () => { hintLevel = Math.min(mission().hints.length, hintLevel + 1); renderCoach(); announce(`Hint ${hintLevel} shown.`); });
  $('fw-ref-open').addEventListener('click', () => $('fw-ref').showModal());
  $('fw-restart').addEventListener('click', () => $('fw-restart-dialog').showModal());
  $('fw-restart-dialog').addEventListener('close', () => { if ($('fw-restart-dialog').returnValue === 'restart') start(missionId); });
  $('fw-lockout').addEventListener('cancel', () => { setTimeout(() => $('fw-term-actions').querySelector('button')?.focus(), 0); });
  window.addEventListener('hashchange', () => { const id = fromHash(); if (id && id !== missionId) start(id); });

  /* ---------- simulated traffic ---------- */
  function loop() {
    if (document.hidden || !lab) return;
    const r = C.tick(lab);
    if (r.logs.length) print(r.logs);
    renderLive();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });

  start(missionId, true);
  timer = setInterval(loop, 2000);
})();
