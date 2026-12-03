import {ID,PROGRESS_KEY,SAVE_KEY,NODES,LESSONS,LEARN,CASES,fresh,normalize,step,recordProgress,diagnose,guideStep} from './packet-core.mjs?v=repair-desk-1';

const el=id=>document.getElementById(id);
const read=key=>{try{return JSON.parse(localStorage.getItem(key));}catch{return null;}};
const saved=read(SAVE_KEY),shared=read(PROGRESS_KEY);
let state=normalize(shared?.missions?.[ID]?saved:null);
let selected=state.mode==='learn'?LEARN[state.learn].node:state.selectedNode;
let scene=null,diagram=false,sceneFailed=false;
const media=matchMedia('(prefers-reduced-motion: reduce)');
let paused=media.matches,started=!!shared?.missions?.[ID],storageOK=true;
const titles={laptop:'Your laptop',router:'Router + firewall',internet:'The Internet',dns:'DNS resolver',website:'Field Notes website'};
const announce=text=>{el('announcement').textContent=text;};
const track=name=>window.MYCT_ANALYTICS?.track(name,{challenge_id:ID,entry_point:'site'});
function persist(){
  try{
    const progress=recordProgress(read(PROGRESS_KEY),state.solved.length===CASES.length?'complete':'started');
    if(!progress)throw new Error('Unknown progress format');
    localStorage.setItem(PROGRESS_KEY,JSON.stringify(progress));
    localStorage.setItem(SAVE_KEY,JSON.stringify(state));
    storageOK=true;
  }catch{storageOK=false;}
  el('save-status').textContent=storageOK?(state.solved.length===CASES.length?'Journey completed · Saved in this browser':'Your place is saved in this browser'):'Progress is available for this session only';
}
function perform(action,value,{animate=false}={}){
  const before=state;state=step(state,action,value);
  if(state===before)return;
  if(state.mode==='try')selected=state.selectedNode;
  else if(action==='learn-next'||action==='learn')selected=LEARN[state.learn].node;
  if(!started){started=true;track('challenge_start');}
  persist();
  if(state.solved.length===CASES.length&&before.solved.length<CASES.length)track('challenge_complete');
  render();
  if(['try','learn','next','link','rule','network','recap'].includes(action))scene?.flow([]);
  if(animate)scene?.flow(state.mode==='learn'?LEARN[state.learn].path:state.trace?.path||[]);
  if(action==='test')announce(state.trace.title+' '+state.trace.rows.at(-1).detail);
  if(action==='learn-next')announce(LEARN[state.learn].title+' '+LEARN[state.learn].text);
  if(state.mode==='recap'&&before.mode!=='recap'){
    el('recap-heading').focus({preventScroll:true});el('recap-panel').scrollIntoView({block:'start',behavior:'instant'});
  }
}
function focusControl(key,value){const target=document.querySelector(`[${key}="${value}"]`);target?.focus({preventScroll:true});}
function focusElement(target){
  if(!target)return;
  target.focus({preventScroll:true});
  const {top,bottom}=target.getBoundingClientRect();
  if(top<0||bottom>innerHeight)target.scrollIntoView({block:'center',behavior:'instant'});
}
function focusObjective(){focusElement(el('repair-objective')||el('lesson-panel').querySelector('h2'));}
function inspect(id){
  if(!NODES.includes(id))return;
  selected=id;
  perform('inspect',id);
  const editing=state.mode==='try'&&guideStep(state).phase==='edit'&&guideStep(state).node===id;
  if(editing)focusObjective();
  else focusElement(el('inspector-title'));
  announce(editing?'Device settings open. '+el('repair-objective').textContent:deviceName(id)+' selected. Device information is open.');
}
const repairs={
  link:{open:'Inspect laptop connection',edit:'Restore the laptop connection',instruction:'Check the wired link between the laptop and its router.',hint:'A request cannot reach the router while the Ethernet cable is unplugged.'},
  vpn:{open:'Inspect laptop VPN',edit:'Choose a VPN profile',instruction:'Compare the current profile with the network the portal belongs to.',hint:'A personal VPN reaches a different network. The company provides the Approved Work VPN profile.'},
  dns:{open:'Inspect DNS resolver',edit:'Choose a DNS resolver',instruction:'Use the network handoff to decide which resolver can answer this request.',hint:'The public network supplies its resolver automatically. Private company names are registered with company DNS.'},
  route:{open:'Inspect the portal route',edit:'Set the route to the portal',instruction:'Choose where the router should send traffic for the portal’s private address.',hint:'The portal lives inside the company network. Its traffic needs the work tunnel.'},
  port:{open:'Inspect firewall rule',edit:'Adjust the website rule',instruction:'Compare the requested service and destination with the firewall rule.',hint:'This request uses HTTPS on TCP port 443. The rule needs to allow only the destination being tested.'},
  broad:{open:'Inspect firewall permissions',edit:'Narrow the firewall rule',instruction:'The page loaded. Limit this rule to the destination and service that actually replied.',hint:'Check both fields. “Any destination” and “All TCP ports” allow more than this request needs.'}
};
const settings={
  dns:{label:'DNS resolver',button:'Apply DNS setting',options:[['auto','Automatic · public network'],['unavailable','Manual · 192.0.2.53'],['company','Company DNS · Work VPN']]},
  vpn:{label:'VPN profile',button:'Apply VPN profile',options:[['off','Disconnected'],['personal','Personal VPN'],['work','Approved Work VPN']]},
  route:{label:'Route for 10.20.0.20',button:'Apply route',options:[['public','Public Internet route'],['work','Approved work tunnel']]}
};
function privateSite(){return state.mode!=='learn'&&state.level>=3;}
function deviceName(id){
  if(privateSite()&&id==='website')return 'Team portal';
  if(privateSite()&&id==='internet')return 'Internet + VPN gateway';
  return titles[id];
}
function destination(){return privateSite()?'10.20.0.20':'203.0.113.20';}
function selectField(id,label,choices,value){
  const options=choices.map(([key,name])=>`<option value="${key}"${key===value?' selected':''}>${name}</option>`).join('');
  return `<label for="setting-${id}">${label}</label><select name="${id}" id="setting-${id}" aria-describedby="repair-instruction">${options}</select>`;
}
function repairControls(setting){
  if(setting==='link')return '<button class="primary repair-action" data-action="connect" aria-describedby="repair-instruction">Connect laptop to router</button>';
  if(setting==='rule'){
    const scope=selectField('scope','Destination',[['website','This website · '+destination()],['any','Any destination']],state.scope);
    const port=selectField('port','Allowed destination port',[['80','TCP 80 · HTTP'],['443','TCP 443 · HTTPS'],['all','All TCP ports']],state.port);
    return `<form class="repair-form" id="rule-form">${scope}${port}<button class="primary repair-action">Apply firewall rule</button></form>`;
  }
  const field=settings[setting];
  return `<form class="repair-form" id="network-form">${selectField(setting,field.label,field.options,state[setting])}<button class="primary repair-action">${field.button}</button></form>`;
}
function latestObservation(){
  const rows=state.trace.rows;
  const last=rows.at(-1),previous=rows.at(-2);
  if(state.trace.outcome==='success')return 'The website replied with 200 OK.';
  if(state.trace.outcome==='broad')return 'The website replied with 200 OK. Its rule also permits access beyond this request.';
  return previous?`${previous.title}. ${last.title}.`:`${last.title}. No request reached the router.`;
}
function changedSettings(){
  const last=state.lastTest;
  if(!last)return 'Settings applied.';
  if(last.link!==state.link)return state.link?'The laptop’s Ethernet cable is connected.':'The cable is disconnected.';
  for(const [key,field] of Object.entries(settings)){
    if(last[key]!==state[key])return `${field.label} is now set to ${field.options.find(([id])=>id===state[key])[1]}.`;
  }
  const scope=state.scope==='any'?'any destination':destination();
  const port=state.port==='all'?'all TCP ports':'TCP '+state.port;
  return `The firewall rule now allows ${port} to ${scope}.`;
}
function renderRepair(){
  const {phase,setting}=guideStep(state);
  const c=CASES[state.level], repair=repairs[state.trace?.outcome];
  let objective,instruction,action='',hint='';
  const button=(key,label)=>`<button class="primary repair-action" data-action="${key}" aria-describedby="repair-instruction">${label} →</button>`;
  if(phase==='test'){
    objective='Find where the request stops'; instruction=c.brief;
    action=button('test','Send a test request');
  }else if(phase==='verified'){
    objective='Repair verified';instruction=c.confirmation;
    action=button('next',state.level+1<CASES.length?'Next: '+CASES[state.level+1].title:'See your recap');
  }else if(phase==='retest'){
    objective='Test your change';instruction=changedSettings();action=button('test','Retest the request');
  }else if(phase==='inspect'){
    objective='Follow the latest clue';
    instruction=repair.instruction;action=button('inspect-clue',repair.open);hint=repair.hint;
  }else{
    objective=repair.edit;instruction=repair.instruction;action=repairControls(setting);hint=repair.hint;
    if(setting==='dns')instruction=privateSite()?'Network handoff: company DNS holds the private portal’s name. Compare the resolver choices.':'Network handoff: this network supplies DNS automatically. The old manual resolver is retired.';
  }
  const evidence=state.trace&&phase!=='verified'?`<div class="repair-result"><strong>${phase==='retest'?'Previous test':'Last test'}</strong><p>${latestObservation()}</p></div>`:'';
  const help=hint?`<details class="repair-hint"><summary>Need a hint?</summary><p>${hint}</p></details>`:'';
  return `<div class="repair-desk" data-phase="${phase}"><p class="eyebrow repair-progress">Case ${state.level+1} of ${CASES.length} · ${state.solved.length} repaired</p><h2 tabindex="-1">${c.title}</h2>${evidence}<h3 class="repair-objective" id="repair-objective" tabindex="-1" aria-current="step">${objective}</h3><p id="repair-instruction">${instruction}</p>${action}<p id="repair-feedback" role="status" hidden></p>${help}</div>`;
}
function renderLesson(){
  const panel=el('lesson-panel');el('mobile-next').innerHTML='';
  if(state.mode==='learn'){
    const current=LEARN[state.learn];
    panel.innerHTML=`<div class="learn-meter" role="progressbar" aria-label="Journey steps completed" aria-valuemin="0" aria-valuemax="4" aria-valuenow="${state.learn}">${[1,2,3,4].map(i=>`<span class="${i<=state.learn?'done':''}"></span>`).join('')}</div><p class="eyebrow">${current.label}</p><h2 tabindex="-1">${current.title}</h2><p>${current.text}</p><p class="detail">${current.detail}</p><button class="primary" data-action="${state.learn===4?'try':'learn-next'}">${['Send a request →','Next: make a connection →','Next: protect the connection →','Next: bring the page home →','Try fixing a connection →'][state.learn]}</button>${state.learn<4?'<button class="secondary-action" data-action="try">Already know the route? Try the repair</button>':'<button class="secondary-action" data-action="replay-learn">Follow the journey again</button>'}`;
    el('mobile-next').innerHTML=panel.querySelector('.primary').outerHTML;
    el('leo-tip').textContent=state.learn===3?'A protected connection can still lead to a dishonest site. Check who you are visiting, too.':'You don’t need to memorize the acronyms. Follow what each part does.';
  }else if(state.mode==='try'){
    panel.innerHTML=renderRepair();
  }else{
    panel.innerHTML='<p class="eyebrow">FIVE INVESTIGATIONS, ONE NEW HABIT</p><h2>You followed the evidence.</h2><p>You traced local connectivity, DNS, VPN access, routing, and scoped firewall rules.</p><button class="primary" data-action="replay-flow">Replay the working request →</button><button class="secondary-action" data-action="try">Revisit the repair desk</button>';
    el('leo-tip').textContent='When something breaks, find the last step that worked. That is a useful habit in any technical role.';
  }
}
function renderInspector(){
  const practice=state.mode==='try',work=privateSite();
  const name=work?'portal.team.example':'fieldnotes.example';
  const header=`<p class="eyebrow">Device inspector</p><h3 id="inspector-title" tabindex="-1">${deviceName(selected)}</h3>`;
  const specs=entries=>'<dl class="device-spec">'+entries.map(([label,value])=>`<dt>${label}</dt><dd>${value}</dd>`).join('')+'</dl>';
  let html;
  if(selected==='laptop'){
    const fields=[['Local address','192.168.10.24'],['Ethernet',!practice||state.link?'Connected':'Disconnected'],['Gateway','192.168.10.1']];
    if(work)fields.push(['VPN profile',settings.vpn.options.find(([id])=>id===state.vpn)[1]]);
    html='<p>The browser sends its request from here. The laptop needs a local connection before it can reach a DNS resolver or website.</p>'+specs(fields);
  }else if(selected==='router'){
    const port=practice?state.port:'443';
    const fields=[['Website rule',port==='all'?'All TCP ports':'TCP '+port],['Destination',practice&&state.scope==='any'?'Any destination':destination()]];
    if(work)fields.push(['Route to portal',state.route==='public'?'Public Internet route':'Approved work tunnel']);
    html='<p>The router chooses where to send traffic. Its firewall decides which connections may pass.</p>'+specs(fields);
  }else if(selected==='dns'){
    const fields=[['Name requested',name]];
    if(practice)fields.push(['Resolver setting',settings.dns.options.find(([id])=>id===state.dns)[1]]);
    else fields.push(['Answer',destination()]);
    html='<p>The Domain Name System (DNS) resolver looks up the address associated with a name. The website receives the request at that address.</p>'+specs(fields);
  }else if(selected==='internet'){
    html=work?`<p>The public control website responds. The Work VPN is ${state.vpn==='work'?'connected':'disconnected'}.</p><p>The tunnel protects traffic as far as the work gateway. HTTPS protects the browser’s connection to the portal.</p>`:'<p>The Internet connects many networks. Routers forward packets using the destination IP address.</p><p>HTTPS protects the page content. Network operators can still see IP addresses and traffic timing.</p>';
  }else{
    html=`<p>${work?'The private team portal':'The Field Notes server'} listens for secure web connections.</p>`+specs([['Name',name],['Address',destination()],['Service','HTTPS · TCP 443'],['TLS certificate','Valid for this name']]);
  }
  el('inspector').innerHTML=header+html+(practice?'<a href="#repair-objective">Back to the current task</a>':'');
}
function renderTrace(){
  const rows=state.mode==='learn'?LEARN.slice(1,state.learn+1).map(l=>({title:l.label.slice(5),detail:l.text,tone:'ok'})):(state.mode==='recap'?diagnose({...state,link:true,port:'443',scope:'website',dns:'company',vpn:'work',route:'work'}).rows:(state.trace?.rows||[]));
  el('trace-count').textContent=state.mode==='learn'?`${state.learn} / 4 steps`:(state.trace?`${rows.length} observation${rows.length===1?'':'s'}`:'Ready to test');
  el('trace').innerHTML=rows.length?`<ol class="trace-rows">${rows.map((row,i)=>`<li class="${row.tone}"><span class="trace-dot">${row.tone==='blocked'?'!':row.tone==='caution'?'!':i+1}</span><div><strong>${row.title}</strong><p>${row.detail}</p></div></li>`).join('')}</ol>`:'<p class="trace-empty">Every hop has a job. Send a request to see what happens.</p>';
  const pending=state.mode==='try'&&guideStep(state).phase==='retest';
  el('request-status').textContent=pending?'Awaiting retest':state.mode==='learn'?(state.learn===4?'200 OK':state.learn?'Following…':'Ready'):state.trace?({link:'Link down',port:'Blocked',dns:'DNS failed',vpn:'VPN needed',route:'Wrong route',broad:'Review rule',success:'200 OK'}[state.trace.outcome]):'Ready to test';
}
function renderRecap(){
  el('recap-panel').hidden=state.mode!=='recap';
  if(state.mode!=='recap')return;
  el('recap-panel').innerHTML=`<div class="recap-top"><div><p class="eyebrow">PACKET JOURNEY · COMPLETE</p><h2 id="recap-heading" tabindex="-1">You got the page home.</h2><p>Five verified repairs. Now you can explain more of what happens behind a click.</p></div><span class="recap-seal" aria-hidden="true">✓</span></div><div class="recap-grid"><article><h3>01 / Resolve the right name</h3><p>DNS connects names to addresses. Private names may require company DNS through an authorized work connection.</p><a data-lesson-link href="${LESSONS[0].url}">${LESSONS[0].title} →</a></article><article><h3>02 / Allow what is needed</h3><p>A working local link and the right firewall rule let the connection reach the service. Open only the access you need.</p><a data-lesson-link href="${LESSONS[2].url}">${LESSONS[2].title} →</a></article><article><h3>03 / Know where the tunnel goes</h3><p>A work VPN carries private traffic to the company network. Its DNS, route, and access policy still need to match the destination. HTTPS remains useful inside a VPN.</p><a data-lesson-link href="/lessons/vpn-tunnels-and-limits/">VPN tunnels and their limits →</a></article></div><div class="recap-actions"><a class="primary" href="/#progress">View my progress</a><a href="/games/soc-shift/">Put investigation into practice in SOC Shift →</a></div>`;
}
function updateScene(){
  const practice=state.mode==='try';
  const work=state.mode!=='learn'&&state.level>=3;
  document.querySelector('.address strong').textContent=work?'portal.team.example':'fieldnotes.example';
  el('network-title').textContent=work?'Team portal network':'Field Notes network';
  scene?.work(work,state.vpn==='work');
  document.querySelector('[data-flat=website] text').textContent=work?'TEAM PORTAL':'WEBSITE';
  document.querySelector('[data-flat=internet] text').textContent=work?'VPN GATEWAY':'INTERNET';
  scene?.update({link:!practice||state.link,blocked:practice&&state.port==='80'});scene?.select(selected);
  document.querySelectorAll('[data-node]').forEach(b=>{
    b.setAttribute('aria-pressed',String(b.dataset.node===selected));
    if(b.dataset.node==='website'||b.dataset.node==='internet'){
      const text=b.lastChild;
      if(text.nodeType===Node.TEXT_NODE)text.textContent=work?(b.dataset.node==='website'?'Team portal':'VPN gateway'):(b.dataset.node==='website'?'Website':'Internet');
    }
  });
  document.querySelectorAll('[data-flat]').forEach(n=>n.classList.toggle('active',n.dataset.flat===selected));
  el('flat-link').style.strokeDasharray=practice&&!state.link?'8 9':'';
}
function render(){
  document.querySelectorAll('[data-mode]').forEach(b=>{if(b.dataset.mode===state.mode)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');if(b.dataset.mode==='recap')b.disabled=state.solved.length!==CASES.length;});
  document.body.dataset.stage=state.mode;document.body.dataset.checkpoint=String(state.level+1);
  el('leo-tip').closest('.leo-tip').hidden=state.mode==='try';
  renderLesson();renderInspector();renderTrace();renderRecap();updateScene();
  try{window.drawLion?.(0,{x:200,y:480,s:1,arms:[10,state.solved.length===CASES.length?-112:-12],look:4,env:0,smile:1,happy:state.solved.length===CASES.length});}catch{/* A missing guide asset never blocks learning. */}
}
function setDiagram(value){diagram=value;el('network-scene').dataset.view=value?'diagram':'3d';el('view-toggle').setAttribute('aria-pressed',String(value));el('view-toggle').textContent=value?'3D view':'Diagram view';scene?.diagram(value);}
function setPaused(value){paused=value;scene?.pause(value);el('motion-toggle').setAttribute('aria-pressed',String(value));el('motion-toggle').textContent=value?'Play motion':'Pause motion';}
function fallback(message){sceneFailed=true;scene?.dispose();scene=null;setDiagram(true);el('view-toggle').hidden=true;el('motion-toggle').hidden=true;el('network-scene').setAttribute('aria-label','Network diagram. Use the device buttons below to inspect each device.');announce(message);}
document.addEventListener('click',event=>{
  const node=event.target.closest('[data-node], [data-flat]');
  if(node){inspect(node.dataset.node||node.dataset.flat);return;}
  const mode=event.target.closest('[data-mode]');if(mode){perform(mode.dataset.mode);mode.focus({preventScroll:true});return;}
  if(event.target.closest('[data-lesson-link]'))track('challenge_lesson_open');
  const button=event.target.closest('[data-action]');if(!button)return;
  const action=button.dataset.action;
  if(action==='inspect-clue'){const guide=guideStep(state);if(guide.phase==='inspect')inspect(guide.node);return;}
  if(action==='replay-learn'){state={...state,learn:0,mode:'learn'};selected=LEARN[0].node;persist();render();scene?.flow([]);focusControl('data-action','learn-next');return;}
  if(action==='replay-flow'){scene?.flow(diagnose({...state,link:true,port:'443',scope:'website',dns:'company',vpn:'work',route:'work'}).path);announce('Replaying the working request. The trace below the network records each step.');return;}
  if(action==='connect'){perform('link',true);focusObjective();announce('Cable connected. Retest the request to see what changed.');return;}
  perform(action,undefined,{animate:['learn-next','test'].includes(action)});
  if((action==='try'||action==='next')&&state.mode==='try')focusElement(el('lesson-panel').querySelector('h2'));
  else if(state.mode!=='recap')focusObjective();
});
document.addEventListener('submit',event=>{
  const form=event.target;
  if(form.id!=='network-form'&&form.id!=='rule-form')return;
  event.preventDefault();
  const before=state;
  const values=Object.fromEntries(new FormData(form));
  if(form.id==='rule-form')perform('rule',values);
  else perform('network',{dns:state.dns,vpn:state.vpn,route:state.route,...values});
  if(state===before){
    const feedback=el('repair-feedback');feedback.hidden=false;
    feedback.textContent='These settings already match the last test. Choose a different setting and apply it.';
    return;
  }
  focusObjective();announce(changedSettings()+' Retest the request when you’re ready.');
});
el('motion-toggle').addEventListener('click',()=>setPaused(!paused));
el('view-toggle').addEventListener('click',()=>setDiagram(!diagram));
media.addEventListener('change',()=>setPaused(media.matches));
el('restart').addEventListener('click',()=>el('restart-dialog').showModal());
el('restart-dialog').addEventListener('close',()=>{if(el('restart-dialog').returnValue!=='restart')return;state=fresh();selected='laptop';persist();render();scene?.flow([]);announce('A fresh journey is ready. Your other progress is unchanged.');document.querySelector('[data-mode="learn"]').focus();});
window.addEventListener('storage',event=>{
  if(event.key===PROGRESS_KEY||event.key===null){const p=read(PROGRESS_KEY);if(!p?.missions?.[ID]){state=fresh();started=false;selected='laptop';try{localStorage.removeItem(SAVE_KEY);}catch{}render();scene?.flow([]);el('save-status').textContent='Progress reset from another tab';}}
});
try{window.mountLeo?.(el('leo'));const svg=el('leo').querySelector('svg');if(svg){svg.setAttribute('viewBox','0 0 400 500');svg.setAttribute('width','64');svg.setAttribute('height','91');}}catch{}
render();setPaused(paused);
if(shared?.missions?.[ID])el('save-status').textContent=shared.missions[ID]==='complete'?(state.solved.length===CASES.length?'Five levels completed · Saved in this browser':'Earlier completion saved · New levels available'):'Welcome back · Your place is saved';
// A user-selectable diagram is also the full fallback if WebGL cannot initialize.
const params=new URLSearchParams(location.search);
if(params.get('view')==='diagram'){fallback('Lightweight diagram view. All investigation controls are available.');}
else try{
  const module=await import('./packet-scene.mjs?v=levels2');
  scene=module.createNetwork(el('network-scene'),{onSelect:inspect,onFallback:fallback,reduced:paused});
  if(!sceneFailed){setDiagram(diagram);updateScene();}
}catch{fallback('Using the network diagram. All investigation controls are available.');}
window.addEventListener('pagehide',()=>scene?.pause(true));
window.addEventListener('pageshow',()=>scene?.pause(paused));
