/* Visual practice with fictional data. Exercises keep their state only in memory. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MYCT_VISUAL_LABS = api; api.mount(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const copy = value => JSON.parse(JSON.stringify(value));
  const EMAILS = Object.freeze([
    Object.freeze({id:'expected',label:'Expected sender',from:'harbor.example',envelope:'harbor.example',dkim:'harbor.example',spfPass:true,dkimPass:true,subject:'Your receipt is ready',body:'You just bought a book. Your expected receipt arrives from Harbor Books.',insight:'The authenticated domain matches the visible From domain. That supports the domain identity, but it does not prove every link or request is safe.'}),
    Object.freeze({id:'forged',label:'Forged sender',from:'harbor.example',envelope:'other.example',dkim:'other.example',spfPass:true,dkimPass:true,subject:'Urgent: confirm your password',body:'This message claims to be from Harbor Books, but its authenticated domains belong to someone else.',insight:'SPF and DKIM pass for other.example. Neither aligns with harbor.example, so DMARC fails. Your provider applies its policy and other signals; failure does not guarantee rejection.'}),
    Object.freeze({id:'lookalike',label:'Lookalike domain',from:'harbor-billing.example',envelope:'harbor-billing.example',dkim:'harbor-billing.example',spfPass:true,dkimPass:true,subject:'Send a gift card to unlock your order',body:'The sender uses a different domain that resembles the store name and makes an unusual payment request.',insight:'All three checks pass for harbor-billing.example, which is not harbor.example. A dishonest sender can authenticate its own domain. Verify the request through the store you already know.'})
  ]);

  // Exact-domain matching is deliberate in these fictional examples. Real relaxed
  // DMARC alignment can also match qualifying parent/subdomain relationships.
  function emailResult(sample) {
    const from = typeof sample?.from === 'string' ? sample.from.toLowerCase() : '';
    const envelope = typeof sample?.envelope === 'string' ? sample.envelope.toLowerCase() : '';
    const dkim = typeof sample?.dkim === 'string' ? sample.dkim.toLowerCase() : '';
    const spfPass = sample?.spfPass === true;
    const dkimPass = sample?.dkimPass === true;
    const spfAligned = !!from && spfPass && envelope === from;
    const dkimAligned = !!from && dkimPass && dkim === from;
    return {spfPass,dkimPass,spfAligned,dkimAligned,dmarcPass:spfAligned || dkimAligned};
  }

  function createEmailDemo() {
    let selected = 0;
    const inspected = new Set();
    return {
      select(index) { if (Number.isInteger(index) && index >= 0 && index < EMAILS.length) selected = index; },
      inspect() { inspected.add(selected); },
      reset() { selected = 0; inspected.clear(); },
      snapshot() { return {selected,sample:{...EMAILS[selected]},inspected:inspected.has(selected),inspectedIds:[...inspected],count:inspected.size,result:emailResult(EMAILS[selected])}; }
    };
  }

  const ORIGINAL = 'Pay Harbor Books $40';
  const CHANGED = 'Pay Harbor Books $4000';
  async function createSignatureDemo(provider) {
    const subtle = provider?.subtle;
    if (!subtle) throw new Error('Digital signature practice requires browser cryptography.');
    const encoder = new TextEncoder();
    const algorithm = {name:'ECDSA',namedCurve:'P-256'};
    const [publisher,other] = await Promise.all([
      subtle.generateKey(algorithm,true,['sign','verify']),
      subtle.generateKey(algorithm,true,['sign','verify'])
    ]);
    const parameters = {name:'ECDSA',hash:'SHA-256'};
    const signature = await subtle.sign(parameters,publisher.privateKey,encoder.encode(ORIGINAL));
    const hex = bytes => [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');
    const digest = async bytes => hex(await subtle.digest('SHA-256',bytes));
    const [originalHash,changedHash,publisherFingerprint,otherFingerprint] = await Promise.all([
      digest(encoder.encode(ORIGINAL)),digest(encoder.encode(CHANGED)),
      subtle.exportKey('spki',publisher.publicKey).then(digest),
      subtle.exportKey('spki',other.publicKey).then(digest)
    ]);
    let changed = false, key = 'publisher', result = null, revision = 0;
    const explored = new Set();
    const snapshot = () => ({changed,key,result,text:changed?CHANGED:ORIGINAL,hash:changed?changedHash:originalHash,
      publisherFingerprint,fingerprint:key==='publisher'?publisherFingerprint:otherFingerprint,explored:explored.size});
    return {
      snapshot,
      changeFile(value) { if (typeof value !== 'boolean') return; changed = value; result = null; revision++; },
      selectKey(value) { if (!['publisher','other'].includes(value)) return; key = value; result = null; revision++; },
      reset() { changed = false; key = 'publisher'; result = null; revision++; explored.clear(); },
      async verify() {
        const current = revision, selectedKey = key, edited = changed;
        const valid = await subtle.verify(parameters,selectedKey==='publisher'?publisher.publicKey:other.publicKey,signature,encoder.encode(edited?CHANGED:ORIGINAL));
        if (current === revision) {
          result = valid;
          explored.add(edited?'changed':selectedKey==='other'?'other':'original');
        }
        return snapshot();
      }
    };
  }

  const SCOPES = Object.freeze(['calendar_read','contacts_read','calendar_write']);
  function createGrantDemo() {
    let scopes = [...SCOPES], active = true, open = true, copiedEvents = 0, lastRequest = null, message = 'Study Planner is connected with three permissions. It only needs to read calendar events.';
    const seen = new Set();
    const snapshot = () => ({scopes:[...scopes],active,open,copiedEvents,lastRequest,message,seen:[...seen]});
    return {
      snapshot,
      apply(values) {
        if (!active) { message = 'The connection was removed. Reset the practice to reconnect the fictional app.'; return; }
        if (!Array.isArray(values)) return;
        scopes = SCOPES.filter(scope=>values.includes(scope));
        lastRequest = null;
        if (scopes.length === 1 && scopes[0] === 'calendar_read') seen.add('narrow');
        message = scopes.length === 1 && scopes[0] === 'calendar_read'
          ? 'Read-only calendar access fits this app’s task. Contacts and calendar changes are no longer allowed in the model.'
          : scopes.length === 0 ? 'No data permissions remain in this model. The app cannot read the events it needs.'
          : 'Compare each permission with the task. This app only needs to read calendar events.';
      },
      close() { open = false; message = active ? 'The app window is closed. Its account connection is still active; try another request.' : 'The app window is closed and the connection remains removed. Any earlier copy still needs separate handling.'; },
      remove() { active = false; lastRequest = null; message = 'Connection removed in this model. Try a new request to check it. A copy already received is still held by the app.'; },
      request() {
        lastRequest = active && scopes.includes('calendar_read');
        if (lastRequest) {
          copiedEvents = 1;
          if (!open) seen.add('closed');
          message = open ? 'Request allowed: Study Planner received one fictional calendar event. Notice the copy on the app side.'
            : 'Request allowed even with the window closed. Closing an app did not revoke its account connection.';
        } else {
          if (!active) seen.add('revoked');
          message = active ? 'Request blocked: calendar-read permission is missing.'
            : 'New request blocked in this model: the connection was removed. Any earlier copy stays with the app; deletion is a separate request.';
        }
        return lastRequest;
      },
      reset() { scopes = [...SCOPES]; active = true; open = true; copiedEvents = 0; lastRequest = null; seen.clear(); message = 'Practice reset. Study Planner has three permissions again.'; }
    };
  }

  const deviceIcon = (kind,x,y,state) => {
    const shapes = {
      Sender:'<rect x="1" y="7" width="42" height="30" rx="5"/><path d="m3 10 19 14 19-14M3 34l12-12m26 12L29 22"/>',
      Checks:'<path d="M22 2 40 9v14c0 12-18 20-18 20S4 35 4 23V9z"/><path d="m13 22 7 7 12-14"/>',
      Receiver:'<rect x="1" y="4" width="42" height="29" rx="5"/><path d="M14 42h16M22 33v9M9 13h26m-26 8h19"/>',
      File:'<path d="M8 1h19l11 11v31H8zM27 1v12h11M15 22h16m-16 8h12"/>',
      Key:'<circle cx="14" cy="15" r="11"/><path d="m22 23 19 18m-5-5 6-6m-12 0 6-6"/>',
      Signature:'<path d="M22 2 40 9v14c0 12-18 20-18 20S4 35 4 23V9z"/><path d="m13 22 7 7 12-14"/>',
      Planner:'<rect x="3" y="6" width="38" height="35" rx="6"/><path d="M3 17h38M13 1v10M31 1v10M12 25h6m8 0h6m-20 8h6m8 0h6"/>'
    };
    const shieldMark = state==='is-pass' ? '<path d="m13 22 7 7 12-14"/>' : state==='is-fail' ? '<path d="m15 16 14 14m0-14L15 30"/>' : '<path d="M14 23h16"/>';
    if (kind==='Checks'||kind==='Signature') shapes[kind]='<path d="M22 2 40 9v14c0 12-18 20-18 20S4 35 4 23V9z"/>'+shieldMark;
    return `<g class="vl-device-stroke" transform="translate(${x} ${y})" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${shapes[kind]||shapes.Checks}</g>`;
  };
  const svgNode = (x,y,w,label,detail,state='') => `<g class="vl-node ${state}"><rect class="vl-node-box" x="${x}" y="${y-12}" width="${w}" height="145" rx="18"/><circle class="vl-status-dot" cx="${x+w-18}" cy="${y+6}" r="4"/>${deviceIcon(label,x+w/2-22,y+5,state)}<text class="vl-node-label" x="${x+w/2}" y="${y+82}" text-anchor="middle">${escape(label)}</text><text class="vl-node-detail" x="${x+w/2}" y="${y+112}" text-anchor="middle">${escape(detail)}</text></g>`;
  const wire = (path,state='') => `<path class="vl-connector ${state}" d="${path}" fill="none" stroke-width="4"/>${state==='is-active'?`<path class="vl-signal" d="${path}" fill="none" pathLength="100"/>`:''}`;
  const diagram = (label,body) => `<div class="vl-trace-label"><span>CONNECTION TRACE</span><span>SIMULATED</span></div><svg class="vl-flow" viewBox="0 0 640 260" role="img" aria-label="${escape(label)}">${body}</svg>`;
  const button = (action,label,extra='') => `<button type="button" data-vl-action="${action}" ${extra}>${label}</button>`;
  const resultTag = (value,yes='Pass',no='Fail') => `<span class="vl-tag ${value?'is-pass':'is-fail'}">${value?yes:no}</span>`;
  let sequence = 0;

  function mountEmail(el,uid) {
    const lab = createEmailDemo();
    const previews = ['Receipt from your bookstore','Same name. Different route.','A similar-looking domain'];
    el.innerHTML = `<div class="vl-heading"><p class="eyebrow">VISUAL LAB · EMAIL IDENTITY</p><h3 id="${uid}-title">Look behind the sender.</h3><p>Three messages. One familiar name. Inspect the evidence behind each one.</p></div>
      <div class="vl-workspace"><div class="vl-inbox-rail"><div class="vl-inbox-label"><span>Practice inbox</span><span>03</span></div><div class="vl-controls" role="group" aria-label="Choose a message">${EMAILS.map((mail,i)=>button('message',`<span class="vl-message-number" aria-hidden="true">0${i+1}</span><span class="vl-message-copy"><strong>${escape(mail.label)}</strong><small>${previews[i]}</small></span><span class="vl-inspected-dot" aria-hidden="true"></span>`,`class="vl-mail-choice" data-index="${i}" aria-label="${escape(mail.label)}" aria-pressed="${i===0}"`)).join('')}</div><p class="vl-inbox-tip">All addresses and messages in this inbox are fictional.</p></div>
      <div class="vl-reader"><div class="vl-reader-chrome"><span class="vl-window-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>Message inspector</span></div><div class="vl-mail"></div><div class="vl-actions">${button('inspect','Inspect headers <span aria-hidden="true">↗</span>')}${button('reset','Reset practice')}</div></div></div>
      <div class="vl-diagram"></div><div class="vl-evidence"></div><p class="vl-progress"></p><p class="vl-status sr-only" role="status" aria-live="polite"></p>
      <details class="vl-technical"><summary>What do these checks mean?</summary><p class="vl-note">SPF = Sender Policy Framework. DKIM = DomainKeys Identified Mail. DMARC = Domain-based Message Authentication, Reporting, and Conformance. This model compares exact domains; real relaxed alignment can also allow qualifying subdomains. Your mail provider considers policy and other signals when deciding what to deliver.</p></details>`;
    el.setAttribute('aria-labelledby',uid+'-title');
    const update = announce => {
      const s = lab.snapshot(), r = s.result, mail = s.sample;
      el.dataset.mailState = s.inspected ? mail.id : 'pending';
      el.querySelectorAll('[data-vl-action="message"]').forEach((b,i)=>{
        b.setAttribute('aria-pressed',String(i===s.selected));
        b.classList.toggle('is-inspected',s.inspectedIds.includes(i));
        b.querySelector('.vl-inspected-dot').textContent = s.inspectedIds.includes(i)?'✓':'';
      });
      el.querySelector('.vl-diagram').innerHTML = diagram(s.inspected?`Message from ${mail.from}. DMARC ${r.dmarcPass?'passes':'fails'}. Continue evaluating the request.`:'Message arrives. Inspect its authentication before drawing a conclusion.',
        wire('M190 130 H230',s.inspected?'is-active':'')+wire('M410 130 H450',s.inspected?(r.dmarcPass?'is-active':'is-blocked'):'')+
        svgNode(10,70,180,'Sender','Claims a name')+svgNode(230,70,180,'Checks',s.inspected?(r.dmarcPass?'DMARC pass':'DMARC fail'):'Not inspected',s.inspected?(r.dmarcPass?'is-pass':'is-fail'):'')+svgNode(450,70,180,'Receiver','Uses policy'));
      el.querySelector('.vl-mail').innerHTML = `<div class="vl-mail-top"><span class="vl-card-meta">MESSAGE 0${s.selected+1} / 03</span><h4>${escape(mail.subject)}</h4></div><div class="vl-sender-line"><span class="vl-avatar" aria-hidden="true">HB</span><div><strong>Harbor Books</strong><small>Display names can be copied</small></div></div><div class="vl-address"><small>Visible From address</small><code>billing@<strong>${escape(mail.from)}</strong></code></div><p class="vl-mail-body">${escape(mail.body)}</p>`;
      const checks = [
        ['SPF','Sending route',mail.envelope,r.spfPass,'This server is authorized for the envelope-sender domain.'],
        ['DKIM','Domain signature',mail.dkim,r.dkimPass,'The signature verifies for this signing domain.'],
        ['DMARC','Domain alignment',mail.from,r.dmarcPass,r.dmarcPass?'At least one passing check aligns with the visible From.':'Neither passing check aligns with the visible From.']
      ];
      el.querySelector('.vl-evidence').innerHTML = s.inspected ? `<div class="vl-evidence-heading"><span class="eyebrow">AUTHENTICATION RESULTS</span><span>Checks are evidence, not a safety rating.</span></div><ol class="vl-auth-checks">${checks.map(([name,title,domain,pass,explanation])=>`<li class="vl-auth-check ${pass?'is-pass':'is-fail'}"><span class="vl-check-symbol" aria-hidden="true">${pass?'✓':'×'}</span><div class="vl-check-body"><strong>${name} <span>${title}</span></strong><code>${escape(domain)}</code><small>${explanation}</small></div>${resultTag(pass)}</li>`).join('')}</ol><div class="vl-alignment"><div class="vl-domain-pair"><span><small>Visible From domain</small><strong>${escape(mail.from)}</strong></span><span class="vl-domain-match ${r.dmarcPass?'is-pass':'is-fail'}">${r.dmarcPass?'MATCHES':'MISMATCH'}</span><span><small>Authenticated signing domain</small><strong>${escape(mail.dkim)}</strong></span></div><p class="vl-note">SPF aligned: ${r.spfAligned?'yes':'no'} · DKIM aligned: ${r.dkimAligned?'yes':'no'}. One passing, aligned method is enough.</p></div><div class="vl-result ${mail.id==='lookalike'?'is-caution':r.dmarcPass?'is-pass':'is-fail'}"><strong>${mail.id==='lookalike'?'A pass for the wrong store.':r.dmarcPass?'The domain matches. Keep judging the request.':'The claimed sender does not match the evidence.'}</strong><p>${escape(mail.insight)}</p></div>` : `<div class="vl-inspect-prompt"><span aria-hidden="true">↗</span><div><strong>The display name is only the surface.</strong><p>Inspect the headers to compare the sending route, signature, and visible sender.</p></div></div>`;
      const progress = el.querySelector('.vl-progress');
      progress.textContent = `${s.count} of 3 messages inspected${s.count===3?' · You have seen all three. Try the check-in below.':''}`;
      progress.style.setProperty('--vl-progress',s.count/3*100+'%');
      if (announce) el.querySelector('.vl-status').textContent = announce;
    };
    el.addEventListener('click',event=>{
      const b = event.target.closest('[data-vl-action]'); if (!b || !el.contains(b)) return;
      let announce = '';
      if (b.dataset.vlAction==='message') { lab.select(Number(b.dataset.index)); announce = lab.snapshot().sample.label+' selected.'; }
      else if (b.dataset.vlAction==='inspect') { lab.inspect(); const s = lab.snapshot(); announce = 'Headers inspected. DMARC '+(s.result.dmarcPass?'passes. ':'fails. ')+s.sample.insight; }
      else if (b.dataset.vlAction==='reset') { lab.reset(); announce = 'Practice reset. No messages inspected.'; }
      update(announce);
    });
    update();
  }

  async function mountSignature(el,uid,provider) {
    el.innerHTML = `<div class="vl-heading"><p class="eyebrow">VISUAL LAB · DIGITAL SIGNATURES</p><h3 id="${uid}-title">Change the file. Test the proof.</h3><p>Verify the original, change the amount, and then try a different public key. This uses real browser cryptography with temporary practice keys.</p></div><p class="vl-status" role="status" aria-live="polite">Preparing a signed practice file…</p>`;
    el.setAttribute('aria-labelledby',uid+'-title');
    let lab;
    try { lab = await createSignatureDemo(provider); }
    catch (_) { el.querySelector('.vl-status').textContent = 'Interactive verification is unavailable in this browser. The original file verifies with the matching publisher key. Changing the signed data or using a different key makes verification fail. You can still read this lesson and answer its check-in.'; return; }
    el.insertAdjacentHTML('beforeend',`<div class="vl-file"><span class="vl-tag">SIGNED PRACTICE FILE</span><p class="vl-file-text"></p><details class="vl-technical"><summary>Inspect the file and key fingerprints</summary><dl class="vl-fields"><div class="vl-field"><dt>SHA-256 file fingerprint · abbreviated</dt><dd class="vl-hash"></dd></div><div class="vl-field"><dt>Public-key fingerprint · abbreviated</dt><dd class="vl-key-hash"></dd></div></dl></details></div><div class="vl-controls">${button('change','Change the file')}${button('restore','Restore original')}<label class="vl-choice" for="${uid}-key">Verification key<select id="${uid}-key" data-vl-key><option value="publisher">Publisher key</option><option value="other">Another key</option></select></label></div><div class="vl-actions">${button('verify','Verify signature')}${button('reset','Reset practice')}</div><div class="vl-diagram"></div><div class="vl-result is-pending"></div><p class="vl-progress"></p><p class="vl-note">The signature stays the same throughout. ECDSA (Elliptic Curve Digital Signature Algorithm) uses SHA-256 (Secure Hash Algorithm, 256-bit) to verify this data and key. The signature does not hide the file or prove the content is harmless. In real use, verify how the public key is tied to the expected publisher.</p>`);
    const status = el.querySelector('.vl-status'); status.classList.add('sr-only'); el.append(status);
    let busy = false;
    const update = message => {
      const s = lab.snapshot();
      el.querySelector('[data-vl-key]').value = s.key;
      el.querySelector('[data-vl-action="change"]').setAttribute('aria-pressed',String(s.changed));
      el.querySelector('[data-vl-action="restore"]').setAttribute('aria-pressed',String(!s.changed));
      el.querySelector('.vl-file-text').textContent = s.text;
      el.querySelector('.vl-hash').textContent = s.hash.slice(0,16)+'…';
      el.querySelector('.vl-key-hash').textContent = s.fingerprint.slice(0,16)+'…';
      el.querySelector('.vl-diagram').innerHTML = diagram(`File is ${s.changed?'changed':'original'}. Verification uses ${s.key==='publisher'?'the publisher key':'a different key'}. ${s.result===null?'Run verification.':s.result?'Signature verifies.':'Signature fails verification.'}`,
        wire('M190 120 H225',s.result!==null?'is-active':'')+wire('M415 120 H450',s.result!==null?(s.result?'is-active':'is-blocked'):'')+
        svgNode(10,70,180,'File',s.changed?'$4000':'$40',s.changed?'is-changed':'')+svgNode(230,70,180,'Key',s.key==='publisher'?'Publisher':'Another key')+svgNode(450,70,180,'Signature',s.result===null?'Not checked':s.result?'Verified':'Mismatch',s.result===null?'':s.result?'is-pass':'is-fail'));
      const result = el.querySelector('.vl-result');
      result.className = 'vl-result '+(s.result===null?'is-pending':s.result?'is-pass':'is-fail');
      result.innerHTML = s.result===null ? '<strong>Ready to verify.</strong><p>Compare the current file and key with the original signature.</p>' : s.result
        ? '<strong>Signature verified.</strong><p>The data matches the signature under the publisher’s public key. This result alone does not establish that the file is safe.</p>'
        : `<strong>Signature did not verify.</strong><p>${s.changed?'The file’s amount changed after signing. The old signature no longer verifies this data.':'The other public key does not match the key that made this signature.'}</p>`;
      el.querySelector('.vl-progress').style.setProperty('--vl-progress',s.explored/3*100+'%');
      el.querySelector('.vl-progress').textContent = `${s.explored} of 3 comparisons tried · Original file, changed file, and original with another key.`;
      if (message) status.textContent = message;
    };
    el.addEventListener('change',event=>{
      if (event.target.matches('[data-vl-key]')) { lab.selectKey(event.target.value); update('Key changed. Verify the signature again.'); }
    });
    el.addEventListener('click',async event=>{
      const b = event.target.closest('[data-vl-action]'); if (!b || !el.contains(b)) return;
      const action = b.dataset.vlAction;
      if (action==='change') { lab.changeFile(true); update('Amount changed from 40 to 4000 dollars. The original signature is unchanged. Verify again.'); }
      else if (action==='restore') { lab.changeFile(false); update('Original file restored. Verify it with the selected key.'); }
      else if (action==='reset') { lab.reset(); update('Practice reset to the original file and publisher key.'); }
      else if (action==='verify' && !busy) {
        busy = true; b.disabled = true; status.textContent = 'Verifying…';
        try { const s = await lab.verify(); update(s.result===null?'The inputs changed during verification. Verify again.':s.result?'Signature verified. The original data matches the publisher key.':'Verification failed. Compare the file and selected key.'); }
        catch (_) {
          status.textContent = 'Verification could not finish. Try again, or continue with the lesson’s explanation.';
          const result = el.querySelector('.vl-result');
          result.className = 'vl-result is-pending';
          result.innerHTML = '<strong>Verification could not finish.</strong><p>Try again, or continue with the lesson’s explanation.</p>';
        }
        finally { busy = false; b.disabled = false; }
      }
    });
    update('Practice ready. Start by verifying the original file with the publisher key.');
  }

  function mountGrants(el,uid) {
    const lab = createGrantDemo();
    const labels = {calendar_read:'Read calendar events',contacts_read:'Read contacts',calendar_write:'Change calendar events'};
    el.innerHTML = `<div class="vl-heading"><p class="eyebrow">VISUAL LAB · CONNECTED APPS</p><h3 id="${uid}-title">Trace what the app can reach.</h3><p>Study Planner only needs to read calendar events. Narrow its permissions, close its window, and test a request before and after removing the connection.</p></div><div class="vl-diagram"></div><div class="vl-connection"></div><fieldset class="vl-scope-list"><legend>Choose the smallest useful permission set.</legend>${SCOPES.map(scope=>`<label class="vl-choice"><input type="checkbox" data-vl-scope="${scope}" checked><span>${labels[scope]}</span></label>`).join('')}</fieldset><div class="vl-actions">${button('apply','Apply permissions')}${button('close','Close app')}${button('remove','Remove connection')}</div><div class="vl-actions">${button('request','Try a new request')}${button('reset','Reset practice')}</div><div class="vl-result is-pending"></div><p class="vl-progress"></p><p class="vl-status" role="status" aria-live="polite"></p><p class="vl-note">A simplified model of delegated account access. No real app is connected. On a real service, review connected apps and verify removal; token handling varies. Revoking access does not erase data already copied.</p>`;
    el.setAttribute('aria-labelledby',uid+'-title');
    const resultPanel = el.querySelector('.vl-result');
    el.insertBefore(el.querySelector('.vl-diagram'),resultPanel);
    el.insertBefore(el.querySelector('.vl-connection'),resultPanel);
    const update = (resetControls=false) => {
      const s = lab.snapshot();
      if (resetControls) el.querySelectorAll('[data-vl-scope]').forEach(input=>input.checked=s.scopes.includes(input.dataset.vlScope));
      el.querySelectorAll('[data-vl-scope]').forEach(input=>input.disabled=!s.active);
      el.querySelector('[data-vl-action="apply"]').disabled = !s.active;
      el.querySelector('[data-vl-action="close"]').disabled = !s.open;
      el.querySelector('[data-vl-action="remove"]').disabled = !s.active;
      const allows = scope=>s.active && s.scopes.includes(scope);
      const branch = (y,scope) => wire(`M200 130 H248 V${y} H282`,allows(scope)?'is-active':'is-blocked');
      el.querySelector('.vl-diagram').innerHTML = diagram(`Study Planner ${s.active?'has an active connection':'has no connection'}. Calendar read ${allows('calendar_read')?'allowed':'blocked'}, contacts read ${allows('contacts_read')?'allowed':'blocked'}, calendar changes ${allows('calendar_write')?'allowed':'blocked'}.`,
        branch(48,'calendar_read')+branch(130,'contacts_read')+branch(212,'calendar_write')+
        svgNode(10,81,190,'Planner',s.open?'Window open':'Window closed')+
        [['calendar_read','Read events',0],['contacts_read','Read contacts',82],['calendar_write','Edit events',164]].map(([scope,label,y])=>`<g class="vl-node ${allows(scope)?'is-pass':'is-off'}"><rect class="vl-node-box" x="285" y="${y+12}" width="342" height="70" rx="12"/><text class="vl-node-label" x="305" y="${y+54}" font-size="25">${label}</text><text class="vl-node-detail" x="610" y="${y+54}" text-anchor="end" font-size="21">${allows(scope)?'Allowed':'Blocked'}</text></g>`).join(''));
      el.querySelector('.vl-connection').innerHTML = `<dl class="vl-fields"><div class="vl-field"><dt>Account connection</dt><dd>${s.active?'Active':'Removed'} · ${s.open?'app open':'app closed'}</dd></div><div class="vl-field"><dt>Copy held by the app</dt><dd>${s.copiedEvents?'1 fictional event · stays after removal':'No event copied yet'}</dd></div></dl>`;
      const result = el.querySelector('.vl-result');
      result.className = 'vl-result '+(s.lastRequest===null?'is-pending':s.lastRequest?'is-pass':'is-fail');
      result.innerHTML = s.lastRequest===null ? '<strong>Test the connection.</strong><p>A new request will try to read one calendar event using the current grant.</p>' : s.lastRequest
        ? '<strong>Calendar request allowed.</strong><p>The grant permitted this request, even if the app window was closed.</p>'
        : '<strong>Calendar request blocked.</strong><p>'+(!s.active?'The removed connection no longer authorizes new access in this model.':'The current permission set does not include calendar reading.')+'</p>';
      el.querySelector('.vl-progress').style.setProperty('--vl-progress',s.seen.length/3*100+'%');
      el.querySelector('.vl-progress').textContent = `${s.seen.length} of 3 observations · ${s.seen.includes('narrow')?'✓':'○'} narrow permissions · ${s.seen.includes('closed')?'✓':'○'} request after closing · ${s.seen.includes('revoked')?'✓':'○'} request after removal`;
      el.querySelector('.vl-status').textContent = s.message;
    };
    el.addEventListener('click',event=>{
      const b = event.target.closest('[data-vl-action]'); if (!b || !el.contains(b)) return;
      const action = b.dataset.vlAction;
      if (action==='apply') lab.apply([...el.querySelectorAll('[data-vl-scope]:checked')].map(n=>n.dataset.vlScope));
      else if (action==='close') lab.close();
      else if (action==='remove') lab.remove();
      else if (action==='request') lab.request();
      else if (action==='reset') lab.reset();
      update(action==='reset');
    });
    update();
  }

  function mount(doc=typeof document==='undefined'?null:document,provider=typeof globalThis==='undefined'?null:globalThis.crypto) {
    if (!doc) return;
    doc.querySelectorAll('[data-visual-lab]').forEach(el=>{
      if (el.dataset.visualReady || !['email','signature','grants'].includes(el.dataset.visualLab)) return;
      el.dataset.visualReady = 'true';
      const uid = 'visual-lab-'+(++sequence);
      if (el.dataset.visualLab==='email') mountEmail(el,uid);
      else if (el.dataset.visualLab==='signature') mountSignature(el,uid,provider);
      else mountGrants(el,uid);
    });
  }
  return {EMAILS,emailResult,createEmailDemo,createSignatureDemo,createGrantDemo,mount,
    ui:{escape,svgNode,wire,diagram,button,deviceIcon}};
});
