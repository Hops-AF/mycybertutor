/* Region-aware GA4. Never pass saved progress, user input, or arbitrary URLs. */
window.MYCT_ANALYTICS = (() => {
  'use strict';
  const D=window.MYCT_DATA, ID=window.MYCT_ANALYTICS_CONFIG?.measurementId||'';
  const KEY='mycybertutor.analytics-consent.v1';
  const HOSTS=window.MYCT_ANALYTICS_CONFIG?.hosts;
  // Owner QA stays excluded across pages on this browser; ?internal=off restores collection.
  let excluded=false;
  try {
    const command=new URLSearchParams(location.search).get('internal');
    if(command==='on'||command==='1')localStorage.setItem('myct:internal','1');
    if(command==='off'||command==='0')localStorage.removeItem('myct:internal');
    excluded=localStorage.getItem('myct:internal')==='1';
  } catch(_) { excluded=/[?&]internal=(on|1)(?:&|$)/.test(location.search); }
  const configured=!excluded&&/^G-[A-Z0-9]+$/.test(ID)&&Array.isArray(HOSTS)&&HOSTS.includes(location.hostname);
  let choice=null,loaded=false,panel=null,automatic=false,policyResolved=false;
  const privacySignal=globalThis.navigator?.globalPrivacyControl===true||globalThis.navigator?.doNotTrack==='1';
  const permitted=()=>!privacySignal&&(choice==='granted'||(choice===null&&automatic));
  const seen=new Set(),lessons=new Map(D.lessons.map(l=>[l.id,l])),paths=new Set(D.paths.map(p=>p.id));
  const exercises=new Set(Object.values(D.exercises||{}).flat().map(e=>e.id));
  const beginnerCompletions = new Map([
    ['essentials-3', 'beginner_phishing_complete'],
    ['essentials-2', 'beginner_mfa_complete'],
    ['essentials-8', 'beginner_recovery_complete']
  ]);
  const beginnerLesson = location.search && new URLSearchParams(location.search).get('route') === 'beginner'
    ? document.body.dataset.lesson : null;
  const schemas={challenge_start:['challenge_id','entry_point'],challenge_complete:['challenge_id','entry_point'],challenge_lesson_open:['challenge_id','entry_point'],learning_return:[],lesson_start:['lesson_id'],lesson_complete:['lesson_id'],track_view:['track_id'],track_lessons_complete:['track_id'],quiz_start:['quiz_mode'],quiz_complete:['quiz_mode'],exercise_start:['exercise_id'],exercise_complete:['exercise_id'],share_card_download:['card_type','card_format'],share_image_open:['card_type','card_format'],share_image_return:['card_type','card_format'],share_image_cancel:['card_type','card_format'],share_image_error:['card_type','card_format'],share_caption_copy:[],share_link_open:['platform']};
  const valid=(k,v)=>k==='challenge_id'?['fake-store','signal-run','data-rescue','soc-shift','packet-journey','fake-recruiter','code-chat','firewall-lockout','leaky-bucket','persistence-hunt','permission-denied'].includes(v):k==='entry_point'?['site','reel','return'].includes(v):k==='lesson_id'?lessons.has(v):k==='track_id'?paths.has(v):k==='exercise_id'?exercises.has(v):k==='quiz_mode'?['quiz','quick','review','assessment'].includes(v):k==='card_type'?['lesson','career','progress'].includes(v):k==='card_format'?['square','story'].includes(v):k==='platform'?['linkedin','facebook','x','whatsapp','sms','native'].includes(v):false;
  function clean(name,params={}){if(!Object.hasOwn(schemas,name))return null;const result={};for(const k of schemas[name]){if(!valid(k,params[k]))return null;result[k]=params[k];}if(result.lesson_id)result.track_id=lessons.get(result.lesson_id).path;return result;}
  function read(){try{const c=JSON.parse(localStorage.getItem(KEY));return c&&['granted','denied'].includes(c.value)&&Number.isFinite(c.at)&&Date.now()-c.at>=0&&(c.value==='denied'||Date.now()-c.at<180*864e5)?c.value:null;}catch(_){return null;}}
  choice=read();
  function gtag(){window.dataLayer.push(arguments);}
  function context(){const route=location.pathname;const known=route==='/'||route==='/index.html'||['/shorts/','/games/','/challenges/','/games/signal-run/','/games/data-rescue/','/games/soc-shift/','/games/packet-journey/','/games/firewall-lockout/','/games/leaky-bucket/','/games/persistence-hunt/','/games/permission-denied/','/challenges/fake-recruiter/','/challenges/code-chat/'].includes(route)||D.lessons.some(l=>l.url===route)||D.paths.some(p=>p.career&&`/careers/${p.slug}/`===route);let ref='';try{ref=new URL(document.referrer).origin+'/';}catch(_){}return {page_location:location.origin+(known?route:'/'),page_referrer:ref,page_title:known?document.title:'MyCyberTutor'};}
  function track(name,params={}) {
    if (!configured || !permitted() || !loaded) return false;
    const safe=clean(name,params);if(!safe)return false;
    const key=name+JSON.stringify(safe);
    if(['lesson_start','track_view'].includes(name)){if(seen.has(key))return false;seen.add(key);}
    const page = context();
    gtag('event',name,{...safe,...page});
    if (name === 'lesson_complete' && safe.lesson_id === beginnerLesson) {
      const event = beginnerCompletions.get(beginnerLesson);
      if (event) gtag('event', event, page);
    }
    return true;
  }
  const arrivalProgress = (() => {
    try {
      const progress = JSON.parse(localStorage.getItem('mycybertutor.progress.v1'));
      return progress?.version === 1 ? progress : null;
    } catch (_) { return null; }
  })();
  const completedAtArrival = Array.isArray(arrivalProgress?.completed) ? arrivalProgress.completed : [];
  const returningAtArrival = arrivalProgress && (
    lessons.has(arrivalProgress.lastLesson) || completedAtArrival.some(id=>lessons.has(id)) ||
    ['fake-store','signal-run','data-rescue','soc-shift','packet-journey','code-chat','firewall-lockout','leaky-bucket','persistence-hunt','permission-denied']
      .some(id=>['started','complete'].includes(arrivalProgress.missions?.[id]))
  );
  function pageEvents() {
    if (returningAtArrival) track('learning_return');
    if (beginnerLesson === 'essentials-3' && !completedAtArrival.includes(beginnerLesson)) {
      gtag('event', 'beginner_route_start', context());
    }
    if (document.body.dataset.lesson) track('lesson_start',{lesson_id:document.body.dataset.lesson});
    if (document.body.dataset.career) track('track_view',{track_id:document.body.dataset.career});
  }
  function enable(){if(!configured||loaded||!permitted())return;loaded=true;window['ga-disable-'+ID]=false;window.dataLayer=window.dataLayer||[];
    gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('js',new Date());
    gtag('config',ID,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,cookie_prefix:'myct',cookie_domain:location.hostname,cookie_expires:180*86400,...context()});
    const s=document.createElement('script');s.async=true;s.id='myct-google-tag';s.src='https://www.googletagmanager.com/gtag/js?id='+ID;s.referrerPolicy='origin';document.head.append(s);
    gtag('event','page_view',context());pageEvents();
  }
  function clearCookies(){for(const entry of document.cookie.split(';')){const name=entry.trim().split('=')[0];if(!name.startsWith('myct_ga'))continue;for(const domain of ['',location.hostname,'.'+location.hostname])document.cookie=`${name}=; Max-Age=0; path=/;${domain?' domain='+domain+';':''} SameSite=Lax`;}}
  function choose(value){if(!['granted','denied'].includes(value))return;const wasLoaded=loaded;choice=value;try{localStorage.setItem(KEY,JSON.stringify({value,at:Date.now()}));}catch(_){}updateSettings();if(value==='granted')enable();else{window['ga-disable-'+ID]=true;clearCookies();if(wasLoaded){gtag('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});location.reload();}}}
  function updateSettings(){
    if(!panel)return;
    const on=configured&&permitted();
    panel.querySelector('#analytics-current').textContent=!configured?'Off':privacySignal?'Off · browser privacy setting':on?'On':policyResolved?'Off':'Checking…';
    panel.querySelector('#analytics-default').textContent=configured?'Starts on in the U.S. with no saved choice.':'Usage analytics is disabled for this installation.';
    const toggle=panel.querySelector('#analytics-toggle');
    toggle.setAttribute('aria-checked',String(on));toggle.disabled=!configured||privacySignal;
    toggle.dataset.analyticsChoice=on?'denied':'granted';
  }
  function mountSettings(){
    const host=document.querySelector('[data-analytics-panel]') || document.querySelector('.site-footer');if(!host)return;
    panel=document.createElement('section');panel.id='analytics-footer';panel.setAttribute('aria-label','Analytics preferences');
    panel.innerHTML='<div class="analytics-footer-copy"><strong>Usage analytics</strong><p id="analytics-default"></p></div><div class="analytics-footer-controls"><span id="analytics-current" aria-live="polite"></span><button id="analytics-toggle" class="analytics-toggle" role="switch" aria-label="Usage analytics" aria-describedby="analytics-default" aria-checked="false"><span></span></button><a class="inline-link" href="/privacy/">Privacy details</a></div>';
    host.append(panel);
    updateSettings();
  }
  function settings(){panel?.scrollIntoView({block:'nearest'});panel?.querySelector('#analytics-toggle').focus();}
  document.addEventListener('click',e=>{const link=e.target.closest('a.share-destination');if(link)track('share_link_open',{platform:link.id.replace('share-','')});const b=e.target.closest('[data-analytics-choice]');if(b&&configured)choose(b.dataset.analyticsChoice);if(e.target.closest('[data-analytics-settings]'))settings();});
  window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){choice=read();if(loaded&&!permitted()){window['ga-disable-'+ID]=true;clearCookies();location.reload();}else if(permitted()){enable();}updateSettings();}});
  async function resolvePolicy(){
    try {
      const response=await fetch('/api/analytics-policy',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(3000)});
      if(!response.ok)throw new Error('Policy unavailable');
      const policy=await response.json();
      automatic=policy.version===1&&policy.mode==='us-opt-out';
    } catch(_) {automatic=false;}
    policyResolved=true;
    updateSettings();
    // Recheck current choice after awaiting the request; a late response cannot override a decline.
    if(permitted()){enable();}
  }
  if(configured){
    if(privacySignal){window['ga-disable-'+ID]=true;clearCookies();policyResolved=true;}
    else if(choice==='granted'){policyResolved=true;enable();}
    else if(choice==='denied'){policyResolved=true;}
    else resolvePolicy();
  }
  mountSettings();
  return Object.freeze({track,clean,settings});
})();
