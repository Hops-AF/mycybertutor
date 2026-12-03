/* Fictional account protection bench. No passwords are entered or accounts contacted. */
(function (root, factory) {
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else{root.MYCT_IDENTITY_LAB=api;api.mount();}
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const METHODS=Object.freeze([
    Object.freeze({id:'none',label:'Password only',detail:'One knowledge factor',factors:1}),
    Object.freeze({id:'question',label:'Security question (legacy)',detail:'Knowledge again · not MFA',factors:1}),
    Object.freeze({id:'code',label:'Authenticator code',detail:'Adds possession of a device',factors:2}),
    Object.freeze({id:'key',label:'FIDO security key',detail:'Adds possession of a key',factors:2})
  ]);
  function signInResult(password,method){
    const option=METHODS.find(m=>m.id===method);
    if(!['shared','unique'].includes(password)||!option)return null;
    const passwordMatches=password==='shared';
    const accepted=passwordMatches&&method==='none';
    const outcome=!passwordMatches?'password-stopped':accepted?'accepted':method==='question'?'question-held':'factor-held';
    const title=!passwordMatches?'The Shop password does not open Email.':accepted?'One reused password reaches another account.':method==='question'?'An extra question. Still one factor type.':'The password alone is not enough.';
    const explanation=!passwordMatches?'Email has a different password. The stolen Shop password fails the first check. Unique passwords limit this kind of reuse across accounts; they do not prevent every attack.':accepted?'In this simplified test, the same password passes Email’s only sign-in check. A password manager can help you create and keep a long, unique password for each account.':method==='question'?'The attempt waits because the answer was not stolen in this scenario. But a password and an answer are both things you know. This is not multifactor authentication. Security questions can be weak or guessable and are not a recommended sign-in defense.':method==='code'?'The attempt waits for a code from the authenticator. The attacker in this test has only the Shop password. Codes can still be phished; do not share them or enter them into a site you did not verify.':'The attempt waits for the registered security key. The attacker in this test has only the Shop password. On a supported service, a FIDO security key binds its proof to the real site, helping resist phishing.';
    return {passwordMatches,accepted,outcome,factors:option.factors,mfa:option.factors===2,title,explanation,
      firstCheck:passwordMatches?'Password matches':'Wrong password',
      secondCheck:!passwordMatches?'Not reached':method==='none'?'No extra check':method==='question'?'Answer required':method==='code'?'Code required':'Key proof required'};
  }
  function createIdentityDemo(){
    let password='shared',method='none',result=null;
    const seen=new Set();
    return {
      setPassword(value){if(!['shared','unique'].includes(value))return false;if(value!==password){password=value;result=null;}return true;},
      setMethod(value){if(!METHODS.some(m=>m.id===value))return false;if(value!==method){method=value;result=null;}return true;},
      test(){result=signInResult(password,method);if(result.accepted)seen.add('reuse');if(!result.passwordMatches)seen.add('unique');if(result.outcome==='factor-held')seen.add('mfa');return this.snapshot();},
      checkpoint(){return {password,method,tested:result!==null,seen:[...seen]};},
      restore(saved){
        this.reset();
        if (!saved) return;
        this.setPassword(saved.password);
        this.setMethod(saved.method);
        for (const item of ['reuse','unique','mfa']) {
          if (Array.isArray(saved.seen) && saved.seen.includes(item)) seen.add(item);
        }
        if (saved.tested === true) this.test();
      },
      reset(){password='shared';method='none';result=null;seen.clear();},
      snapshot(){return {password,method,result:result?{...result}:null,factors:METHODS.find(m=>m.id===method).factors,seen:[...seen]};}
    };
  }
  const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const glyph=kind=>`<svg viewBox="0 0 40 40" aria-hidden="true">${kind==='shop'?'<path d="M5 15h30v20H5zM3 15l5-10h24l5 10M14 35V23h12v12M3 15q5 8 10 0 7 8 14 0 5 8 10 0"/>':kind==='email'?'<rect x="3" y="7" width="34" height="27" rx="4"/><path d="m4 10 16 13 16-13M4 31l11-11m21 11L25 20"/>':kind==='key'?'<circle cx="13" cy="13" r="9"/><path d="m20 20 15 15m-5-5 5-5m-10 0 5-5"/>':'<rect x="10" y="2" width="20" height="36" rx="4"/><path d="M15 8h10M18 32h4M15 18h2m6 0h2M15 23h2m6 0h2"/>'}</svg>`;
  function gate(label,value,status,icon){return `<div class="vl-identity-gate ${status}"><span class="vl-identity-glyph">${glyph(icon)}</span><strong>${label}</strong><span>${value}</span></div>`;}
  let sequence=0;
  function mount(doc=typeof document==='undefined'?null:document){
    if(!doc)return;
    doc.querySelectorAll('[data-visual-lab="identity"]').forEach(el=>{
      if(el.dataset.visualReady)return;
      el.dataset.visualReady='true';
      const uid='vl-identity-'+(++sequence),lab=createIdentityDemo();
      el.setAttribute('aria-labelledby',uid+'-title');
      el.innerHTML=`<div class="vl-heading"><p class="eyebrow">VISUAL LAB · ACCOUNT PROTECTION</p><h3 id="${uid}-title">One leaked password. How far does it go?</h3><p>A fictional Shop breach exposes one password. Change Email’s defenses, including multifactor authentication (MFA), then test that stolen password against it.</p><p class="vl-note">Use the preset symbols below. Never enter a real password in this practice.</p></div>
        <div class="vl-identity-workbench"><div class="vl-reader-chrome"><span class="vl-window-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>Harbor accounts · simulated sign-in</span></div>
        <div class="vl-identity-accounts"><section class="vl-identity-account is-exposed"><div class="vl-identity-account-head">${glyph('shop')}<div><span class="vl-card-meta">SOURCE ACCOUNT</span><h4>Shop</h4></div><span class="vl-tag">PASSWORD EXPOSED</span></div><div class="vl-identity-secret"><span class="vl-identity-token">A</span><div><strong>Password A</strong><small>The only secret in this test</small></div></div></section><section class="vl-identity-account"><div class="vl-identity-account-head">${glyph('email')}<div><span class="vl-card-meta">ACCOUNT TO PROTECT</span><h4>Email</h4></div></div><div class="vl-identity-email-secret"></div></section></div>
        <div class="vl-identity-config"><fieldset><legend>1. Choose Email’s password</legend><div class="vl-identity-passwords">${[['shared','Same as Shop','Password A'],['unique','Unique to Email','Password B']].map(([value,label,hint])=>`<button type="button" data-identity-password="${value}" aria-pressed="${value==='shared'}"><strong>${label}</strong><small>${hint}</small></button>`).join('')}</div></fieldset><fieldset><legend>2. Choose an additional sign-in step</legend><div class="vl-identity-methods">${METHODS.map(m=>`<button type="button" data-identity-method="${m.id}" aria-pressed="${m.id==='none'}"><strong>${m.label}</strong><small>${m.detail}</small></button>`).join('')}</div></fieldset><div class="vl-identity-factor-summary"></div></div>
        <div class="vl-actions"><button type="button" class="vl-primary" data-identity-action="test">Test the stolen password <span aria-hidden="true">↗</span></button><button type="button" data-vl-action="reset" data-identity-action="reset">Reset practice</button></div></div>
        <div class="vl-diagram vl-identity-diagram"></div><div class="vl-result is-pending"></div><p class="vl-progress"></p><p class="vl-status sr-only" role="status" aria-live="polite" aria-atomic="true"></p>
        <details class="vl-technical"><summary>What is a factor, and what is left out?</summary><p class="vl-note">Multifactor authentication (MFA) combines different factor types: something you know, something you have, or something you are. Two passwords, or a password and a security answer, are still one type. A username identifies the account; it is not a factor.</p><p class="vl-note">This model tests only a stolen password. It does not model malware, stolen sessions, phishing of codes, recovery bypasses, or every service’s risk checks. FIDO means Fast Identity Online. The security key here uses WebAuthn on a supported service. It is not a generic code-generating token. Other methods and recovery settings can change the protection. Keep recovery codes private and never approve a sign-in request you did not start. Sign-in also does not grant permission to everything in an account.</p><p class="vl-note">Read more: <a href="https://pages.nist.gov/800-63-4/sp800-63b.html" target="_blank" rel="noopener noreferrer">NIST authentication guidance</a> · <a href="https://www.nist.gov/cybersecurity-and-privacy/how-do-i-create-good-password" target="_blank" rel="noopener noreferrer">NIST password guidance</a></p></details>`;
      const update=(announcement='',animate=false)=>{
        const s=lab.snapshot(),r=s.result;
        el.querySelectorAll('[data-identity-password]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.identityPassword===s.password)));
        el.querySelectorAll('[data-identity-method]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.identityMethod===s.method)));
        el.querySelector('.vl-identity-email-secret').innerHTML=`<div class="vl-identity-secret"><span class="vl-identity-token ${s.password==='unique'?'is-unique':''}">${s.password==='unique'?'B':'A'}</span><div><strong>Password ${s.password==='unique'?'B':'A'}</strong><small>${s.password==='unique'?'Different from the exposed password':'Reused from Shop'}</small></div></div>`;
        el.querySelector('.vl-identity-factor-summary').innerHTML=`<strong>${s.factors} distinct factor ${s.factors===1?'type':'types'}</strong><span>${s.factors===2?'Knowledge + possession · MFA configured':s.method==='question'?'Knowledge + knowledge · not MFA':'Knowledge · password only'}</span><small>Count types of proof, not the number of screens.</small>`;
        const firstState=!r?'':r.passwordMatches?'is-pass':'is-stop';
        const secondState=!r?'':!r.passwordMatches?'is-unreached':s.method==='none'?'is-open':'is-stop';
        const outcome=!r?'Not tested':r.accepted?'Sign-in accepted':'Sign-in not completed';
        el.querySelector('.vl-identity-diagram').innerHTML=`<div class="vl-trace-label"><span>STOLEN PASSWORD TEST</span><span>SIMULATED</span></div><div class="vl-identity-route ${animate?'is-running':''}"><div class="vl-identity-attempt"><span class="vl-identity-token">A</span><span>From Shop</span></div><div class="vl-identity-travel ${r?'is-tested':''}" aria-hidden="true"><span>→</span><i></i></div>${gate('Password check',r?r.firstCheck:'Ready',firstState,'key')}<div class="vl-identity-travel ${r?.passwordMatches?'is-tested':''} ${r&&!r.passwordMatches?'is-blocked':''}" aria-hidden="true"><span>${r&&!r.passwordMatches?'×':'→'}</span><i></i></div>${gate('Next step',r?r.secondCheck:'Ready',secondState,s.method==='key'?'key':'phone')}</div><div class="vl-identity-outcome ${r?(r.accepted?'is-open':'is-stop'):''}"><span>${!r?'○':r.accepted?'→':'■'}</span><strong>${outcome}</strong><small>${!r?'Run a test to collect evidence.':r.accepted?'The only check passed in this model.':!r.passwordMatches?'The leaked password failed before any extra step.':'The extra proof is missing in this scenario.'}</small></div>`;
        const result=el.querySelector('.vl-result');result.className='vl-result '+(!r?'is-pending':r.accepted||s.method==='question'&&r.passwordMatches?'is-caution':'is-pass');
        result.innerHTML=r?`<strong>${esc(r.title)}</strong><p>${esc(r.explanation)}</p>`:'<strong>Start with the reused password.</strong><p>Test Password A with no extra step. Then try a unique Email password, or keep the shared password and add a different factor.</p>';
        el.querySelector('.vl-progress').textContent=`${s.seen.length} of 3 observations · ${s.seen.includes('reuse')?'✓':'○'} reused password · ${s.seen.includes('unique')?'✓':'○'} unique password · ${s.seen.includes('mfa')?'✓':'○'} extra factor${s.seen.length===3?' · Try the check-in below.':''}`;
        el.querySelector('.vl-progress').style.setProperty('--vl-progress',s.seen.length/3*100+'%');
        if(announcement)el.querySelector('.vl-status').textContent=announcement;
      };
      el.addEventListener('click',event=>{
        const b=event.target.closest('[data-identity-password],[data-identity-method],[data-identity-action]');if(!b||!el.contains(b))return;
        if(b.dataset.identityPassword){lab.setPassword(b.dataset.identityPassword);update('Password choice updated. Test again to see the result.');}
        else if(b.dataset.identityMethod){lab.setMethod(b.dataset.identityMethod);update('Sign-in step updated. Test again to see the result.');}
        else if(b.dataset.identityAction==='test'){const s=lab.test();update(s.result.title+' '+s.result.explanation,true);}
        else if(b.dataset.identityAction==='reset'){lab.reset();update('Practice reset. Password A is reused and no extra step is configured.');}
        progress?.write(lab.checkpoint());
      });
      const progress = doc.defaultView?.MYCT_LESSON_PRACTICE;
      progress?.mount(saved => { lab.restore(saved); update(); });
      update();
    });
  }
  return {METHODS,signInResult,createIdentityDemo,mount};
});
