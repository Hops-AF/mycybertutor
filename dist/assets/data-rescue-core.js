/* Sam's level: deterministic rules, including moving platforms and restore tests. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./signal-run-core.js'):root.MYCT_SIGNAL);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.MYCT_RESCUE=api;
})(globalThis,base=>{
  'use strict';
  const WIDTH=7100,HEIGHT=540,FLOOR=460;
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const overlaps=base.overlaps;
  const ground=(x,w)=>({x,y:FLOOR,w,h:80});
  const ledge=(x,y,w)=>({x,y,w,h:20});
  const platforms=[
    ground(0,1550),ground(1670,490),ground(2470,2030),ground(4610,1070),ground(6030,1070),
    ledge(320,355,165),ledge(660,355,180),ledge(1020,350,175),ledge(1810,355,160),
    ledge(2010,350,180),
    {id:'archive-lift',x:2250,y:420,w:190,h:22,kind:'lift',rise:110,speed:.9},
    ledge(2490,310,180),ledge(2700,220,190),ledge(2970,320,180),ledge(3240,320,180),
    ledge(4120,355,170),ledge(4430,360,150),
    {id:'restore-lift',x:4650,y:425,w:160,h:22,kind:'lift',rise:105,speed:.8},
    ledge(4810,350,190),ledge(5050,350,170),ledge(5300,250,195),
    {x:5680,y:460,w:350,h:80,requires:'verify',kind:'bridge'},
    ledge(6200,355,185),ledge(6480,265,180),ledge(6740,355,170)
  ];
  const terminals=[
    {id:'reconnect',x:920,y:460,label:'RECONNECT ALL',kind:'contain',good:false,url:'Alert: infection still active'},
    {id:'isolate',x:1300,y:460,label:'ISOLATE ZONE',kind:'contain',good:true,url:'Response plan: disconnect affected zone'},
    {id:'mirror',x:3500,y:460,label:'LIVE SYNC COPY',kind:'recover',good:false,url:'Recent damage was synchronized'},
    {id:'vault',x:3880,y:460,label:'PROTECTED BACKUP',kind:'recover',good:true,url:'Isolated copy from before the incident'},
    {id:'open-file',x:4890,y:350,label:'OPEN A SAMPLE',kind:'verify',good:true,icon:'FILE',action:'Test',check:'open'},
    {id:'compare',x:5400,y:250,label:'CHECK CONTENTS',kind:'verify',good:true,icon:'CHECK',action:'Test',check:'compare'}
  ];
  const gates=[
    {x:1510,y:0,w:24,h:460,flag:'contain',label:'CONTAIN FIRST'},
    {x:3990,y:0,w:24,h:460,flag:'recover',label:'RECOVER A COPY'}
  ];
  const hazards=[
    {x:565,y:430,w:44,h:30,range:65,speed:1.5,disableFlag:'contain'},
    {x:1100,y:430,w:44,h:30,range:65,speed:1.4,disableFlag:'contain'},
    {x:1790,y:430,w:44,h:30,range:65,speed:1.2},
    {x:2840,y:428,w:44,h:32,range:75,speed:1.2},
    {x:3640,y:430,w:44,h:30,range:60,speed:1.3},
    {x:4350,y:428,w:44,h:32,range:50,speed:1.4},
    {x:5160,y:429,w:42,h:31,range:70,speed:1.2},
    {x:5770,y:427,w:180,h:33,range:0,speed:0,disableFlag:'verify'},
    {x:6330,y:430,w:44,h:30,range:75,speed:1.1}
  ];
  const factors=[
    {id:'archive-a',x:2090,y:300,w:36,h:38,label:'BACKUP 1 / 3',mark:'01'},
    {id:'archive-b',x:2770,y:170,w:36,h:38,label:'BACKUP 2 / 3',mark:'02'},
    {id:'archive-c',x:3320,y:270,w:36,h:38,label:'BACKUP 3 / 3',mark:'03'}
  ];
  const sparks=[180,375,430,705,770,1070,1130,1740,1870,2050,2130,2540,2610,2735,2810,3020,3090,3280,3390,3720,4150,4230,4460,4510,4840,4960,5100,5370,5460,5770,5900,6100,6270,6330,6530,6610,6790,6860].map((x,i)=>{
    const top=platforms.filter(p=>p.kind!=='lift'&&x>=p.x&&x<=p.x+p.w).sort((a,b)=>a.y-b.y)[0];
    return {id:'r'+i,x,y:(top?.y||FLOOR)-45,w:20,h:24};
  });
  function platformAt(p,s){return p.kind==='lift'?{...p,y:p.y-p.rise*(1-Math.cos(s.time*p.speed))/2}:p;}
  function platformsAt(s){return platforms.map(p=>platformAt(p,s));}
  const hazardActive=(h,s)=>!h.disableFlag||!s.flags[h.disableFlag];
  const hazardAt=(h,s)=>({...h,x:h.x+Math.sin(s.time*h.speed*(s.assist?.55:1))*h.range});
  function create(assist=false){return {...base.create(assist),flags:{contain:false,recover:false,verify:false},checks:[],support:null,notice:'Sam is on recovery duty. Head right and find the isolation switch.'};}
  function say(s,message,seconds=10){s.notice=message;s.noticeFor=seconds;}
  function restore(s,message){s.x=s.checkpoint;s.y=360;s.vx=0;s.vy=0;s.health=s.assist?5:3;s.invulnerable=2;s.grounded=false;s.support=null;s.coyote=0;s.buffer=0;s.events.push('restore');say(s,message);}
  function hit(s,message){if(s.invulnerable>0)return;s.health--;s.hits++;s.invulnerable=s.assist?2.8:1.7;s.vy=-220;s.events.push('hit');say(s,message);if(s.health<=0)restore(s,'Sam is back at the checkpoint. Recovered pieces and completed steps are safe.');}
  function nearby(s){return terminals.filter(t=>Math.abs(t.x-(s.x+s.w/2))<95&&Math.abs(t.y-(s.y+s.h))<60).sort((a,b)=>Math.abs(a.x-s.x)-Math.abs(b.x-s.x))[0]||null;}
  function secure(s,flag,checkpoint,message){s.flags[flag]=true;s.checkpoint=checkpoint;s.health=s.assist?5:3;s.events.push('secure');say(s,message,13);}
  function use(s){
    const t=nearby(s);s.pulse=.6;
    if(!t){say(s,'Move next to a console. Use Inspect, or Test at a restore-check station.');return;}
    if(t.check){
      if(!s.flags.recover){say(s,'Recover the protected backup before testing a sample.');return;}
      if(!s.checks.includes(t.check)){s.checks.push(t.check);s.inspected.push(t.id);s.events.push('inspect');}
      say(s,t.check==='open'?'Sample opened successfully in the clean recovery area. Next, check that its contents match what you expected.':'Contents match the expected recovery copy. A backup is useful only when the restored files actually work.');
      if(s.checks.length===2&&!s.flags.verify)secure(s,'verify',6040,'Restore test passed: the sample opens and its contents match. The recovery bridge is online. Bring Sam home!');
      return;
    }
    if(!s.inspected.includes(t.id)){
      s.inspected.push(t.id);s.events.push('inspect');
      const messages={reconnect:'Reconnecting would expose clean systems to the active incident. Find the isolation switch first.',isolate:'The response plan calls for isolating this affected zone. Use this switch to contain it before recovery.',mirror:'This live copy mirrored the damage. Synchronization alone is not a protected recovery copy.',vault:'This separate backup predates the incident. Gather its three pieces, then use this station to restore a sample in a clean area.'};
      say(s,messages[t.id],13);return;
    }
    if(!t.good){hit(s,t.id==='reconnect'?'Contain the affected zone first. Do not reconnect an infected system.':'The synchronized copy is damaged too. Recover from the separate protected backup.');return;}
    if(t.kind==='contain'&&!s.flags.contain)secure(s,'contain',1680,'Affected zone isolated. Its hazards are stopped. Ride the amber lift and collect all three backup pieces.');
    if(t.kind==='recover'&&!s.flags.recover){
      if(!s.flags.contain){say(s,'Contain the incident before beginning recovery.');return;}
      if(s.factors.length<3){say(s,`Backup pieces: ${s.factors.length}/3. Follow the upper platforms and ride the moving lift to find the rest.`);return;}
      secure(s,'recover',4050,'Protected backup restored in a clean recovery area. Now test it: open a sample and check its contents at the two upper consoles.');
    }
  }
  function tick(s,input={},dt=1/60){
    s.events=[];if(s.phase!=='playing')return s;dt=clamp(dt,0,1/30);
    const previous={time:s.time};s.time+=dt;
    s.noticeFor=Math.max(0,s.noticeFor-dt);s.pulse=Math.max(0,s.pulse-dt);s.invulnerable=Math.max(0,s.invulnerable-dt);s.interactCooldown=Math.max(0,s.interactCooldown-dt);
    // A grounded rider travels with a lift before applying their own movement.
    const support=platforms.find(p=>p.id&&p.id===s.support);
    if(s.grounded&&support){const old=platformAt(support,previous),now=platformAt(support,s);s.x+=now.x-old.x;s.y+=now.y-old.y;}
    const direction=Number(!!input.right)-Number(!!input.left);if(direction)s.face=direction;s.vx=direction*275;
    s.buffer=input.jump?.12:Math.max(0,s.buffer-dt);s.coyote=s.grounded?.11:Math.max(0,s.coyote-dt);
    if(s.buffer>0&&s.coyote>0){s.vy=-595;s.grounded=false;s.coyote=0;s.buffer=0;s.events.push('jump');}
    const lastBottom=s.y+s.h,oldX=s.x;
    s.vy=Math.min(s.vy+1550*dt,900);s.x=clamp(s.x+s.vx*dt,0,WIDTH-s.w);
    for(const g of gates)if(!s.flags[g.flag]&&s.x+s.w>g.x&&s.x<g.x+g.w)s.x=oldX>=g.x+g.w?g.x+g.w:g.x-s.w;
    s.y+=s.vy*dt;s.grounded=false;s.support=null;
    if(s.vy>=0)for(const p of platformsAt(s).sort((a,b)=>a.y-b.y)){
      if(p.requires&&!s.flags[p.requires])continue;
      const old=platforms.find(source=>source.id&&source.id===p.id);
      const previousY=old?platformAt(old,previous).y:p.y;
      if(s.x+s.w>p.x&&s.x<p.x+p.w&&lastBottom<=Math.max(previousY,p.y)+2&&s.y+s.h>=p.y){s.y=p.y-s.h;s.vy=0;s.grounded=true;s.support=p.id||null;break;}
    }
    if(s.y>HEIGHT+120){s.falls++;restore(s,'Try that crossing again. Wait for the amber lift to come down, then jump aboard.');return s;}
    for(const h of hazards)if(hazardActive(h,s)&&overlaps(s,hazardAt(h,s)))hit(s,'Data fault. Jump over it or use the upper route.');
    for(const c of sparks)if(!s.sparks.includes(c.id)&&overlaps(s,c)){s.sparks.push(c.id);s.events.push('spark');}
    for(const c of factors)if(s.flags.contain&&!s.factors.includes(c.id)&&overlaps(s,c)){s.factors.push(c.id);s.events.push('factor');say(s,`Backup piece ${s.factors.length}/3 recovered. ${s.factors.length===3?'Bring the pieces to the protected-backup station.':'Explore the upper platforms for the remaining pieces.'}`);}
    if(input.interact&&s.interactCooldown===0){s.interactCooldown=.35;use(s);}
    if(s.x>6870&&Object.values(s.flags).every(Boolean)){s.phase='won';s.events.push('won');say(s,'Data rescued. Recovery tested. Sam brought it home.');}
    return s;
  }
  function objective(s){
    if(s.phase==='won')return ['DATA RESCUED','Contain the incident, recover from a protected copy, and test the restore.'];
    if(!s.flags.contain)return ['01 · CONTAIN','Find the isolation switch. Inspect it, then use it to contain the affected zone.'];
    if(!s.flags.recover)return ['02 · RECOVER',`Backup pieces ${s.factors.length}/3. Ride the lift, explore the upper route, and use the protected-backup station.`];
    if(!s.flags.verify)return ['03 · VERIFY',`Test the restored sample at the upper consoles. Opens ${s.checks.includes('open')?'✓':'○'} · Contents match ${s.checks.includes('compare')?'✓':'○'}`];
    return ['BRING SAM HOME','The recovery bridge is online. Cross it and reach the archive beacon.'];
  }
  const presentation={
    id:'data-rescue',atlas:'/assets/game/sam-platformer-atlas.png',background:'/assets/game/data-archive-background.png',
    flags:['contain','recover','verify'],checkpoints:[1680,4050,6040],finishX:6885,finishLabel:'ARCHIVE',
    wonTitle:'Sam saved the day.',wonDescription:'Incident contained. Protected backup recovered. Restore tested.',
    platform:'#302b4a',ledge:'#504564',edge:'#ddc2ff',bridge:'#f3cf8d',shadeTop:'#17132f35',shadeBottom:'#16152bbd',
    progressLabel:s=>`${s.factors.length}/3 backup pieces · ${s.sparks.length} sparks`
  };
  const actionLabel=(s,t)=>t?.action||((t&&s.inspected.includes(t.id))?'Use':'Inspect');
  const recordProgress=(raw,status)=>base.recordProgress(raw,status,'data-rescue');
  return {WIDTH,HEIGHT,FLOOR,platforms,platformsAt,terminals,gates,hazards,sparks,factors,create,tick,nearby,hazardAt,hazardActive,objective,overlaps,recordProgress,presentation,actionLabel};
});
