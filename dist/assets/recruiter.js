(()=>{
 'use strict';
 const C=window.MYCT_RECRUITER,root=document.querySelector('#recruiter-challenge');
 if(!C||!root)return;
 const progress=window.MYCT_MISSIONS;
 let run,started,saved;
 function restore() {
  run=progress.resumeChallenge(C.ID,C.fresh());
  started=run.stage!==C.fresh().stage;
  saved=run.stage==='complete';
  render(null,true);
 }
 const source=new URLSearchParams(location.search).get('utm_source');
 const entry=['youtube','x'].includes(source)?'reel':'site';
 const track=name=>window.MYCT_ANALYTICS?.track(name,{challenge_id:C.ID,entry_point:entry});
 const button=(action,label,primary=false)=>`<button class="button ${primary?'primary':'secondary'}" data-recruiter="${action}">${label}</button>`;
 const heading=text=>`<h2 id="challenge-heading" tabindex="-1">${text}</h2>`;
 function render(focus=null,initial=false){
  const s=run;const stage=['offer','pause'].includes(s.stage)?1:s.stage==='inspect'?2:3;
  document.querySelectorAll('[data-step]').forEach(el=>{const n=Number(el.dataset.step);el.classList.toggle('is-current',n===stage);el.classList.toggle('is-done',n<stage||s.stage==='complete');if(n===stage)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});
  let body='';
  if(s.stage==='offer')body=`${heading('Leo got the job. Or did he?')}<p class="challenge-lead">Help him check this offer before he sends money or personal information.</p><div class="challenge-actions">${button('inspect','Inspect the offer',true)}${button('accept','Accept and see what happens')}</div><div class="offer-document"><div class="offer-label">FICTIONAL MESSAGE · CEDARLINE CAREERS</div><p class="sender-line"><span>From</span> hiring@cedarline-careers.example</p><h3>Welcome aboard, Leo!</h3><p>You’re hired as a remote support associate. No interview needed.</p><div class="fee-request"><strong>$300 onboarding fee</strong><p>Send payment to unlock your start date. Refundable with your first paycheck.</p></div><p class="deadline">Please pay within 10 minutes to keep your place.</p></div>`;
  if(s.stage==='pause')body=`${heading('One more step… a payment?')}<div class="offer-document"><div class="offer-label">SIMULATED RECRUITER REPLY</div><h3>“Great! Send $300 now to reserve your start date.”</h3><p>They want Leo’s money before he can ask questions.</p></div><div class="sam-note"><strong>Sam’s take</strong><p>“They’re hiring you. Why are you paying them?”</p></div><p>Nothing was sent. You can pause, check the evidence, and try again.</p><div class="challenge-actions">${button('inspect','Pause and inspect',true)}</div>`;
  if(s.stage==='inspect')body=`${heading('Three clues. Take a closer look.')}<p class="challenge-lead">Open each clue. Then decide where you would verify the offer.</p><div class="evidence-grid">${Object.entries(C.clues).map(([key,c])=>`<button class="evidence-card ${s.clues.includes(key)?'reviewed':''}" data-recruiter="${key}" aria-pressed="${s.clues.includes(key)}"><span class="evidence-label">${s.clues.includes(key)?'✓ Reviewed':'Inspect clue'}</span><strong>${c.title}</strong><span class="evidence-value">${c.value}</span>${s.notice===key?`<span class="evidence-explanation">${c.why}</span>`:''}</button>`).join('')}</div><p class="clue-count" role="status">${s.clues.length} of 3 clues reviewed</p><div class="challenge-actions"><button class="button primary" data-recruiter="decide" ${s.clues.length<3?'disabled':''}>Choose how to verify</button></div>`;
  if(s.stage==='verify')body=`${heading('Who can actually verify this offer?')}<p class="challenge-lead">You found an unfamiliar domain, a fee to start work, and pressure to pay immediately.</p><div class="verification-options">${button('reply','Reply to the recruiter: “Are you real?”')}${button('official','Find the real company’s website and contact hiring staff independently')}${button('pay','Pay the refundable fee to hold the job')}</div>${s.notice?`<div class="decision-feedback" role="status">${s.notice}</div>`:''}<p class="small-note">All choices are simulated. No messages or payments are sent.</p>`;
  if(s.stage==='complete')body=`<p class="eyebrow">CHALLENGE COMPLETE</p>${heading('You checked the offer. And kept your money.')}<div class="mission-result"><strong>Verify the offer through a route you trust.</strong><p>Use contact information you find independently on the company’s real website. Ask hiring staff to confirm the recruiter and role before sharing sensitive details. Don’t pay for the promise of a job.</p></div><p class="save-note">${saved?'Completed. Saved with your learning progress in this browser.':'Completed for this session. Browser storage is unavailable or your existing record could not be safely updated.'}</p><h3>Turn that instinct into a skill.</h3><p>Practice spotting phishing, then explore the work a security analyst does.</p><div class="challenge-actions"><a class="button primary" data-next-lesson href="/lessons/recognize-and-avoid-phishing/">Learn why the clues matter</a><a class="button secondary" href="/careers/soc-analyst/">Explore the SOC Analyst track</a></div><div class="challenge-actions secondary-actions">${button('share','Challenge a friend')}${button('restart','Try another decision')}</div><p id="share-status" role="status"></p><textarea id="share-copy" aria-label="Challenge invitation to copy" readonly hidden></textarea><p class="small-note">This practice activity is not a certification or job-placement promise.</p>`;
  root.innerHTML=body;
  const feedback=root.querySelector('[role="status"].chat-feedback,[role="status"].decision-feedback');
  const chosen=focus?root.querySelector('[data-recruiter="'+focus+'"]'):null;
  if (feedback && chosen) {
    chosen.after(feedback);
    chosen.setAttribute('aria-describedby','choice-feedback');
    feedback.id='choice-feedback';
  }
  if(!initial){const target=focus?root.querySelector(`[data-recruiter="${focus}"]`):root.querySelector('h2');target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest',behavior:'instant'});}
  if (feedback && chosen) feedback.scrollIntoView({block:'nearest',behavior:'instant'});
 }
 async function share(){
  if(run.stage!=='complete')return;
  const title='Could you spot the fake recruiter?',text='I checked the offer before paying. Try MyCyberTutor’s free one-minute recruiter challenge.',url='https://mycybertutor.com/challenges/fake-recruiter/';
  const status=root.querySelector('#share-status');
  if(navigator.share)try{await navigator.share({title,text,url});status.textContent='Share menu closed.';return;}catch(e){if(e.name==='AbortError')return;}
  try{await navigator.clipboard.writeText(text+' '+url);status.textContent='Invitation copied. Paste it into a text message or social post.';}catch(_){const field=root.querySelector('#share-copy');field.hidden=false;field.value=text+' '+url;field.focus();field.select();status.textContent='Copy the invitation below.';}
 }
 root.addEventListener('click',e=>{
  if(e.target.closest('[data-next-lesson]')){if(run.stage==='complete')track('challenge_lesson_open');return;}
  const b=e.target.closest('[data-recruiter]');if(!b)return;
  const action=b.dataset.recruiter;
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
