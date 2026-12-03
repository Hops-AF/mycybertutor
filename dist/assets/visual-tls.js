/* Fictional HTTPS practice. No connections or personal information are used. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MYCT_TLS_LAB = api; api.mount(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const MESSAGE = 'Please send receipt 42.';
  const CASES = Object.freeze([
    Object.freeze({id:'http',label:'No HTTPS',hint:'Watch the network',protocol:'http',host:'harbor.example',certificate:null,page:'Your bookstore',request:'Send a receipt request to the store you expected.'}),
    Object.freeze({id:'https',label:'HTTPS',hint:'Same store. Protected trip.',protocol:'https',host:'harbor.example',certificate:'harbor.example',page:'Your bookstore',request:'Send the same message over a protected connection.'}),
    Object.freeze({id:'lookalike',label:'Lookalike site',hint:'A valid certificate, too',protocol:'https',host:'harbor-help.example',certificate:'harbor-help.example',page:'A familiar-looking store',request:'This different site asks for a gift card to release an order. Its familiar appearance does not make the request trustworthy.'}),
    Object.freeze({id:'mismatch',label:'Certificate mismatch',hint:'Wrong name on the proof',protocol:'https',host:'harbor.example',certificate:'other.example',page:'A connection warning',request:'The requested hostname does not match the certificate. The browser stops this practice request.'})
  ]);
  function connectionResult(sample) {
    const tls = sample.protocol === 'https';
    const certificateOk = tls && sample.certificate === sample.host;
    const applicationSent = !tls || certificateOk;
    const expectedHost = sample.host === 'harbor.example';
    return {tls,certificateOk,applicationSent,expectedHost,browserReadable:true,
      observerReadable:applicationSent && !tls,serverReadable:applicationSent,
      metadataVisible:true,
      title:!applicationSent?'The message stays in the browser.':!tls?'The message is readable along the route.':!expectedHost?'Protected delivery. Wrong destination.':'Protected in transit. Readable at both ends.',
      explanation:!applicationSent?'The certificate names other.example, not harbor.example. This model stops before sending application data. A warning is a reason to investigate through a trusted route, not proof of an attack.':!tls?'Without HTTPS, someone observing this connection could read the message. Modern browsers may upgrade HTTP or warn; this model deliberately shows an unencrypted connection.':!expectedHost?'The lookalike has a valid certificate for its own hostname. It receives the readable message. HTTPS protects the trip; it does not approve the site’s intentions. Verify the request through the store you already know.':'Transport Layer Security (TLS) protects the message between the browser and website. The website receives readable data so it can process the request. Keep evaluating what the page asks you to do.'};
  }
  function createTlsDemo() {
    let selected = 'http', sent = false;
    const explored = new Set();
    return {
      select(id) { if (CASES.some(sample=>sample.id===id)) { selected=id; sent=false; } },
      send() { sent=true; explored.add(selected); return this.snapshot(); },
      reset() { selected='http'; sent=false; explored.clear(); },
      snapshot() { const sample=CASES.find(item=>item.id===selected); return {selected,sent,sample:{...sample},message:MESSAGE,explored:[...explored],result:connectionResult(sample)}; }
    };
  }
  const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon = (kind,x,y) => `<g transform="translate(${x} ${y})" class="vl-tls-icon" aria-hidden="true">${kind==='browser'?'<rect x="0" y="0" width="42" height="31" rx="5"/><path d="M0 9h42M14 39h14M21 31v8M7 5h1m4 0h1"/>':kind==='network'?'<circle cx="21" cy="20" r="19"/><ellipse cx="21" cy="20" rx="8" ry="19"/><path d="M2 20h38M6 9h30M6 31h30"/>':'<rect x="1" y="1" width="40" height="36" rx="5"/><path d="M1 13h40M1 25h40M8 7h1m0 12h1m-1 12h1M27 7h7m-7 12h7m-7 12h7"/>'}</g>`;
  function stage(s,animate,ui) {
    const r=s.result, ready=s.sent;
    const labels = ['Browser','Network','Website'];
    const details = !ready?['Has the message','Waiting','Waiting']:!r.applicationSent?['Kept here','No message sent','Not received']:['Readable',r.tls?'Encrypted':'Readable','Readable'];
    let body = ui.wire('M185 128H236',ready&&r.applicationSent?'is-active':ready?'is-blocked':'')+ui.wire('M404 128H455',ready&&r.applicationSent?'is-active':ready?'is-blocked':'');
    [16,236,455].forEach((x,i)=>{
      const cls=!ready?'':!r.applicationSent?(i===0?'is-caution':'is-off'):i===1?(r.tls?'is-pass':'is-caution'):(i===2&&!r.expectedHost?'is-caution':'');
      body+=`<g class="vl-node ${cls}"><rect class="vl-node-box" x="${x}" y="49" width="169" height="156" rx="17"/>${icon(['browser','network','server'][i],x+63,67)}<text class="vl-node-label" x="${x+84}" y="143" text-anchor="middle">${labels[i]}</text><text class="vl-node-detail" x="${x+84}" y="180" text-anchor="middle">${details[i]}</text></g>`;
    });
    return `<div class="vl-tls-stage ${animate?'is-running':''}">${ui.diagram(ready?details.map((v,i)=>labels[i]+': '+v).join('. '):'Browser has the message. Send it to compare what the network and website can read.',body)}</div>`;
  }
  let sequence=0;
  function mount(doc=typeof document==='undefined'?null:document,ui=typeof window==='undefined'?null:window.MYCT_VISUAL_LABS?.ui) {
    if (!doc || !ui) return;
    doc.querySelectorAll('[data-visual-lab="tls"]').forEach(el=>{
      if(el.dataset.visualReady) return;
      el.dataset.visualReady='true';
      const uid='vl-tls-'+(++sequence), lab=createTlsDemo();
      el.setAttribute('aria-labelledby',uid+'-title');
      el.innerHTML=`<div class="vl-heading"><p class="eyebrow">VISUAL LAB · INSIDE THE CONNECTION</p><h3 id="${uid}-title">Who can read the message?</h3><p>Send one fictional message four ways. Watch where it becomes readable, and where the browser stops it.</p></div>
        <div class="vl-tls-cases" role="group" aria-label="Choose a connection scenario">${CASES.map((sample,i)=>`<button type="button" data-tls-action="case" data-case="${sample.id}" aria-pressed="${i===0}"><span class="vl-tls-number" aria-hidden="true">0${i+1}</span><strong>${sample.label}</strong><small>${sample.hint}</small><span class="vl-tls-done" aria-hidden="true"></span></button>`).join('')}</div>
        <div class="vl-tls-browser"><div class="vl-reader-chrome"><span class="vl-window-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>Fictional browser</span></div><div class="vl-tls-address"></div><div class="vl-tls-page"></div><div class="vl-actions"><button type="button" class="vl-primary" data-tls-action="send">Send practice message <span aria-hidden="true">↗</span></button><button type="button" data-tls-action="reset" data-vl-action="reset">Reset practice</button></div></div>
        <div class="vl-diagram vl-tls-diagram"></div><div class="vl-tls-readers" aria-label="What each position can read"></div><div class="vl-result is-pending"></div><p class="vl-progress"></p><p class="vl-status sr-only" role="status" aria-live="polite" aria-atomic="true"></p>
        <details class="vl-technical"><summary>What this model leaves out</summary><p class="vl-note">HTTPS is HTTP over Transport Layer Security (TLS). This simulation shows a passive network observer, not a compromised browser, website, or trusted inspection system. Encryption does not hide destination IP addresses, traffic timing, or sizes; the hostname may also be visible. Browsers can upgrade HTTP connections. Certificate checks include more than the hostname comparison shown here. All domains and messages are fictional; no message leaves this page.</p><p class="vl-note">Read more: <a href="https://www.rfc-editor.org/rfc/rfc8446" target="_blank" rel="noopener noreferrer">TLS specification</a> · <a href="https://support.google.com/chrome/answer/95617" target="_blank" rel="noopener noreferrer">Chrome connection guidance</a></p></details>`;
      function update(announce='',animate=false) {
        const s=lab.snapshot(), sample=s.sample, r=s.result;
        el.dataset.tlsState=s.sent?s.selected:'pending';
        el.querySelectorAll('[data-tls-action="case"]').forEach(button=>{
          button.setAttribute('aria-pressed',String(button.dataset.case===s.selected));
          button.querySelector('.vl-tls-done').textContent=s.explored.includes(button.dataset.case)?'✓':'';
        });
        el.querySelector('.vl-tls-address').innerHTML=`<span class="vl-tag ${!s.sent?'':!r.applicationSent?'is-fail':r.tls?'is-pass':'is-caution'}">${!s.sent?'READY':!r.applicationSent?'STOPPED':r.tls?'ENCRYPTED':'NOT ENCRYPTED'}</span><code><span>${sample.protocol}://</span><strong>${sample.host}</strong><span>/receipt</span></code>`;
        const certificate = sample.certificate ? `<div class="vl-tls-certificate"><span>Certificate names</span><code>${escape(sample.certificate)}</code><span class="vl-tag ${sample.id==='mismatch'?'is-fail':''}">${sample.id==='mismatch'?'NAME MISMATCH':'HOSTNAME MATCH'}</span></div>` : '';
        el.querySelector('.vl-tls-page').innerHTML=sample.id==='mismatch'
          ? `<div class="vl-tls-page-heading"><span class="vl-avatar vl-tls-warning" aria-hidden="true">!</span><div><span class="vl-card-meta">Browser warning · simulated</span><h4>That name does not match.</h4></div></div><p>${escape(sample.request)}</p>${certificate}<div class="vl-tls-message"><small>Message held in the browser</small><strong>${MESSAGE}</strong></div>`
          : `<div class="vl-tls-page-heading"><span class="vl-avatar" aria-hidden="true">HB</span><div><span class="vl-card-meta">${escape(sample.page)}</span><h4>Harbor Books</h4></div></div><p>${escape(sample.request)}</p>${certificate}<div class="vl-tls-message"><small>Practice message</small><strong>${MESSAGE}</strong></div>`;
        el.querySelector('.vl-tls-diagram').innerHTML=stage(s,animate,ui);
        const panes=[
          ['Your browser',MESSAGE,'The message begins here in readable form.'],
          ['Network observer',!s.sent?'Waiting for your test':!r.applicationSent?'No application message sent':r.tls?'Encrypted application data':MESSAGE,!s.sent?'Send the message to reveal this view.':!r.applicationSent?'Connection metadata can still be visible.':r.tls?'The message content is hidden from this passive observer. Connection metadata remains visible.':'A passive observer could read the message on this unencrypted connection.'],
          [sample.host,!s.sent?'Not received':r.serverReadable?MESSAGE:'Not received',!s.sent?'Send the message to reveal this view.':!r.applicationSent?'The browser stopped before sending the message.':r.expectedHost?'This endpoint receives readable data to process the request.':'The lookalike receives readable data. Encryption does not stop it from misusing what you send.']
        ];
        el.querySelector('.vl-tls-readers').innerHTML=panes.map(([title,body,note],i)=>`<div class="vl-tls-reader ${i===1&&s.sent&&r.tls&&r.applicationSent?'is-sealed':''} ${i===2&&s.sent&&!r.expectedHost?'is-caution':''}"><span class="vl-tls-position">0${i+1} · ${escape(title)}</span><strong>${escape(body)}</strong><p>${escape(note)}</p></div>`).join('');
        const result=el.querySelector('.vl-result');
        result.className='vl-result '+(!s.sent?'is-pending':!r.applicationSent?'is-fail':r.tls&&r.expectedHost?'is-pass':'is-caution');
        result.innerHTML=s.sent?`<strong>${escape(r.title)}</strong><p>${escape(r.explanation)}</p>`:'<strong>Start with the unprotected trip.</strong><p>Send the message, then switch to HTTPS and compare the network observer’s view.</p>';
        const progress=el.querySelector('.vl-progress');
        progress.style.setProperty('--vl-progress',s.explored.length/4*100+'%');
        progress.textContent=`${s.explored.length} of 4 connections explored${s.explored.length===4?' · Ready for the check-in below.':''}`;
        if(announce)el.querySelector('.vl-status').textContent=announce;
      }
      el.addEventListener('click',event=>{
        const button=event.target.closest('[data-tls-action]'); if(!button||!el.contains(button))return;
        if(button.dataset.tlsAction==='case'){lab.select(button.dataset.case);update(lab.snapshot().sample.label+' selected. Send the practice message to test it.');}
        else if(button.dataset.tlsAction==='send'){const s=lab.send();update(s.result.title+' '+s.result.explanation,true);}
        else if(button.dataset.tlsAction==='reset'){lab.reset();update('Practice reset. No connections explored.');}
      });
      update();
    });
  }
  return {CASES,MESSAGE,connectionResult,createTlsDemo,mount};
});
