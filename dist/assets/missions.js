/* Fictional, browser-local practice with bounded checkpoints. */
window.MYCT_MISSIONS = (() => {
  'use strict';
  const ID = 'fake-store', HASH = '#challenge/fake-store';
  const path = '/challenges/fake-store/';
  const shareUrl = 'https://mycybertutor.com' + path;
  const storageKey = 'mycybertutor.progress.v1';
  const clues = {
    address: ['The web address', 'stryde-outlet.example', 'You normally shop at stryde.example. This is a different domain. A similar name and HTTPS do not prove the seller is connected to the brand. Both addresses here are fictional.'],
    pressure: ['The deal', '80% off. Offer ends in 04:59.', 'A steep discount and a countdown push you to act quickly. They are reasons to verify, not proof by themselves that every discounted offer is a scam.'],
    payment: ['The payment request', 'Buy a gift card. Send us the code.', 'The seller asks for a gift-card code instead of a normal checkout. Once shared, the value can be taken. Stop and verify independently; do not send a code.']
  };
  const fresh = () => ({stage:'offer',clues:[],notice:''});
  function clean(raw) {
    return Object.fromEntries([ID,'signal-run','data-rescue','soc-shift','packet-journey','fake-recruiter','code-chat','firewall-lockout','leaky-bucket','persistence-hunt','permission-denied'].filter(id=>raw&&['started','complete'].includes(raw[id])).map(id=>[id,raw[id]]));
  }
  function merge(a,b) {
    const x=clean(a), y=clean(b);
    const out={...x,...y};for(const id of [ID,'signal-run','data-rescue','soc-shift','packet-journey','fake-recruiter','code-chat','firewall-lockout','leaky-bucket','persistence-hunt','permission-denied'])if(x[id]==='complete'||y[id]==='complete')out[id]='complete';return out;
  }
  function step(s, action) {
    if(s.stage==='offer' && action==='inspect') return {...s,stage:'inspect',notice:'Good pause. Inspect all three clues before deciding.'};
    if(s.stage==='offer' && action==='checkout') return {...s,stage:'payment',notice:''};
    if(s.stage==='payment' && action==='send') return {...s,stage:'recovery'};
    if(['payment','recovery'].includes(s.stage) && action==='inspect') return {...s,stage:'inspect',notice:s.stage==='recovery'?'Nothing was sent. In real life, contact the gift-card issuer immediately if you shared a code. Now rewind and inspect the warning signs.':'You paused before paying. Look at the other evidence too.'};
    if(s.stage==='inspect' && Object.hasOwn(clues,action)) return {...s,clues:[...new Set([...s.clues,action])],notice:clues[action][2]};
    if(s.stage==='inspect' && action==='decide' && s.clues.length===3) return {...s,stage:'decision',notice:''};
    if(s.stage==='decision' && action==='buy') return {...s,notice:'An encrypted connection can still lead to a dishonest seller. Reconsider the different domain, pressure, and gift-card request.'};
    if(s.stage==='decision' && action==='verify') return {...s,stage:'verify',notice:''};
    if(s.stage==='verify' && action==='seller') return {...s,notice:'The ad’s seller controls that contact route. Use a website, app, or contact method you already trust.'};
    if(s.stage==='verify' && action==='trusted') return {...s,stage:'complete',notice:''};
    return s;
  }
  function recordProgress(raw,status) {
    if (!['started','complete'].includes(status)) return null;
    if (raw !== null && (!raw || raw.version !== 1 || !['completed','known','labs','quizzes'].every(key => Array.isArray(raw[key])))) return null;
    const base = raw || {version:1,completed:[],known:[],labs:[],quizzes:[],lastLesson:null};
    const missions = {...base.missions};
    if (missions[ID] !== 'complete') missions[ID] = status;
    return {...base,missions};
  }
  const milestones = {
    'code-chat': {stages:['request','inspect','verify','call']},
    'fake-store': {stages:['offer','inspect','decision','verify'], clues:['address','pressure','payment']},
    'fake-recruiter': {stages:['offer','inspect','verify'], clues:['sender','fee','pressure']},
    'suspicious-inbox': {stages:['message','evidence','verify']},
  };

  function practiceCheckpoint(id, raw) {
    if (!Object.hasOwn(milestones,id) || !raw || typeof raw !== 'object') return null;
    const {stages,clues} = milestones[id];
    if (!stages.includes(raw.stage)) return null;
    if (!clues) return {stage:raw.stage};
    const reviewed = clues.filter(clue=>Array.isArray(raw.clues) && raw.clues.includes(clue));
    let stage=raw.stage;
    if (stages.indexOf(stage)>1 && reviewed.length!==clues.length) stage='inspect';
    return {stage, clues:stage==='offer'?[]:reviewed};
  }

  function mergePracticeCheckpoints(local, incoming) {
    const result={};
    for (const [id,{stages}] of Object.entries(milestones)) {
      const first=practiceCheckpoint(id,local?.[id]);
      const second=practiceCheckpoint(id,incoming?.[id]);
      if (!first && !second) continue;
      if (!first || !second) { result[id]=first||second; continue; }
      const later=stages.indexOf(first.stage)>=stages.indexOf(second.stage)?first:second;
      result[id]={...later};
      if (later.clues) result[id].clues=[...new Set([...first.clues,...second.clues])];
    }
    return result;
  }

  function readPracticeRecord() {
    try {
      const record=JSON.parse(localStorage.getItem(storageKey)||'null');
      return record?.version===1?record:null;
    } catch { return null; }
  }

  function resumeChallenge(id, freshRun) {
    const record=readPracticeRecord();
    if (record?.missions?.[id]==='complete') return {...freshRun, stage:'complete'};
    const checkpoint=practiceCheckpoint(id,record?.practiceCheckpoints?.[id]);
    return checkpoint ? {...freshRun,...checkpoint} : freshRun;
  }

  function saveChallenge(id, nextRun, updateStatus) {
    try {
      const raw=JSON.parse(localStorage.getItem(storageKey)||'null');
      const done=nextRun.stage==='complete';
      const next=updateStatus(raw,done?'complete':'started');
      if (!next) return false;
      const checkpoints={...next.practiceCheckpoints};
      if (next.missions[id]==='complete') {
        delete checkpoints[id];
      } else {
        // The checkout and wrong-answer detours are never saved.
        const checkpoint=practiceCheckpoint(id,nextRun) || {stage:milestones[id].stages[0]};
        Object.assign(checkpoints,mergePracticeCheckpoints({[id]:checkpoints[id]},{[id]:checkpoint}));
      }
      if (Object.keys(checkpoints).length) next.practiceCheckpoints=checkpoints;
      else delete next.practiceCheckpoints;
      localStorage.setItem(storageKey,JSON.stringify(next));
      return true;
    } catch { return false; }
  }

  function observeChallenge(id, refresh) {
    // A confirmed reset or backup merge in a different tab updates the open activity.
    window.addEventListener('storage',event=>{
      if (event.key!==storageKey && event.key!==null) return;
      let before,after;
      try {
        before=JSON.parse(event.oldValue||'null');
        after=JSON.parse(event.newValue||'null');
      } catch { return; }
      if (event.key===null || before?.missions?.[id]!==after?.missions?.[id] ||
          JSON.stringify(before?.practiceCheckpoints?.[id])!==JSON.stringify(after?.practiceCheckpoints?.[id])) refresh();
    });
  }
  let panel, run=null, origin='site', started=false, saved=false;
  const button=(action,label,primary=false)=>`<button class="button ${primary?'primary':'secondary'}" data-mission="${action}">${label}</button>`;
  const actions=(html)=>`<div class="mission-actions">${html}</div>`;
  const title=text=>`<h2 id="challenge-heading" class="dialog-title" tabindex="-1">${text}</h2>`;
  const event=name=>window.MYCT_ANALYTICS?.track(name,{challenge_id:ID,entry_point:origin});
  function start(entry='site',replay=false) {
    origin=['reel','return','site'].includes(entry)?entry:'site';
    run=replay?fresh():resumeChallenge(ID,fresh());started=run.stage!=='offer';saved=run.stage==='complete';render();
  }
  function act(action) {
    if(!run)return;
    const next=step(run,action); if(next===run)return;
    if(!started){started=true;event('challenge_start');}
    const sameStage=next.stage===run.stage;
    const completed=next.stage==='complete' && run.stage!=='complete';
    run=next;
    saved=saveChallenge(ID,next,recordProgress);
    if(completed)event('challenge_complete');
    render(sameStage?action:null);
  }
  function render(focusAction=null) {
    const s=run;
    const stage=['offer','payment','recovery'].includes(s.stage)?1:s.stage==='inspect'?2:['decision','verify'].includes(s.stage)?3:4;
    let body='';
    if(s.stage==='offer') body=`${title('Would you buy from this store?')}<p class="dialog-lead">Leo spotted a deal in his feed. Help him decide what to do before money changes hands.</p><div class="mission-offer"><p class="eyebrow">FICTIONAL SPONSORED POST</p><h3>STRYDE OUTLET</h3><p class="mission-price"><del>$160</del> $32</p><p>80% off running shoes. Today only.</p><p class="mission-address">https://stryde-outlet.example</p></div><p>What is your first move?</p>${actions(button('inspect','Inspect the deal',true)+button('checkout','Head to checkout'))}<p class="mission-note">About 2 minutes · No sign-up · No real store or payment</p><a class="inline-link" href="https://www.youtube.com/shorts/zsqOmjdmaik" target="_blank" rel="noopener noreferrer">Watch Leo’s original Short on YouTube (opens a new tab)</a>`;
    if(s.stage==='payment') body=`${title('A strange way to pay.')}<div class="mission-offer"><p class="eyebrow">SIMULATED CHECKOUT</p><h3>“Send a $32 gift-card code to reserve your shoes.”</h3><p>The seller says regular payments are temporarily unavailable.</p></div><p>Leo is ready to send it. What would you suggest?</p>${actions(button('inspect','Pause and inspect the store',true)+button('send','Send the code in this simulation'))}`;
    if(s.stage==='recovery') body=`${title('Let’s rewind that decision.')}<div class="feedback wrong"><strong>The seller could take the card’s value.</strong><p>This was a simulation. No code, payment, or personal information was sent.</p></div><p>If this happens in real life, contact the gift-card company immediately, tell them it was a scam, and ask whether the money can be recovered. Keep the card and receipt.</p>${actions(button('inspect','Rewind and find the clues',true))}<a href="https://consumer.ftc.gov/avoiding-reporting-gift-card-scams" target="_blank" rel="noopener noreferrer">FTC: reporting gift-card scams</a>`;
    if(s.stage==='inspect') body=`${title('Three clues. One decision.')}<p>Open each piece of evidence. A single clue needs context; look at them together.</p><div class="mission-clues">${Object.entries(clues).map(([key,[label,value]])=>`<button class="mission-clue" data-mission="${key}" aria-pressed="${s.clues.includes(key)}"><span>${s.clues.includes(key)?'✓ Reviewed':'Inspect'}</span><strong>${label}</strong><span>${value}</span>${s.notice===clues[key][2]?`<span class="mission-clue-explanation">${s.notice}</span>`:''}</button>`).join('')}</div>${s.clues.length===0?`<div class="feedback" aria-live="polite"><p>${s.notice}</p></div>`:''}<p>${s.clues.length} of 3 clues reviewed</p>${actions(`<button class="button primary" data-mission="decide" ${s.clues.length<3?'disabled':''}>Make my decision</button>`)}`;
    if(s.stage==='decision') body=`${title('Would you trust the checkout?')}<p>You found a different domain, a high-pressure offer, and a request for a gift-card code.</p>${actions(button('verify','Stop and verify independently',true)+button('buy','Buy because it uses HTTPS'))}${s.notice?`<div class="feedback wrong" role="status">${s.notice}</div>`:''}`;
    if(s.stage==='verify') body=`${title('Where would you verify?')}<p>You have paused the purchase. Choose a route the suspicious seller does not control.</p>${actions(button('trusted','Open the brand’s known website or app',true)+button('seller','Ask the support account linked in the ad'))}${s.notice?`<div class="feedback wrong" role="status">${s.notice}</div>`:''}`;
    if(s.stage==='complete') body=`${title('You checked before you bought.')}<div class="mission-win"><p class="eyebrow">SMALL WIN · STORE INVESTIGATOR</p><h3>Three warning signs. A safer next move.</h3><p>You inspected the domain, the pressure, and the payment request, then chose independent verification.</p></div><p>${saved?'Mission completed. Saved in this browser.':'Mission completed for this session. Your browser could not save it.'} This is practice, not a certification.</p><h3>Turn that instinct into understanding.</h3><p>Take the four-minute lesson on pausing, checking the destination, and verifying through a trusted route.</p>${actions('<a class="button primary" data-mission-lesson href="/lessons/recognize-and-avoid-phishing/">Learn why the clues matter</a>' +button('share','Invite a friend to try')+button('restart','Try a different decision'))}<div id="mission-share" aria-live="polite"></div><p class="mission-note">More to explore: <a href="/careers/soc-analyst/">investigate suspicious messages in the SOC Analyst track</a>.</p>`;
    const initial = !panel.querySelector('.mission-shell');
    panel.innerHTML = `<div class="mission-shell"><p class="eyebrow">LEO’S MINI MISSION · ${stage===4?'COMPLETE':`STEP ${stage} OF 3`}</p><div class="mission-meter" aria-hidden="true"><span></span></div>${body}<p class="mission-source">Based on <a href="https://consumer.ftc.gov/articles/online-shopping" target="_blank" rel="noopener noreferrer">FTC online shopping guidance</a>. All stores and evidence are fictional.</p></div>`;
    panel.querySelector('.mission-meter span').style.width = (Math.min(stage, 3) / 3 * 100) + '%';
    document.querySelectorAll('[data-step]').forEach(node => {
      const number = Number(node.dataset.step);
      node.classList.toggle('is-current', number === stage);
      node.classList.toggle('is-done', number < stage);
      if (number === stage) node.setAttribute('aria-current','step');
      else node.removeAttribute('aria-current');
    });
    if (!initial) {
      const chosen = focusAction ? panel.querySelector(`[data-mission="${focusAction}"]`) : panel.querySelector('h2');
      chosen?.focus({preventScroll:true});
      chosen?.scrollIntoView({block:'nearest'});
    }
  }
  function savedActivities(state) {
    const names = {
      'code-chat':'Sign-in code challenge', 'fake-recruiter':'Fake recruiter', 'fake-store':'Fake store',
      'signal-run':'Signal Run', 'data-rescue':'Data Rescue', 'packet-journey':'Packet Journey',
      'soc-shift':'SOC Shift', 'firewall-lockout':'Firewall Lockout', 'leaky-bucket':'Leaky Bucket',
      'persistence-hunt':'Persistence Hunt',
      'permission-denied':'Permission Denied'
    };
    return Object.entries(clean(state.missions))
      .sort(([,a], [,b]) => Number(a === 'complete') - Number(b === 'complete'))
      .map(([id,status]) => {
        const directory = ['code-chat','fake-recruiter','fake-store'].includes(id) ? 'challenges' : 'games';
        return {id, title:names[id], status, href:`/${directory}/${id}/?from=progress`};
      });
  }
  function summary(state) {
    return savedActivities(state).map(({title,status,href}) => {
      const complete = status === 'complete';
      return `<li><a href="${href}">${complete ? 'Revisit' : 'Open'} ${title}</a><span>${complete ? 'Completed' : 'Started'}</span></li>`;
    }).join('');
  }
  async function share() {
    if(run?.stage!=='complete')return;
    const text='I checked three warning signs in MyCyberTutor’s store challenge. Would you buy from this store?';
    const target=document.querySelector('#mission-share');
    if(navigator.share)try{await navigator.share({title:'Would you buy from this store?',text,url:shareUrl});return;}catch(e){if(e.name==='AbortError')return;}
    try{await navigator.clipboard.writeText(text+' '+shareUrl);target.textContent='Challenge invitation copied. Paste it into a message or social post.';}catch(_){target.innerHTML=`<label for="mission-share-text">Copy this invitation</label><textarea id="mission-share-text" readonly></textarea>`;const field=target.querySelector('textarea');field.value=text+' '+shareUrl;field.focus();field.select();}
  }
  function mount() {
    if (location.pathname === '/') {
      const redirect = () => {
        if (location.hash !== HASH) return;
        const params = new URLSearchParams(location.search);
        params.set('from','reel');
        location.replace(path + '?' + params.toString());
      };
      window.addEventListener('hashchange',redirect);
      redirect();
      return;
    }
    panel = document.querySelector('#fake-store');
    if (!panel) return;
    panel.addEventListener('click',e=>{
      if (e.target.closest('[data-mission-lesson]')) { event('challenge_lesson_open'); return; }
      const b=e.target.closest('[data-mission]');if(!b)return;
      if(b.dataset.mission==='restart'){start(origin,true);return;}
      if(b.dataset.mission==='share'){share();return;}
      act(b.dataset.mission);
    });
    observeChallenge(ID,()=>start(origin));
    const params = new URLSearchParams(location.search);
    start(params.get('from') === 'progress' ? 'return' : params.get('from') === 'reel' || ['youtube','x'].includes(params.get('utm_source')) ? 'reel' : 'site');
  }
  return {clean,merge,fresh,step,recordProgress,mount,summary,savedActivities,practiceCheckpoint,mergePracticeCheckpoints,readPracticeRecord,resumeChallenge,saveChallenge,observeChallenge};
})();
if (typeof document !== 'undefined' && document.getElementById('fake-store')) window.MYCT_MISSIONS.mount();
