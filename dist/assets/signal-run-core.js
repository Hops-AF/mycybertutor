/* Deterministic game rules. Rendering and browser APIs stay in signal-run.js. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MYCT_SIGNAL=api;})(globalThis,()=>{
  'use strict';
  const WIDTH=6420, HEIGHT=540, FLOOR=460;
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
  const platform=(x,y,w,kind='solid')=>({x,y,w,h:HEIGHT-y,kind});
  const platforms=[
    platform(0,460,560),platform(675,460,1010),platform(1800,460,480),
    platform(2390,460,1400),platform(3900,460,1020),platform(5290,460,1130),
    {x:320,y:370,w:150,h:20},{x:700,y:355,w:165,h:20},{x:1070,y:345,w:180,h:20},
    {x:1430,y:355,w:165,h:20},{x:2080,y:355,w:165,h:20},
    {x:2480,y:355,w:160,h:20},{x:2690,y:255,w:180,h:20},{x:2930,y:345,w:165,h:20},
    {x:3260,y:355,w:170,h:20},{x:3670,y:350,w:150,h:20},
    {x:4050,y:355,w:175,h:20},{x:4360,y:330,w:150,h:20},
    {x:4920,y:460,w:370,h:80,kind:'patch'},
    {x:5490,y:355,w:170,h:20},{x:5720,y:265,w:160,h:20},{x:5980,y:355,w:155,h:20}
  ];
  const terminals=[
    {id:'bait',x:945,y:460,label:'MESSAGE LINK',kind:'link',good:false,url:'harbor-login.example'},
    {id:'known',x:1325,y:460,label:'SAVED ADDRESS',kind:'link',good:true,url:'harbor.example'},
    {id:'identity',x:3510,y:460,label:'IDENTITY GATE',kind:'mfa',good:true},
    {id:'ad',x:4310,y:460,label:'UPDATE AD',kind:'patch',good:false,url:'Ad: “Download a quick fix”'},
    {id:'settings',x:4740,y:460,label:'SYSTEM SETTINGS',kind:'patch',good:true,url:'Settings → Software update'}
  ];
  const gates=[{x:1635,y:0,w:24,h:460,flag:'link'},{x:3740,y:0,w:24,h:460,flag:'mfa'}];
  const hazards=[
    {x:805,y:432,w:42,h:28,range:70,speed:1.6},
    {x:1480,y:432,w:42,h:28,range:65,speed:1.4},
    {x:2315,y:367,w:46,h:34,range:90,speed:1.3},
    {x:3130,y:430,w:42,h:30,range:95,speed:1.4},
    {x:4590,y:430,w:42,h:30,range:65,speed:1.2},
    {x:5110,y:427,w:180,h:33,range:0,speed:0,patchable:true},
    {x:5650,y:425,w:45,h:35,range:120,speed:1.6}
  ];
  const sparks=[180,370,425,755,805,1120,1190,1480,1515,1900,2130,2180,2530,2620,2740,2800,2970,3320,3360,3700,3980,4100,4170,4400,4650,5000,5110,5400,5550,5780,5840,6030,6110].map((x,i)=>{
    const top=platforms.filter(p=>x>=p.x&&x<=p.x+p.w).sort((a,b)=>a.y-b.y)[0];
    return {id:'s'+i,x,y:(top?.y||FLOOR)-45,w:20,h:24};
  });
  const factors=[{id:'password',x:2538,y:305,w:36,h:38,label:'PASSWORD'},{id:'key',x:2760,y:205,w:36,h:38,label:'SECURITY KEY'}];
  function create(assist=false){return {phase:'ready',assist,time:0,x:95,y:382,w:38,h:70,vx:0,vy:0,face:1,grounded:false,coyote:0,buffer:0,health:assist?5:3,invulnerable:0,checkpoint:95,flags:{link:false,mfa:false,patch:false},inspected:[],factors:[],sparks:[],hits:0,falls:0,notice:'Move right to explore. Jump across the gaps.',noticeFor:8,events:[],pulse:0,interactCooldown:0};}
  function say(s,text,seconds=7){s.notice=text;s.noticeFor=seconds;}
  function restore(s,message){s.x=s.checkpoint;s.y=360;s.vx=0;s.vy=0;s.health=s.assist?5:3;s.invulnerable=2;s.grounded=false;s.coyote=0;s.buffer=0;s.events.push('restore');say(s,message);}
  function hit(s,message){if(s.invulnerable>0)return;s.health--;s.hits++;s.invulnerable=s.assist?2.8:1.7;s.vx=-s.face*140;s.vy=-220;s.events.push('hit');say(s,message);if(s.health<=0)restore(s,'Shield recharged at your checkpoint. Try the route again.');}
  function nearby(s){return terminals.filter(t=>Math.abs(t.x-(s.x+s.w/2))<110&&Math.abs(t.y-(s.y+s.h))<70).sort((a,b)=>Math.abs(a.x-s.x)-Math.abs(b.x-s.x))[0]||null;}
  function use(s){
    const t=nearby(s);s.pulse=.6;
    if(!t){say(s,'Move next to a terminal, then use Inspect.');return;}
    if(t.kind==='link'){
      if(!s.inspected.includes(t.id)){s.inspected.push(t.id);say(s,t.good?'Saved address: harbor.example. It matches Harbor’s known address. Press Use to take this route.':'Message destination: harbor-login.example. Harbor’s known address is harbor.example. The domains differ.',12);s.events.push('inspect');return;}
      if(t.good&&!s.flags.link){s.flags.link=true;s.checkpoint=1810;s.health=s.assist?5:3;s.events.push('secure');say(s,'Verified route opened. In real life, use a saved address or known app to check suspicious requests.',10);}
      else if(!t.good)hit(s,'That link led to a trap. Look for the saved address that matches harbor.example.');
    }
    if(t.kind==='mfa'){
      if(s.factors.includes('password')&&s.factors.includes('key')&&!s.flags.mfa){s.flags.mfa=true;s.checkpoint=3910;s.health=s.assist?5:3;s.events.push('secure');say(s,'Two different factors unlocked the gate: something you know and something you have.',10);}
      else if(!s.flags.mfa)say(s,'This gate needs a password AND a security key. Collect both tokens on the platforms to your left.',10);
    }
    if(t.kind==='patch'){
      if(!s.inspected.includes(t.id)){s.inspected.push(t.id);say(s,t.good?'This update comes from system settings. Press Use to install it and repair the bridge.':'This is an update advertised by a pop-up. Use the system settings station instead.',10);s.events.push('inspect');return;}
      if(t.good&&!s.flags.patch){s.flags.patch=true;s.checkpoint=5300;s.health=s.assist?5:3;s.events.push('secure');say(s,'Trusted update installed. The bridge is repaired and its hazard is disabled. Reach the signal beacon!',10);}
      else if(!t.good)hit(s,'The update ad was a trap. Get updates through device settings or the software’s trusted source.');
    }
  }
  function hazardAt(h,s){return {...h,x:h.x+Math.sin(s.time*h.speed*(s.assist?.55:1))*h.range};}
  function tick(s,input={},dt=1/60){
    s.events=[];if(s.phase!=='playing')return s;dt=clamp(dt,0,1/30);s.time+=dt;s.noticeFor=Math.max(0,s.noticeFor-dt);s.pulse=Math.max(0,s.pulse-dt);s.invulnerable=Math.max(0,s.invulnerable-dt);s.interactCooldown=Math.max(0,s.interactCooldown-dt);
    const direction=Number(!!input.right)-Number(!!input.left);
    if(direction)s.face=direction;
    s.vx=direction*275;
    if(input.jump)s.buffer=.12;else s.buffer=Math.max(0,s.buffer-dt);
    s.coyote=s.grounded?.11:Math.max(0,s.coyote-dt);
    if(s.buffer>0&&s.coyote>0){s.vy=-595;s.grounded=false;s.coyote=0;s.buffer=0;s.events.push('jump');}
    const lastBottom=s.y+s.h;
    s.vy=Math.min(s.vy+1550*dt,900);s.x=clamp(s.x+s.vx*dt,0,WIDTH-s.w);
    for(const g of gates)if(!s.flags[g.flag]&&s.x+s.w>g.x&&s.x<g.x+g.w)s.x=g.x-s.w;
    s.y+=s.vy*dt;s.grounded=false;
    if(s.vy>=0)for(const p of platforms){if(p.kind==='patch'&&!s.flags.patch)continue;if(s.x+s.w>p.x&&s.x<p.x+p.w&&lastBottom<=p.y+2&&s.y+s.h>=p.y){s.y=p.y-s.h;s.vy=0;s.grounded=true;break;}}
    if(s.y>HEIGHT+120){s.falls++;restore(s,'Back at your checkpoint. Hold Jump and keep moving to clear the gap.');return s;}
    for(const h of hazards){if(h.patchable&&s.flags.patch)continue;if(overlaps(s,hazardAt(h,s)))hit(s,'Signal hazard. Jump over it, or take the upper route.');}
    for(const c of sparks)if(!s.sparks.includes(c.id)&&overlaps(s,c)){s.sparks.push(c.id);s.events.push('spark');}
    for(const c of factors)if(!s.factors.includes(c.id)&&overlaps(s,c)){s.factors.push(c.id);s.events.push('factor');say(s,c.id==='password'?'Password collected: something you know. The security key is on the higher platform.':'Security key collected: something you have. Bring both factors to the identity gate.',9);}
    if(input.interact&&s.interactCooldown===0){s.interactCooldown=.35;use(s);}
    if(s.x>6170&&Object.values(s.flags).every(Boolean)){s.phase='won';s.events.push('won');say(s,'Connection restored. Three systems secured.');}
    return s;
  }
  function objective(s){
    if(s.phase==='won')return ['SIGNAL RESTORED','Three systems secured. Bring those habits into your everyday life.'];
    if(!s.flags.link)return ['01 · VERIFY','Harbor’s known address is harbor.example. Inspect the terminals and use the matching saved address.'];
    if(!s.flags.mfa)return ['02 · PROTECT',`Collect two different factors, then use the identity gate. Password ${s.factors.includes('password')?'✓':'○'} · Security key ${s.factors.includes('key')?'✓':'○'}`];
    if(!s.flags.patch)return ['03 · UPDATE','Inspect the update stations. Use the trusted source to repair the bridge.'];
    return ['REACH THE BEACON','The bridge is safe to cross. Follow the platforms to restore the signal.'];
  }
  function recordProgress(raw,status,id='signal-run'){
    const valid=raw&&raw.version===1&&['completed','known','labs','quizzes'].every(k=>Array.isArray(raw[k]));
    const base=valid?raw:{version:1,completed:[],known:[],labs:[],quizzes:[],lastLesson:null};
    const missions={...(base.missions&&typeof base.missions==='object'?base.missions:{})};
    missions[id]=missions[id]==='complete'||status==='complete'?'complete':'started';
    return {...base,missions};
  }
  return {WIDTH,HEIGHT,FLOOR,platforms,terminals,gates,hazards,sparks,factors,create,tick,nearby,hazardAt,objective,overlaps,recordProgress};
});
