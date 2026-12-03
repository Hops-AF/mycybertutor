(()=>{
 'use strict';
 const C=window.MYCT_CODE_CHAT,root=document.querySelector('#code-chat');if(!C||!root)return;
 const progress=window.MYCT_MISSIONS;
 let run,started,saved;
 function restore() {
  run=progress.resumeChallenge(C.ID,C.fresh());
  started=run.stage!==C.fresh().stage;
  saved=run.stage==='complete';
  render(null,true);
 }
 const fromBeginnerRoute=new URLSearchParams(location.search).get('from')==='beginner-route';
 const source=new URLSearchParams(location.search).get('utm_source'),entry=['youtube','x'].includes(source)?'reel':'site';
 const track=name=>window.MYCT_ANALYTICS?.track(name,{challenge_id:C.ID,entry_point:entry});
 const button=(action,label,primary=false)=>`<button class="button ${primary?'primary':'secondary'}" data-chat="${action}">${label}</button>`;
 const heading=text=>`<h2 id="chat-heading" tabindex="-1">${text}</h2>`;
 const chat=(sent=false,reviewed=false)=>`<div class="chat-phone" aria-label="Fictional conversation"><div class="chat-person"><span class="chat-avatar" aria-hidden="true">S</span><div><strong>Sam</strong><span>Circle messages · Fictional app</span></div></div><div class="chat-thread"><p class="chat-time">TODAY · 9:05 AM</p><p class="chat-bubble">Hey! I accidentally sent a code to your phone.</p><p class="chat-bubble">Can you send it over?</p>${sent?'<p class="chat-bubble outgoing">481263</p><p class="chat-event">Simulated code shared</p>':reviewed?'<div class="code-notification"><span>SECURITY TEXT CHECKED</span><strong>This is Leo’s sign-in code.</strong></div>':'<button class="code-notification" data-chat="inspect"><span>NEW SECURITY TEXT</span><strong>Your Circle sign-in code…</strong><span>Read the message</span></button>'}</div></div>`;
 const security=()=>`<div class="security-message"><p class="eyebrow">CIRCLE · FICTIONAL SECURITY TEXT</p><strong>Sign-in for Leo</strong><p>Your sign-in code is:</p><div class="demo-code" aria-label="Fictional code 481263">481263</div><p class="code-warning">Do not share this code with anyone.</p><p>Leo did not start a sign-in.</p></div>`;
 function standaloneNextSteps(){
  return `<h3>Learn how accounts stay protected.</h3><div class="chat-actions next-learning"><a class="button primary" data-next-lesson href="/lessons/passwords-and-multifactor-authentication/">Explore passwords and MFA</a><a class="button secondary" href="/careers/identity-access-management/">Explore the Identity &amp; Access track</a></div><div class="chat-actions next-learning">${button('share','Challenge a friend')}${button('restart','Try a different decision')}</div><p id="chat-share-status" role="status"></p><textarea id="chat-share-copy" aria-label="Challenge invitation to copy" readonly hidden></textarea>`;
 }
 function render(focus=null,initial=false){
  const s=run;const n=['request','sent'].includes(s.stage)?1:s.stage==='inspect'?2:3;
  document.querySelectorAll('[data-step]').forEach(el=>{const v=Number(el.dataset.step);el.classList.toggle('is-current',v===n);el.classList.toggle('is-done',v<n||s.stage==='complete');if(v===n)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});
  let body='';
  if(s.stage==='request')body=`${heading('Sam needs a favor. Would you send it?')}<p class="chat-lead">Help Leo decide what to do with a six-digit code.</p><div class="chat-layout">${chat()}<div class="chat-decision"><p class="eyebrow">YOUR FIRST MOVE</p><h3>A familiar name. An unexpected request.</h3><p>The message appears in Sam’s chat. Leo wants to help.</p><div class="chat-actions">${button('inspect','Read the code message',true)}${button('send','Send the code in this simulation')}</div><p class="chat-note">No real accounts, codes, calls, or messages. You can rewind any decision.</p></div></div>`;
  if(s.stage==='sent')body=`${heading('That code could let someone into Leo’s account.')}<div class="chat-layout">${chat(true)}<div class="chat-decision"><div class="chat-consequence"><strong>The request was a trap.</strong><p>Someone using Sam’s account started a sign-in to Leo’s. Sharing his login code could help them get in.</p></div><p>Nothing was actually sent. This is your chance to pause and look closer.</p><div class="chat-actions">${button('inspect','Rewind and read the code message',true)}</div><p class="chat-note">If you already shared a real login code, use the service’s official app or website immediately to secure or recover the account and review signed-in sessions.</p></div></div>`;
  if(s.stage==='inspect')body=`${heading('Read what the code is actually for.')}<p class="chat-lead">Sam’s chat tells one story. The security text tells you whose sign-in is being attempted.</p><div class="chat-layout">${security()}<div class="chat-decision"><p class="eyebrow">FOLLOW THE EVIDENCE</p><h3>Whose account does this code open?</h3><div class="chat-actions">${button('sam','Sam’s account')}${button('leo','Leo’s account')}</div>${s.notice?`<div class="chat-feedback" role="status">${s.notice}</div>`:''}<p class="chat-note">A login code is a secret. Receiving one does not mean you should forward it.</p></div></div>`;
  if(s.stage==='verify')body=`${heading('Check with the real Sam.')}<p class="chat-lead">You spotted that it is Leo’s login code. Now choose a way to check who is asking.</p><div class="chat-layout">${chat(false,true)}<div class="chat-decision"><p class="eyebrow">CHOOSE A SEPARATE ROUTE</p><div class="chat-actions">${button('same-chat','Ask “Is this really you?” in the same chat')}${button('saved-number','Call Sam using her number already saved in Contacts')}${button('new-number','Call the new number sent in this chat')}</div>${s.notice?`<div class="chat-feedback" role="status">${s.notice}</div>`:''}</div></div>`;
  if(s.stage==='call')body=`${heading('“That’s my face. That’s not me.”')}<div class="sam-call"><div class="chat-avatar" aria-hidden="true">S</div><p class="eyebrow">SIMULATED CALL · SAVED CONTACT</p><h3>Sam: “Leo, I didn’t send that.”</h3><p>In this story, someone else is using Sam’s messaging account. Her name and picture made the request look familiar.</p></div><p>You checked through a separate route. What should Leo do with his code?</p><div class="chat-actions">${button('protect','Keep it private and report the suspicious message',true)}</div>`;
  if(s.stage==='complete')body=`<p class="eyebrow">DAY 05 · CHALLENGE COMPLETE</p>${heading('You kept the code. And checked with your friend.')}<div class="chat-win"><strong>A familiar face does not verify a request.</strong><p>Keep login and recovery codes private. When an unexpected request arrives, speak in person or use a contact method you already trust.</p></div><p class="chat-note">${saved?'Completed. Saved with your learning progress in this browser.':'Completed for this session. Your existing progress could not be safely updated, or browser storage is unavailable.'}</p>${fromBeginnerRoute ? '<div class="chat-actions next-learning"><a class="button primary" href="/#progress">View my progress</a></div>' : standaloneNextSteps()}`;
  root.innerHTML=body;
  const feedback=root.querySelector('[role="status"].chat-feedback,[role="status"].decision-feedback');
  const chosen=focus?root.querySelector('[data-chat="'+focus+'"]'):null;
  if (feedback && chosen) {
    chosen.after(feedback);
    chosen.setAttribute('aria-describedby','choice-feedback');
    feedback.id='choice-feedback';
  }
  if(!initial){const target=focus?root.querySelector(`[data-chat="${focus}"]`):root.querySelector('h2');target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest',behavior:'instant'});}
  if (feedback && chosen) feedback.scrollIntoView({block:'nearest',behavior:'instant'});
 }
 async function share(){
  if(run.stage!=='complete')return;
  const title='Would you send it?',text='A friend asks for a login code. Would you send it? Try MyCyberTutor’s free one-minute challenge.',url='https://mycybertutor.com/challenges/code-chat/';
  const status=root.querySelector('#chat-share-status');
  if(navigator.share)try{await navigator.share({title,text,url});status.textContent='Share menu closed.';return;}catch(e){if(e.name==='AbortError')return;}
  try{await navigator.clipboard.writeText(text+' '+url);status.textContent='Invitation copied. Paste it into a message or social post.';}catch(_){const field=root.querySelector('#chat-share-copy');field.hidden=false;field.value=text+' '+url;field.focus();field.select();status.textContent='Copy the invitation below.';}
 }
 root.addEventListener('click',e=>{
  if(e.target.closest('[data-next-lesson]')){if(run.stage==='complete')track('challenge_lesson_open');return;}
  const b=e.target.closest('[data-chat]');if(!b)return;const action=b.dataset.chat;
  if(action==='share'){share();return;}
  if(action==='restart'){run=C.fresh();started=false;render();return;}
  const next=C.step(run,action);if(next===run)return;
  if(!started){started=true;track('challenge_start');}
  saved=progress.saveChallenge(C.ID,next,C.recordProgress);
  if(next.stage==='complete'&&run.stage!=='complete')track('challenge_complete');
  const same=next.stage===run.stage;run=next;render(same?action:null);
 });
 document.addEventListener('click',e=>{if(e.target.closest('[data-action="privacy"]')){const details=document.querySelector('#challenge-privacy');details.open=true;details.scrollIntoView({block:'nearest'});}});
 progress.observeChallenge(C.ID,restore);
 restore();
})();
