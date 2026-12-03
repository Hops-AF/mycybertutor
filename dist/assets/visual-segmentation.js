/* Fictional network policy practice. No connections are made. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MYCT_SEGMENTATION_LAB = api; api.mount(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const RULES = Object.freeze([
    Object.freeze({id:'visitor_web',label:'Visitors → Web',purpose:'Open the public storefront',required:true}),
    Object.freeze({id:'web_app',label:'Web → App',purpose:'Ask for the product list',required:true}),
    Object.freeze({id:'app_database',label:'App → Database',purpose:'Read the product records',required:true}),
    Object.freeze({id:'visitor_database',label:'Visitors → Database',purpose:'Direct access skips the app',required:false})
  ]);
  const clone = value => JSON.parse(JSON.stringify(value));
  function createSegmentationDemo() {
    let rules = Object.fromEntries(RULES.map(rule=>[rule.id,true])), result = null, revision = 0;
    const seen = new Set();
    return {
      setRule(id,allowed) {
        if (!RULES.some(rule=>rule.id===id) || typeof allowed!=='boolean' || rules[id]===allowed) return false;
        rules[id] = allowed; revision++; result = null; return true;
      },
      test() {
        const required = RULES.filter(rule=>rule.required);
        const firstBlocked = required.find(rule=>!rules[rule.id]);
        let reached = true;
        const steps = required.map(rule=>{
          const state = !reached ? 'not-reached' : rules[rule.id] ? 'allowed' : 'blocked';
          if (state==='blocked') reached=false;
          return {id:rule.id,label:rule.label,state};
        });
        result = {revision,storefront:!firstBlocked,directAccess:rules.visitor_database,firstBlocked:firstBlocked?.id||null,steps};
        if (result.directAccess) seen.add('broad');
        if (!result.storefront) seen.add('broken');
        if (result.storefront&&!result.directAccess) seen.add('balanced');
        return clone(result);
      },
      reset() { rules=Object.fromEntries(RULES.map(rule=>[rule.id,true])); result=null; revision=0; seen.clear(); },
      snapshot() { return {rules:{...rules},result:result?clone(result):null,revision,seen:[...seen]}; }
    };
  }
  const icons = {
    visitor:'<circle cx="16" cy="8" r="5"/><path d="M5 29v-5c0-12 22-12 22 0v5"/>',
    web:'<rect x="2" y="4" width="28" height="25" rx="4"/><path d="M2 12h28M8 8h1m4 0h1M8 18h16m-16 5h11"/>',
    app:'<rect x="3" y="3" width="26" height="26" rx="5"/><path d="m12 10-6 6 6 6m8-12 6 6-6 6m-3-14-2 16"/>',
    database:'<ellipse cx="16" cy="6" rx="12" ry="4"/><path d="M4 6v19c0 6 24 6 24 0V6M4 15c0 6 24 6 24 0"/>'
  };
  const node = (kind,title,caption) => `<div class="vl-segment-node vl-segment-${kind}"><svg viewBox="0 0 32 32" aria-hidden="true">${icons[kind]}</svg><strong>${title}</strong><span>${caption}</span></div>`;
  function link(id,direction,allowed,state) {
    const vertical = direction==='down', reverse = direction==='left';
    const path = vertical?'M20 0V60':reverse?'M60 20H0':'M0 20H60';
    const viewBox = vertical?'0 0 40 60':'0 0 60 40';
    const mark = state==='blocked' ? '×' : allowed ? (vertical?'↓':reverse?'←':'→') : '×';
    return `<div class="vl-segment-link vl-segment-${id} ${vertical?'is-vertical':''} ${allowed?'is-allowed':'is-blocked'} ${state==='not-reached'?'is-unreached':''}"><svg viewBox="${viewBox}" preserveAspectRatio="none" aria-hidden="true"><path d="${path}"/>${state==='allowed'?`<path class="vl-segment-packet" d="${path}" pathLength="100"/>`:''}</svg><span aria-hidden="true">${mark}</span></div>`;
  }
  let sequence=0;
  function mount(doc=typeof document==='undefined'?null:document) {
    if (!doc) return;
    doc.querySelectorAll('[data-visual-lab="segmentation"]').forEach(el=>{
      if (el.dataset.visualReady) return;
      el.dataset.visualReady='true';
      const uid='vl-segment-'+(++sequence), lab=createSegmentationDemo();
      el.setAttribute('aria-labelledby',uid+'-title');
      el.innerHTML=`<div class="vl-heading"><p class="eyebrow">VISUAL LAB · NETWORK BOUNDARIES</p><h3 id="${uid}-title">Keep the store open. Close the shortcut.</h3><p>Harbor Books needs its web, app, and database to work together. Change the allowed routes, then test what still gets through.</p><p class="vl-note">Test the open network first. Block the direct database route and retest. Then block one required hop to see why “block everything” is not the goal.</p></div>
        <div class="vl-segment-console"><div class="vl-reader-chrome"><span class="vl-window-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>Harbor Books · policy workbench</span></div><fieldset class="vl-segment-rules"><legend>Which connections should be allowed?</legend>${RULES.map((rule,i)=>`<label class="vl-segment-rule" for="${uid}-${rule.id}"><input id="${uid}-${rule.id}" type="checkbox" data-segment-rule="${rule.id}" checked><span class="vl-segment-rule-copy"><strong><span aria-hidden="true">0${i+1}</span> ${rule.label}</strong><small>${rule.purpose}</small></span><span class="vl-segment-rule-state" aria-hidden="true">Allow</span></label>`).join('')}</fieldset><div class="vl-actions"><button type="button" class="vl-primary" data-vl-action="test">Test these rules <span aria-hidden="true">↗</span></button><button type="button" data-vl-action="reset">Reset practice</button></div></div>
        <div class="vl-diagram vl-segment-diagram"></div><div class="vl-segment-evidence"></div><div class="vl-result is-pending"></div><p class="vl-progress"></p><p class="vl-status sr-only" role="status" aria-live="polite"></p>
        <details class="vl-technical"><summary>What does this model leave out?</summary><p class="vl-note">These four switches stand in for enforced network rules. Traffic not shown is outside this exercise. The storefront needs all three approved hops; the separate direct-access test checks only whether a visitor can reach the database service. Reachability does not prove a successful sign-in or stolen data. Real rules also consider addresses, services, and return traffic. Segmentation complements authentication, updates, and monitoring.</p></details>`;
      const update = announce=>{
        const s=lab.snapshot(), r=s.result;
        el.querySelectorAll('[data-segment-rule]').forEach(input=>{
          input.checked=s.rules[input.dataset.segmentRule];
          input.closest('label').classList.toggle('is-denied',!input.checked);
          input.closest('label').querySelector('.vl-segment-rule-state').textContent=input.checked?'Allow':'Block';
        });
        const step=id=>r?.steps.find(item=>item.id===id)?.state||'pending';
        const description=r?`Storefront ${r.storefront?'works':'fails'}. Direct database route ${r.directAccess?'is reachable':'is blocked'}.`:'Rules configured. Run the two tests to see their effect.';
        el.querySelector('.vl-diagram').innerHTML=`<div class="vl-trace-label"><span>ENFORCED ROUTES</span><span>SIMULATED</span></div><div class="vl-segment-map" role="img" aria-label="${description}">${node('visitor','Visitors','Public network')}${link('visitor_web','right',s.rules.visitor_web,step('visitor_web'))}${node('web','Web','Public storefront')}${link('visitor_database','down',s.rules.visitor_database,r?(r.directAccess?'allowed':'blocked'):'pending')}${link('web_app','down',s.rules.web_app,step('web_app'))}${node('database','Database','Product records')}${link('app_database','left',s.rules.app_database,step('app_database'))}${node('app','App','Product service')}</div><p class="vl-segment-legend"><span>→ Allowed route</span><span>× Blocked route</span></p>`;
        el.querySelector('.vl-segment-evidence').innerHTML=`<article class="vl-segment-test ${r?(r.storefront?'is-pass':'is-fail'):''}"><div class="vl-segment-test-heading"><span class="vl-card-meta">TEST 01 · STOREFRONT</span><strong>${r?(r.storefront?'Products load':'Products cannot load'):'Not tested'}</strong></div>${r?`<ol>${r.steps.map(item=>`<li><span>${item.label}</span><b>${item.state==='allowed'?'Allowed':item.state==='blocked'?'Blocked':'Not reached'}</b></li>`).join('')}</ol>`:'<p>Visitor → Web → App → Database</p>'}</article><article class="vl-segment-test ${r?(r.directAccess?'is-caution':'is-pass'):''}"><div class="vl-segment-test-heading"><span class="vl-card-meta">TEST 02 · DIRECT ACCESS</span><strong>${r?(r.directAccess?'Database reachable':'Direct route blocked'):'Not tested'}</strong></div><p>${r?(r.directAccess?'The visitor can reach the database service without going through the storefront. This route is unnecessary here.':'The network rule blocks the visitor’s direct connection to the database service.'):'A separate visitor tries to connect straight to the database.'}</p></article>`;
        const result=el.querySelector('.vl-result');
        result.className='vl-result '+(!r?'is-pending':r.storefront&&!r.directAccess?'is-pass':'is-caution');
        result.innerHTML=!r?'<strong>Test before you trust the diagram.</strong><p>Run both checks. After each rule change, test again to collect fresh evidence.</p>':!r.storefront?'<strong>One necessary conversation is blocked.</strong><p>Follow Test 01 to its first blocked hop. Restore that route, keep direct database access blocked, and test again.</p>':r.directAccess?'<strong>The store works, but the shortcut is open.</strong><p>Block Visitors → Database, then test again. Visitors need the storefront, not a direct database connection.</p>':'<strong>The right connections still work.</strong><p>Products load through the app, while the direct database route is blocked. That is a useful boundary, not a guarantee that the whole system is safe.</p>';
        el.querySelector('.vl-progress').textContent=`${s.seen.length} of 3 outcomes explored · ${s.seen.includes('broad')?'✓':'○'} broad access · ${s.seen.includes('broken')?'✓':'○'} broken store · ${s.seen.includes('balanced')?'✓':'○'} useful boundary${s.seen.length===3?' · Try the check-in below.':''}`;
        el.querySelector('.vl-progress').style.setProperty('--vl-progress',s.seen.length/3*100+'%');
        if (announce) el.querySelector('.vl-status').textContent=announce;
      };
      el.addEventListener('change',event=>{
        const input=event.target.closest('[data-segment-rule]');
        if (!input||!el.contains(input)) return;
        lab.setRule(input.dataset.segmentRule,input.checked);
        update('Rule changed. Previous results cleared; test these rules again.');
      });
      el.addEventListener('click',event=>{
        const b=event.target.closest('[data-vl-action]'); if (!b||!el.contains(b)) return;
        if (b.dataset.vlAction==='test') {const r=lab.test();update(`Tests finished. Storefront ${r.storefront?'works':'fails'}. Direct database access ${r.directAccess?'is reachable':'is blocked'}.`);}
        else if (b.dataset.vlAction==='reset') {lab.reset();update('Practice reset. All four routes are allowed; no tests have run.');}
      });
      update();
    });
  }
  return {RULES,createSegmentationDemo,mount};
});
