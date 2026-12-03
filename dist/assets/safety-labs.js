/* Fictional, in-memory practice. No real settings, personal inputs, or network calls. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MYCT_SAFETY_LABS = api; api.mount(); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const TITLES = {location:'Four runs. One starting point.',router:'Give this router a fresh start.',charging:'A little power before boarding.',alerts:'Spot the pressure. Close the page.',freeze:'A breach notice. A practical plan.',messages:'A wrong number. Then an investment.'};
  const BUREAUS = ['Equifax','Experian','TransUnion'];
  const PLAN = ['freeze','passwords','reports'];
  const FLAGS = ['phone','timer','pressure'];
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const own = (object,key) => Object.prototype.hasOwnProperty.call(object,key);
  function initial(kind) {
    switch (kind) {
      case 'location': return {hidden:false,followers:false,routine:false};
      case 'router': return {admin:false,updates:false,security:'wpa2'};
      case 'charging': return {supply:null,declined:false};
      case 'alerts': return {flags:[],closed:false,scanned:false};
      case 'freeze': return {plan:[],bureaus:[],tested:false};
      case 'messages': return {stopped:false,pitch:false,reported:false};
      default: throw new Error('Unknown safety exercise');
    }
  }
  function goals(kind,s) {
    switch(kind) {
      case 'location': return [[s.hidden,'Hide start/end'],[s.followers,'Followers only'],[s.routine,'Spot the routine']];
      case 'router': return [[s.admin,'New admin password'],[s.updates,'Updates on'],[s.security==='wpa3','WPA3 selected']];
      case 'charging': return [[['wall','bank'].includes(s.supply),'Choose your power source'],[s.declined,'Decline data access']];
      case 'alerts': return [[FLAGS.every(f=>s.flags.includes(f)),'Find 3 red flags'],[s.closed,'Close stuck browser'],[s.scanned,'Use trusted security app']];
      case 'freeze': return [[s.plan.length===3,'Build a 3-step plan'],[BUREAUS.every(b=>s.bureaus.includes(b)),'Freeze all 3 reports'],[s.tested,'See the lender response']];
      case 'messages': return [[s.stopped,'Don’t engage'],[s.pitch,'Spot the money request'],[s.reported,'Block and report']];
    }
  }
  function createLab(kind) {
    let s=initial(kind), message='Choose an action to see what changes.';
    return {
      get kind(){return kind;},
      snapshot(){return JSON.parse(JSON.stringify(s));},
      goals(){return goals(kind,s);},
      get message(){return message;},
      get complete(){return goals(kind,s).every(([done])=>done);},
      dispatch(action,value) {
        if(action==='reset'){s=initial(kind);message='Practice reset. Nothing here changes a real account or device.';return;}
        if(kind==='location') {
          if(action==='endpoints'){s.hidden=!s.hidden;message=s.hidden?'Start and end are hidden in this preview. Nearby routes can still leave clues; hiding the full map gives stronger protection.':'The shared home endpoint is visible again.';}
          else if(action==='followers'){s.followers=!s.followers;message=s.followers?'Activities are followers-only. Check who you approve; followers can still see what you share.':'Activities are public again.';}
          else if(action==='routine'){s.routine=value==='time';message=s.routine?'Yes: “6:00 AM daily” reveals a repeated schedule. Posting afterward helps with live exposure, but review routine details too.':'Distance and shoe color do not reveal a daily schedule. Look at the time and repetition.';}
          else if(action==='photo')message='A different profile photo does not hide the route or reduce its audience.';
        } else if(kind==='router') {
          if(action==='admin'){s.admin=!s.admin;message=s.admin?'A separate, long admin password replaces “admin.” The Wi-Fi password is unchanged.':'The admin password is back to the shared default. Replace it with a unique one.';}
          else if(action==='updates'){s.updates=!s.updates;message=s.updates?'Automatic firmware updates are on in this practice. On your router, check status and finish any required restart.':'Automatic updates are off. Check the maker’s process for receiving security fixes.';}
          else if(action==='security'&&['wpa2','wpa3','wep'].includes(value)){s.security=value;message=value==='wpa3'?'WPA3 selected. This fictional router and its devices support it. Keep the long Wi-Fi password.':value==='wpa2'?'WPA2-AES is an acceptable fallback when WPA3 is not supported. This practice router supports WPA3, so choose it here.':'WEP is outdated. Choose WPA3, or WPA2-AES where WPA3 is not supported.';}
        } else if(kind==='charging') {
          if(action==='supply'&&['wall','bank','kiosk'].includes(value)){s.supply=value;message=value==='kiosk'?'An unfamiliar USB cable may carry data as well as power. That is not proof of malware; your own adapter or power bank avoids the kiosk data connection.':value==='wall'?'Your own adapter in a wall outlet gives you power without connecting to the kiosk’s USB data path.':'Your own power bank supplies the power. You do not need to trust an airport computer.';}
          else if(action==='trust'){s.declined=value==='decline';message=s.declined?'Data access declined. Charging usually works without trust; if it does not, unplug and use your own power source.':'Trust can allow access to your content. You only need power from an unfamiliar public connection, so decline.';}
        } else if(kind==='alerts') {
          if(action==='flag'&&FLAGS.includes(value)&&!s.closed){s.flags=s.flags.includes(value)?s.flags.filter(f=>f!==value):[...s.flags,value];message=({phone:'A real security pop-up does not tell you to call a number.',timer:'A countdown pressures you to hurry. It is not a trusted system deadline.',pressure:'“Don’t close” tries to keep you in the scam. Use the browser or operating system’s own controls.'})[value];}
          else if(action==='close'){if(!FLAGS.every(f=>s.flags.includes(f)))message='First identify the three red flags in this training page, then close the stuck browser.';else{s.closed=true;message='The fictional browser is closed. Reopen without restoring the suspicious tab, then use your own security app.';}}
          else if(action==='scan'){if(s.closed){s.scanned=true;message='Good choice. Open your trusted security app independently, update it, and run a scan. No scan runs on your real device here.';}else message='First close the stuck scam page using your browser or operating system’s controls.';}
          else if(action==='call')message='Do not call the page’s number or install remote-access software. The warning is not a diagnosis.';
        } else if(kind==='messages') {
          if(action==='first'&&['stop','reply'].includes(value)){
            s.stopped=value==='stop';
            message=s.stopped?'You do not owe an unexpected sender a reply. A real wrong number is possible; leaving it unanswered avoids starting an unwanted conversation.':'A polite reply alone does not mean your phone is hacked. You can still stop engaging. There is no need to correct an unexpected sender.';
          } else if(action==='pitch'&&['money','hobby'].includes(value)){
            s.pitch=value==='money';
            message=s.pitch?'Yes: the high-return guarantee and request to send crypto turn this into a financial pitch. Friendly chats and screenshots do not independently verify it.':'Mentioning a hobby does not establish fraud by itself. Look for the promise of profits and the request to send money.';
          } else if(action==='report'&&['block','deposit'].includes(value)){
            s.reported=value==='block';
            message=s.reported?'Use the app’s own block and report-junk tools. If you paid, preserve relevant records and contact your payment provider promptly. This practice does not submit a report.':'A small payout can be bait for a bigger deposit. Do not send money to test a stranger’s offer. Stop engaging and use the app’s reporting tools.';
          }
        } else if(kind==='freeze') {
          if(action==='plan'&&PLAN.includes(value)){
            if(s.plan.includes(value))message='That step is already in your plan.';
            else if(value===PLAN[s.plan.length]){s.plan.push(value);message=({freeze:'Start with free freezes at Equifax, Experian, and TransUnion. Each request is separate.',passwords:'Next, replace exposed or reused passwords. In real life, do this promptly alongside freeze requests; there is no need to wait.',reports:'Then review reports at AnnualCreditReport.com and look for accounts you do not recognize.'})[value];}
            else message=value==='passwords'?'Securing exposed accounts promptly is a good idea. This exercise builds a freeze → passwords → reports checklist; real actions can overlap. Start the practice plan with all three freezes.':'Reports are useful, but checking them does not restrict new report access. Begin this practice plan with freezes at all three bureaus.';
          } else if(action==='bureau'&&BUREAUS.includes(value)) {
            if(s.plan.length<3)message='Build your three-step plan first.';
            else{s.bureaus=s.bureaus.includes(value)?s.bureaus.filter(b=>b!==value):[...s.bureaus,value];s.tested=false;message=`${value} is ${s.bureaus.includes(value)?'frozen':'unfrozen'} in this simulation only. Each bureau needs its own request.`;}
          } else if(action==='lender') {
            if(!BUREAUS.every(b=>s.bureaus.includes(b)))message='Some reports are not frozen yet. A lender may use a different bureau. Finish all three simulated requests.';
            else{s.tested=true;message='Application not approved in this example: the lender needs a report it cannot access while frozen. A freeze does not block existing-account misuse or all identity theft.';}
          }
        }
      }
    };
  }
  const button=(action,value,label,pressed,extra='')=>`<button type="button" data-sl-action="${escape(action)}" data-sl-value="${escape(value)}"${typeof pressed==='boolean'?` aria-pressed="${pressed}"`:''} ${extra}>${label}</button>`;
  const goalsHtml=lab=>`<ul class="sl-goals" aria-label="Practice goals">${lab.goals().map(([done,label])=>`<li class="${done?'is-done':''}"><span aria-hidden="true">${done?'✓':'○'}</span> ${label}<span class="sr-only">: ${done?'done':'not yet'}</span></li>`).join('')}</ul>`;
  function mapHtml(s,i) {
    const routes=['M40 84 L40 30 L160 30 L160 84 Z','M40 84 L40 52 L130 52 L130 108 L40 108 Z','M40 84 L70 84 L70 24 L182 24 L182 116 L40 116 Z','M40 84 L40 14 L100 14 L100 108 L40 108 Z'];
    return `<figure class="sl-map"><svg viewBox="0 0 220 140" role="img" aria-label="Run ${i+1}: ${s.hidden?'start and end hidden; nearby route still visible':'route starts and ends at the same house'}"><rect width="220" height="140" fill="#eaf0e2"/><path d="M0 24H220 M0 54H220 M0 84H220 M0 114H220 M40 0V140 M70 0V140 M100 0V140 M130 0V140 M160 0V140 M190 0V140" stroke="#fff" stroke-width="7"/><path d="${routes[i]}" fill="none" stroke="#32775c" stroke-width="4" stroke-linejoin="round"/>${s.hidden?'<circle cx="40" cy="84" r="31" fill="#eaf0e2"/><circle cx="40" cy="84" r="31" fill="none" stroke="#628565" stroke-dasharray="4 4"/><text x="40" y="88" text-anchor="middle" fill="#345b46" font-size="10">hidden</text>':'<path d="M30 82L40 73L50 82V94H30Z" fill="#b86b3e" stroke="#fff" stroke-width="2"/><circle cx="40" cy="84" r="19" fill="none" stroke="#b86b3e" stroke-width="2"/>'}</svg><figcaption>Run ${i+1} · 6:00 AM${s.hidden?' · endpoints hidden':' · same home'}</figcaption></figure>`;
  }
  function bodyHtml(lab) {
    const s=lab.snapshot(), b=button;
    if(lab.kind==='location')return `<div class="sl-profile"><div class="sl-bar"><strong>Jordan’s run journal</strong><span>${s.followers?'Followers only':'Public profile'}</span></div><p class="sl-routine">Morning miles · <strong>6:00 AM daily</strong></p><div class="sl-map-grid">${[0,1,2,3].map(i=>mapHtml(s,i)).join('')}</div><p class="sl-note">Fictional neighborhood. ${s.followers?'Followers can still view the shared route.':'This is what anyone could see.'}</p></div><fieldset><legend>Choose the two privacy settings.</legend><div class="sl-choices">${b('endpoints','','Hide start/end',s.hidden)}${b('followers','','Followers only',s.followers)}${b('photo','','Change profile photo')}</div></fieldset><fieldset><legend>Which detail reveals a routine?</legend><div class="sl-choices">${b('routine','distance','Four different distances')}${b('routine','time','6:00 AM daily',s.routine)}${b('routine','shoes','A different shoe color')}</div></fieldset>${lab.complete ? goalsHtml(lab) : ''}<details class="sl-hint"><summary>What gives the strongest map privacy?</summary><p>Hide the entire map. Privacy zones can still leave clues. Also review older uploads, approve followers thoughtfully, and post after you are home.</p></details>`;
    if(lab.kind==='router')return `${goalsHtml(lab)}<div class="sl-device"><div class="sl-bar"><strong>Home router · Settings</strong><span>Simulation</span></div><div class="sl-setting"><div><strong>Router admin password</strong><small>Opens the settings panel</small><code>${s.admin?'Unique practice password set':'admin'}</code></div>${b('admin','',s.admin?'Restore default':'Replace default',s.admin)}</div><div class="sl-setting"><div><strong>Automatic firmware updates</strong><small>Security fixes for the router itself</small></div>${b('updates','',s.updates?'On':'Off',s.updates)}</div><fieldset><legend>Wi-Fi security · WPA3 supported</legend><div class="sl-choices">${b('security','wpa2','WPA2-AES',s.security==='wpa2')}${b('security','wpa3','WPA3-Personal',s.security==='wpa3')}${b('security','wep','WEP',s.security==='wep')}</div></fieldset><div class="sl-setting"><div><strong>Wi-Fi password</strong><small>Lets devices join · already long and unique</small></div><span>••••••••••••••••</span></div><div class="sl-setting"><strong>Remote administration</strong><span>Off ✓</span></div></div><p class="sl-note">No real passwords needed. WPA2-AES is a fallback if your equipment does not support WPA3. Replace a router when security updates end.</p>`;
    if(lab.kind==='charging')return `${goalsHtml(lab)}<div class="sl-airport"><div class="sl-bar"><strong>Gate B12</strong><span>Battery 8%</span></div><fieldset><legend>1. How will you charge?</legend><div class="sl-options">${b('supply','kiosk','<strong>Kiosk USB cable</strong><small>An unfamiliar USB connection</small>',s.supply==='kiosk')}${b('supply','wall','<strong>My charger + wall outlet</strong><small>Power from my own adapter</small>',s.supply==='wall')}${b('supply','bank','<strong>My power bank</strong><small>My own portable power source</small>',s.supply==='bank')}</div></fieldset></div><div class="sl-phone"><p class="sl-note">2. Separate practice: a public USB port asks…</p><h4>Trust This Computer?</h4><p>Allow this connected computer to access content on your phone?</p><div class="sl-choices">${b('trust','decline','Don’t Trust',s.declined)}${b('trust','allow','Trust',false)}</div><p class="sl-power">${s.declined?'Power without data permission · choose another supply if needed':'You only need power. Data access is a separate choice.'}</p></div><p class="sl-note">Android wording may be “Allow access?” or “Charge only.” An unexpected prompt does not prove a compromise.</p>`;
    if(lab.kind==='alerts')return `${goalsHtml(lab)}${s.closed?'<div class="sl-closed"><span aria-hidden="true">✓</span><h4>Fictional browser closed.</h4><p>Reopen without restoring the suspicious tab.</p></div>':`<div class="sl-scam"><div class="sl-bar"><strong>TRAINING PAGE · NOT A REAL WARNING</strong></div><h4>VIRUS DETECTED</h4><p>This page claims your computer needs urgent help.</p><div class="sl-red-flags">${b('flag','phone','<strong>Call (555) 010-0147</strong><small>“Support can fix it now”</small>',s.flags.includes('phone'))}${b('flag','timer','<strong>00:59 remaining</strong><small>A fixed, fictional countdown</small>',s.flags.includes('timer'))}${b('flag','pressure','<strong>Don’t close this window</strong><small>“Stay here until we help”</small>',s.flags.includes('pressure'))}</div><p class="sl-note">Select all three clues. There is no real timer, alarm, or callable number.</p></div>`}<fieldset><legend>${s.closed?'Next, choose a trusted route.':'The fictional browser is stuck. What now?'}</legend><div class="sl-choices">${s.closed?b('scan','','Open my own security app',s.scanned):b('close','','Simulate force-quitting browser')}${s.closed?'':b('call','','Call the page’s number')}</div></fieldset><p class="sl-note">A real force-quit may lose unsaved browser work. This simulation only changes the training panel.</p>`;
    if(lab.kind==='messages')return `${goalsHtml(lab)}<div class="sl-device"><div class="sl-bar"><strong>Fictional conversation</strong><span>Several days, shown together</span></div><div class="sl-setting"><div><small>First message · Unknown sender</small><p>“Hi Maya! Are we still meeting for our run?”</p></div></div><div class="sl-setting"><div><small>Later · If the conversation continues</small><p>“Sorry, wrong number. You seem nice! Do you run too?”</p></div></div><div class="sl-setting"><div><small>The request changes</small><p>“My uncle made a fortune trading crypto. He guarantees big returns. Send a deposit to his platform and I’ll show you how.”</p></div></div></div><fieldset><legend>1. What would you do with the first unexpected text?</legend><div class="sl-choices">${b('first','stop','Leave it unanswered',s.stopped)}${b('first','reply','Reply to correct the sender',false)}</div></fieldset><fieldset><legend>2. Which detail changes the conversation into a pitch?</legend><div class="sl-choices">${b('pitch','hobby','The sender mentions running',false)}${b('pitch','money','Guaranteed returns + a crypto deposit',s.pitch)}</div></fieldset><fieldset><legend>3. What would you do about this suspicious contact?</legend><div class="sl-choices">${b('report','block','Block and report in the app',s.reported)}${b('report','deposit','Make a small test deposit',false)}</div></fieldset><p class="sl-note">This example shows a possible escalation, not a real conversation or investment. Your choices do not send messages, money, or reports.</p>`;
    const labels={freeze:'Freeze at all 3 bureaus',passwords:'Change reused passwords',reports:'Check free credit reports'};
    return `${goalsHtml(lab)}<div class="sl-letter"><p class="eyebrow">FICTIONAL NOTICE</p><h4>Notice of Data Breach</h4><p>Information exposed: Social Security numbers.</p><p>Exposure creates a risk of misuse. It does not prove someone has opened an account.</p></div><fieldset><legend>1. Build the checklist: freeze → passwords → reports.</legend><div class="sl-choices">${['reports','freeze','passwords'].map(k=>b('plan',k,labels[k],s.plan.includes(k))).join('')}</div><ol class="sl-plan">${s.plan.map(k=>`<li>${labels[k]}</li>`).join('')}</ol><p class="sl-note">This is a practice sequence. Secure exposed accounts promptly; you can do these tasks alongside each other.</p></fieldset>${s.plan.length===3?`<fieldset><legend>2. Simulate each free security-freeze request.</legend><div class="sl-bureaus">${BUREAUS.map(k=>b('bureau',k,`<strong>${k}</strong><small>${s.bureaus.includes(k)?'Frozen ✓':'Not frozen'}</small>`,s.bureaus.includes(k))).join('')}</div></fieldset><div class="sl-lender"><h4>3. A thief applies for new credit.</h4><p>This fictional lender requires access to a credit report.</p>${b('lender','','Run the lender check')}${s.tested?'<div class="sl-verdict"><strong>Application not approved.</strong><p>The required report is frozen. The lender cannot complete this example’s credit check.</p></div>':''}</div>`:''}<p class="sl-note">No request is submitted here. A freeze does not stop existing-account fraud, and you can temporarily lift it when you need credit.</p>`;
  }
  function mount() {
    if(typeof document==='undefined')return;
    function updateReleases(){
      document.querySelectorAll('[data-short-release]').forEach(note=>{
        const at=Date.parse(note.dataset.shortRelease);
        note.hidden=Number.isFinite(at)&&Date.now()>=at;
      });
    }
    updateReleases();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateReleases();});
    document.querySelectorAll('[data-safety-lab]').forEach(node=>{
      const kind=node.dataset.safetyLab;
      if(node.dataset.mounted || !own(TITLES,kind))return;
      const lab=createLab(kind);
      node.innerHTML=`<p class="eyebrow">PRACTICE · FICTIONAL SCENARIO</p><h3 id="safety-title">${TITLES[kind]}</h3><p class="sl-instructions">${({location:'Change the audience and map controls, then spot the schedule clue.',router:'Fix three settings. No real password or router access needed.',charging:'Choose how to charge, then handle an unexpected data-access prompt.',alerts:'Select the three red flags, then choose your next steps.',freeze:'Build a response plan and see what freezing all three reports changes.',messages:'Read the example, then choose how to handle the first text, the pitch, and the suspicious contact.'})[kind]}</p><div data-sl-body></div><p class="sl-feedback" role="status" aria-live="polite" tabindex="-1"></p><p class="sl-complete" hidden>Practice complete. Answer the check-in below to save this lesson.</p>${button('reset','','Reset practice',undefined,'class="sl-reset"')}`;
      const body=node.querySelector('[data-sl-body]'),feedback=node.querySelector('.sl-feedback'),complete=node.querySelector('.sl-complete');
      function render(){body.innerHTML=bodyHtml(lab);feedback.textContent=lab.message;complete.hidden=!lab.complete;}
      node.addEventListener('click',event=>{
        const target=event.target.closest('[data-sl-action]');
        if(!target || !node.contains(target))return;
        const action=target.dataset.slAction,value=target.dataset.slValue;
        lab.dispatch(action,value);render();
        const replacement=[...node.querySelectorAll('[data-sl-action]')].find(b=>b.dataset.slAction===action && b.dataset.slValue===value);
        (replacement || feedback).focus({preventScroll:true});
      });
      node.dataset.mounted='true';render();
    });
  }
  return {createLab,mount};
});
