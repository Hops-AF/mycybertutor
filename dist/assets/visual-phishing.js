/* Fictional message investigation. Nothing is sent and no message links are opened. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MYCT_PHISHING_LAB = api; api.mount(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const MESSAGES = Object.freeze([
    Object.freeze({id:'urgent',label:'Account warning',hint:'An unexpected demand',subject:'Your account closes in 15 minutes',from:'security@harbor-reset.example',destination:'harbor-reset.example/confirm',body:'We could not verify your account. Confirm your password immediately or your saved orders will be deleted.',linkLabel:'Confirm password',suspicious:true,
      senderNote:'The display name says Harbor Books, but the address uses harbor-reset.example. That differs from your saved store domain, harbor.example. A mismatch is a reason to investigate, not proof by itself.',
      destinationNote:'The message points to harbor-reset.example, not your saved store domain. Previewing a destination does not visit it. A familiar-looking name or HTTPS would not establish trust.',
      requestNote:'An unexpected password request is paired with a short deadline and a threat. Pressure is a reason to slow down and verify through a separate route.',
      portalTitle:'Your account has no closure warning.',portalBody:'The saved Harbor portal shows your account is active. Its support notice says it did not send this password-confirmation request. In this fictional case, the message is an impersonation.'}),
    Object.freeze({id:'receipt',label:'Book receipt',hint:'A purchase you remember',subject:'Your receipt for order 42',from:'receipts@harbor.example',destination:'harbor.example/orders/42',body:'Thanks for your book order. Your receipt is ready. You can also find it in the account portal you normally use.',linkLabel:'View receipt',suspicious:false,
      senderNote:'The address uses harbor.example, the store domain you recognize. A matching visible sender is useful context, but can be spoofed or come from a compromised account.',
      destinationNote:'The displayed destination matches your saved store domain. That is supporting evidence, not a guarantee. You can review the order through your saved portal instead.',
      requestNote:'You remember this purchase. The message does not demand a password, payment change, or urgent action. Calm wording alone does not establish legitimacy.',
      portalTitle:'Order 42 appears in your account.',portalBody:'The order and receipt in the saved portal match the book you just bought. You verified the purchase independently; you did not need to use the email link.'})
  ]);
  const EVIDENCE = Object.freeze(['sender','destination','request']);
  function createPhishingDemo() {
    let selected = 'urgent';
    const fresh = () => ({inspected:new Set(),verified:false,reported:false});
    let records = {urgent:fresh(),receipt:fresh()};
    return {
      select(id) { if (!MESSAGES.some(m=>m.id===id)) return false; selected=id; return true; },
      inspect(kind) { if (!EVIDENCE.includes(kind)) return false; records[selected].inspected.add(kind); return true; },
      verify() { records[selected].verified=true; return true; },
      report() { const record=records[selected]; if(record.reported)return false; record.reported=true;return true; },
      checkpoint() {
        const copy = {};
        for (const {id} of MESSAGES) copy[id] = {...records[id], inspected:[...records[id].inspected]};
        return {selected, records:copy};
      },
      restore(saved) {
        this.reset();
        if (!saved) return;
        for (const {id} of MESSAGES) {
          this.select(id);
          const record = saved.records?.[id];
          if (Array.isArray(record?.inspected)) record.inspected.forEach(kind => this.inspect(kind));
          if (record?.verified === true) this.verify();
          if (record?.reported === true) this.report();
        }
        this.select(saved.selected === 'receipt' ? 'receipt' : 'urgent');
      },
      reset() { selected='urgent';records={urgent:fresh(),receipt:fresh()}; },
      snapshot() {
        const record=records[selected];
        return {selected,sample:{...MESSAGES.find(m=>m.id===selected)},inspected:[...record.inspected],verified:record.verified,reported:record.reported,
          investigated:MESSAGES.filter(m=>records[m.id].inspected.size===3&&records[m.id].verified).map(m=>m.id),
          canReport:!record.reported};
      }
    };
  }
  const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const mailIcon='<svg viewBox="0 0 44 44" aria-hidden="true"><rect x="2" y="8" width="40" height="28" rx="5"/><path d="m4 11 18 14 18-14M4 33l11-11m25 11L29 22"/></svg>';
  let sequence=0;
  function mount(doc=typeof document==='undefined'?null:document) {
    if(!doc)return;
    doc.querySelectorAll('[data-visual-lab="phishing"]').forEach(el=>{
      if(el.dataset.visualReady)return;
      el.dataset.visualReady='true';
      const uid='vl-phish-'+(++sequence),lab=createPhishingDemo();
      el.setAttribute('aria-labelledby',uid+'-title');
      el.innerHTML=`<div class="vl-heading"><p class="eyebrow">VISUAL LAB · MESSAGE INVESTIGATION</p><h3 id="${uid}-title">Look closer. Take a separate route.</h3><p>Inspect two messages from “Harbor Books.” Uncover the sender, preview the destination, then check your saved account portal.</p></div>
        <div class="vl-phish-messages" role="group" aria-label="Choose a practice message">${MESSAGES.map((m,i)=>`<button type="button" data-phish-action="select" data-message="${m.id}" aria-pressed="${i===0}"><span class="vl-phish-number" aria-hidden="true">0${i+1}</span><span><strong>${m.label}</strong><small>${m.hint}</small></span><span class="vl-phish-done" aria-hidden="true"></span></button>`).join('')}</div>
        <div class="vl-phish-window"><div class="vl-reader-chrome"><span class="vl-window-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>Practice inbox · fictional messages</span></div><div class="vl-phish-mail"></div>
        <div class="vl-phish-tools" role="group" aria-label="Inspect this message"><button type="button" data-phish-action="inspect" data-evidence="sender" aria-pressed="false">Show sender <span aria-hidden="true"></span></button><button type="button" data-phish-action="inspect" data-evidence="destination" aria-pressed="false">Preview destination <span aria-hidden="true"></span></button><button type="button" data-phish-action="inspect" data-evidence="request" aria-pressed="false">Examine request <span aria-hidden="true"></span></button></div></div>
        <div class="vl-phish-evidence"></div>
        <div class="vl-phish-shortcut"><div><span class="vl-card-meta">YOUR SAVED SHORTCUT · SIMULATED</span><strong>Harbor account portal</strong><code>harbor.example</code><p>This route was saved before either message arrived.</p></div><button type="button" class="vl-primary" data-phish-action="verify">Open saved Harbor portal <span aria-hidden="true">↗</span></button></div>
        <div class="vl-diagram vl-phish-diagram"></div><div class="vl-phish-portal" hidden></div><div class="vl-result is-pending"></div>
        <div class="vl-actions"><button type="button" data-phish-action="report">Report for review (practice)</button><button type="button" data-phish-action="reset" data-vl-action="reset">Reset practice</button></div><p class="vl-progress"></p><p class="vl-status sr-only" role="status" aria-live="polite" aria-atomic="true"></p>
        <details class="vl-technical"><summary>What should I do with a real message?</summary><p class="vl-note">Use an app, bookmark, or contact method you already trust, not a link or number supplied by the message. Follow your workplace’s reporting process; you can report suspected phishing before proving it. You do not need to investigate a suspicious link yourself. Reporting asks for review; it is not a verdict. Sender names, matching domains, polished writing, and a lack of urgency are never a safety guarantee. All messages and account checks here are fictional. No report is actually sent.</p></details>`;
      const update=(announce='',animate=false)=>{
        const s=lab.snapshot(),m=s.sample;
        el.querySelectorAll('[data-phish-action="select"]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.message===s.selected));b.querySelector('.vl-phish-done').textContent=s.investigated.includes(b.dataset.message)?'✓':'';});
        el.querySelectorAll('[data-phish-action="inspect"]').forEach(b=>{const seen=s.inspected.includes(b.dataset.evidence);b.setAttribute('aria-pressed',String(seen));b.querySelector('span').textContent=seen?'✓':'';});
        el.querySelector('.vl-phish-mail').innerHTML=`<div class="vl-phish-sender"><span class="vl-avatar" aria-hidden="true">HB</span><div><strong>Harbor Books</strong><span>${s.inspected.includes('sender')?esc(m.from):'Display name only · reveal the sender below'}</span></div></div><h4>${esc(m.subject)}</h4><p class="${s.inspected.includes('request')?'is-examined':''}">${esc(m.body)}</p><div class="vl-phish-inactive-link"><span>${esc(m.linkLabel)}</span><small>Message button · inactive in this practice</small></div>${s.inspected.includes('destination')?`<div class="vl-phish-preview"><small>Destination preview · not visited</small><code>${esc(m.destination)}</code></div>`:''}`;
        const evidence=[['sender','Actual sender',m.from,m.senderNote],['destination','Link destination',m.destination,m.destinationNote],['request','What it asks',m.suspicious?'Password + deadline':'Expected receipt',m.requestNote]];
        el.querySelector('.vl-phish-evidence').innerHTML=s.inspected.length?`<p class="vl-card-meta">EVIDENCE YOU UNCOVERED · ${s.inspected.length} / 3</p><div>${evidence.filter(([key])=>s.inspected.includes(key)).map(([key,title,value,note])=>`<article class="vl-phish-clue" data-clue="${key}"><span aria-hidden="true">${key==='sender'?'01':key==='destination'?'02':'03'}</span><div><strong>${title}</strong><code>${esc(value)}</code><p>${esc(note)}</p></div></article>`).join('')}</div>`:'<div class="vl-inspect-prompt"><span aria-hidden="true">↗</span><div><strong>A familiar name is the starting point.</strong><p>Use the three inspection tools to uncover what the message is asking you to trust.</p></div></div>';
        el.querySelector('.vl-phish-diagram').innerHTML=`<div class="vl-trace-label"><span>CHOOSE THE ROUTE</span><span>SIMULATED</span></div><div class="vl-phish-route-grid ${animate?'is-running':''}" role="img" aria-label="${s.verified?'Independent check completed through saved harbor.example portal. No message link opened.':'Message link not opened. Saved harbor.example portal is an independent route.'}"><div class="vl-phish-route-start">${mailIcon}<strong>The message</strong><span>A claim to check</span></div><div class="vl-phish-route-arrow is-muted" aria-hidden="true">→</div><div class="vl-phish-route-destination"><small>MESSAGE LINK · NOT OPENED</small><strong>${s.inspected.includes('destination')?esc(m.destination.split('/')[0]):'Not inspected yet'}</strong></div><div class="vl-phish-route-arrow ${s.verified?'is-active':''}" aria-hidden="true">→${animate?'<i></i>':''}</div><div class="vl-phish-route-destination ${s.verified?'is-verified':''}"><small>SAVED PORTAL · ${s.verified?'CHECKED':'READY TO CHECK'}</small><strong>harbor.example</strong></div></div>`;
        const portal=el.querySelector('.vl-phish-portal');portal.hidden=!s.verified;
        portal.innerHTML=s.verified?`<div class="vl-reader-chrome"><span>Saved Harbor account portal</span><span>harbor.example</span></div><div><span class="vl-card-meta">INDEPENDENT CHECK</span><h4>${esc(m.portalTitle)}</h4><p>${esc(m.portalBody)}</p></div>`:'';
        const result=el.querySelector('.vl-result');result.className='vl-result '+(s.verified?(m.suspicious?'is-caution':'is-pass'):'is-pending');
        result.innerHTML=s.verified?(m.suspicious?'<strong>The independent check contradicts the message.</strong><p>Keep the message link unopened. Report through your provider or workplace process, then remove the message as directed.</p>':'<strong>The order checks out through your saved portal.</strong><p>You found the receipt without relying on the email link. This confirms this practice purchase, not the safety of every future message.</p>'):s.reported?'<strong>Flagged for review in this practice.</strong><p>You can report suspicion before proving fraud. Follow your workplace or provider guidance; there is no need to investigate an unsafe link yourself. The separate portal check remains available here for learning.</p>':'<strong>Compare the claim with a separate source.</strong><p>Open the saved Harbor portal when you are ready. It is a fictional account view, not a link supplied by either message.</p>';
        const report=el.querySelector('[data-phish-action="report"]');report.disabled=!s.canReport;report.textContent=s.reported?'Flagged for review':'Report for review (practice)';
        const progress=el.querySelector('.vl-progress');progress.textContent=`${s.investigated.length} of 2 messages investigated · inspect all three clues and check the saved portal${s.investigated.length===2?' · Ready for the check-in below.':''}`;progress.style.setProperty('--vl-progress',s.investigated.length/2*100+'%');
        if(announce)el.querySelector('.vl-status').textContent=announce;
      };
      el.addEventListener('click',event=>{
        const b=event.target.closest('[data-phish-action]');if(!b||!el.contains(b)||b.disabled)return;
        const action=b.dataset.phishAction;
        if(action==='select'){lab.select(b.dataset.message);update(lab.snapshot().sample.label+' selected. Its own investigation is shown.');}
        else if(action==='inspect'){lab.inspect(b.dataset.evidence);const s=lab.snapshot();update(b.dataset.evidence==='sender'?s.sample.senderNote:b.dataset.evidence==='destination'?s.sample.destinationNote:s.sample.requestNote);}
        else if(action==='verify'){lab.verify();update(lab.snapshot().sample.portalTitle+' '+lab.snapshot().sample.portalBody,true);}
        else if(action==='report'){if(lab.report())update('Flagged for review in this practice. Reporting is not a verdict. No real message or report was sent.');}
        else if(action==='reset'){lab.reset();update('Practice reset. Neither message has been inspected or independently checked.');}
        progress?.write(lab.checkpoint());
      });
      const progress = doc.defaultView?.MYCT_LESSON_PRACTICE;
      progress?.mount(saved => { lab.restore(saved); update(); });
      update();
    });
  }
  return {MESSAGES,EVIDENCE,createPhishingDemo,mount};
});
