/* Signal Run: input, Canvas artwork, sound, and the existing local learning record. */
(()=>{
  'use strict';
  const C=window.MYCT_RESCUE||window.MYCT_SIGNAL,$=s=>document.querySelector(s),canvas=$('#world'),ctx=canvas.getContext('2d');
  const P={id:'signal-run',atlas:'/assets/game/leo-platformer-atlas.png',background:'/assets/game/digital-city-background.png',flags:['link','mfa','patch'],checkpoints:[1810,3910,5300],finishX:6185,finishLabel:'SIGNAL',wonTitle:'Connection restored.',wonDescription:'Three systems secured.',platform:'#173e40',ledge:'#315653',edge:'#9edcc1',bridge:'#e7e989',shadeTop:'#001b2230',shadeBottom:'#032025bb',...C.presentation};
  if(!ctx){$('#overlay-description').textContent='This browser cannot draw the game. You can explore the linked cyber lessons below.';$('#start').disabled=true;return;}
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const input={left:false,right:false,jump:false,interact:false};
  const held=new Map();let state=C.create(),viewW=960,camera=0,last=0,accumulator=0,sound=false,audio=null,assetReady=false,jumpQueued=false;
  const atlas=new Image(),city=new Image();atlas.src=P.atlas;city.src=P.background;
  let frames=[];
  function prepareFrames(){
    const off=document.createElement('canvas');off.width=atlas.width;off.height=atlas.height;const cc=off.getContext('2d',{willReadFrequently:true});cc.drawImage(atlas,0,0);const pixels=cc.getImageData(0,0,off.width,off.height).data;
    const cw=atlas.width/3,ch=atlas.height/2;
    frames=Array.from({length:6},(_,n)=>{let minX=cw,minY=ch,maxX=0,maxY=0;const ox=n%3*cw,oy=Math.floor(n/3)*ch;
      for(let y=0;y<ch;y++)for(let x=0;x<cw;x++)if(pixels[((y+oy)*off.width+x+ox)*4+3]>64){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
      return {x:ox+minX,y:oy+minY,w:maxX-minX+1,h:maxY-minY+1};});
    assetReady=true;
  }
  atlas.onload=()=>{prepareFrames();draw();};city.onload=()=>draw();
  function assetError(){assetReady=false;$('#start').disabled=true;$('#overlay-description').textContent='The game artwork could not load. Refresh to try again, or explore the lessons below.';}
  atlas.onerror=assetError;city.onerror=assetError;
  function resize(){const b=canvas.getBoundingClientRect();viewW=Math.max(470,Math.min(1550,C.HEIGHT*b.width/b.height));const scale=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(b.width*scale);canvas.height=Math.round(b.height*scale);draw();}
  new ResizeObserver(resize).observe(canvas);
  function box(x,y,w,h,color,r=6){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
  function text(label,x,y,size=17,color='#dcefe3',align='left'){ctx.fillStyle=color;ctx.font=`600 ${size}px system-ui,sans-serif`;ctx.textAlign=align;ctx.fillText(label,x,y);ctx.textAlign='left';}
  function line(x,y,xx,yy,color,width=2){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.stroke();}
  function sprite(frame,x,y,height=99,face=1){if(!frames.length)return;const f=frames[frame],width=f.w/f.h*height;ctx.save();ctx.translate(x,y);ctx.scale(face,1);ctx.drawImage(atlas,f.x,f.y,f.w,f.h,-width/2,-height,width,height);ctx.restore();}
  function draw(){
    const sx=canvas.width/viewW,sy=canvas.height/C.HEIGHT;ctx.setTransform(sx,0,0,sy,0,0);ctx.clearRect(0,0,viewW,C.HEIGHT);
    const ready=state.phase==='ready';camera=ready?0:Math.max(0,Math.min(C.WIDTH-viewW,state.x-viewW*.34));
    if(city.complete&&city.naturalWidth){const dw=C.HEIGHT*city.width/city.height,drift=reduce?0:camera*.24;for(let tile=Math.floor(drift/dw);tile*dw-drift<viewW;tile++){ctx.save();ctx.translate(tile*dw-drift,0);if(tile%2){ctx.translate(dw,0);ctx.scale(-1,1);}ctx.drawImage(city,0,0,dw,C.HEIGHT);ctx.restore();}}
    else{ctx.fillStyle='#133f45';ctx.fillRect(0,0,viewW,C.HEIGHT);}
    const shade=ctx.createLinearGradient(0,0,0,540);shade.addColorStop(0,P.shadeTop);shade.addColorStop(1,P.shadeBottom);ctx.fillStyle=shade;ctx.fillRect(0,0,viewW,540);
    ctx.save();ctx.translate(-camera,0);
    for(const p of C.platformsAt?.(state)||C.platforms){if(p.x+p.w<camera||p.x>camera+viewW)continue;const locked=(p.requires&&!state.flags[p.requires])||(p.kind==='patch'&&!state.flags.patch);
      if(locked){ctx.setLineDash([12,10]);ctx.strokeStyle='#d9ad6790';ctx.lineWidth=2;ctx.strokeRect(p.x,p.y,p.w,p.h);ctx.setLineDash([]);text('BRIDGE OFFLINE',p.x+p.w/2,p.y+33,17,'#eac986','center');continue;}
      if(p.kind==='lift'){line(p.x+p.w/2,p.y-p.rise,p.x+p.w/2,460,'#c7a87460',3);text('LIFT',p.x+p.w/2,p.y+42,14,'#f3cf8d','center');}
      box(p.x,p.y,p.w,p.h,p.h>30?P.platform:P.ledge,p.h>30?2:7);box(p.x,p.y,p.w,7,['patch','bridge','lift'].includes(p.kind)?P.bridge:P.edge,2);
      if(p.h>30)for(let x=p.x+18;x<p.x+p.w;x+=65)line(x,p.y+25,x+26,p.y+25,'#477269',3);
    }
    for(const g of C.gates){if(g.x<camera-100||g.x>camera+viewW+100)continue;
      if(state.flags[g.flag]){line(g.x,140,g.x,460,'#b8f1a4',5);text('OPEN',g.x,125,16,'#d6f4b7','center');continue;}
      box(g.x,100,g.w,360,'#f1837040',3);line(g.x+12,105,g.x+12,455,'#f09a85',5);
      for(let y=125;y<460;y+=36)line(g.x-8,y,g.x+32,y,'#f2bd9c',3);
      text(g.label||(g.flag==='link'?'VERIFY ROUTE':'TWO FACTORS'),g.x,78,18,'#ffe6c4','center');
    }
    for(const t of C.terminals){if(t.x<camera-160||t.x>camera+viewW+160)continue;const inspected=state.inspected.includes(t.id),done=t.check?state.checks?.includes(t.check):state.flags[t.kind];const near=C.nearby(state)?.id===t.id;
      box(t.x-38,t.y-76,76,76,done&&t.good?'#295c4b':'#143c45',8);box(t.x-32,t.y-70,64,42,inspected?(t.good?'#8ed2ac':'#eaa484'):'#94acc5',4);
      text(done&&t.good?'✓':t.icon||(t.kind==='mfa'?'2FA':inspected?(t.good?'✓':'!'):'?'),t.x,t.y-41,t.icon?16:24,'#133b35','center');line(t.x-16,t.y-16,t.x+16,t.y-16,'#9dbfa8',4);
      text(t.label,t.x,t.y-92,15,'#ebf4df','center');
      if(inspected&&t.url){box(t.x-155,t.y-158,310,34,t.good?'#0e332beb':'#442c28eb',5);text(t.url,t.x,t.y-135,16,t.good?'#d6f7c1':'#ffcfb7','center');}
      if(near){const label=C.actionLabel?'E · '+C.actionLabel(state,t).toUpperCase():t.kind==='mfa'?'E · UNLOCK':inspected?'E · USE':'E · INSPECT';box(t.x-57,t.y+14,114,30,'#e2ed9c',5);text(label,t.x,t.y+35,14,'#163c32','center');}
    }
    for(const c of C.sparks){if(state.sparks.includes(c.id)||c.x<camera-30||c.x>camera+viewW+30)continue;const bob=reduce?0:Math.sin(state.time*3+c.x)*3;ctx.save();ctx.translate(c.x+10,c.y+12+bob);ctx.rotate(Math.PI/4);box(-8,-8,16,16,'#f9d78a',2);ctx.restore();}
    for(const f of C.factors){if(state.factors.includes(f.id))continue;box(f.x-13,f.y-13,62,62,'#092d39df',11);ctx.strokeStyle='#d8edaf';ctx.lineWidth=2;ctx.strokeRect(f.x-8,f.y-8,52,52);text(f.mark||(f.id==='password'?'•••':'KEY'),f.x+18,f.y+21,19,'#e4edb0','center');text(f.label,f.x+18,f.y-28,15,'#e7efc3','center');}
    for(const base of C.hazards){if(C.hazardActive?!C.hazardActive(base,state):base.patchable&&state.flags.patch)continue;const h=C.hazardAt(base,state);if(h.x<camera-200||h.x>camera+viewW+100)continue;box(h.x,h.y,h.w,h.h,'#ed8b78',4);text('!',h.x+h.w/2,h.y+h.h-6,24,'#3f2728','center');}
    for(const x of P.checkpoints)if(x<=state.checkpoint){line(x,375,x,460,'#c1e5b8',3);box(x,375,48,22,'#bce79b',3);text('✓',x+24,392,16,'#163c32','center');}
    box(P.finishX,270,110,190,'#235553',14);box(P.finishX+15,285,80,120,state.phase==='won'?'#dfefb1':'#405f60',8);text(P.finishLabel,P.finishX+55,325,17,state.phase==='won'?'#1d483b':'#c5dacd','center');text(state.phase==='won'?'ONLINE':'OFFLINE',P.finishX+55,355,17,state.phase==='won'?'#1d483b':'#c5dacd','center');
    const frame=state.phase==='won'?5:!state.grounded?3:Math.abs(state.vx)>10?1+Math.floor(state.time*9)%2:0;
    if(!ready){ctx.globalAlpha=state.invulnerable>0?.65:1;sprite(frame,state.x+state.w/2,state.y+state.h+3,97,state.face);ctx.globalAlpha=1;if(state.pulse>0&&!reduce){ctx.strokeStyle='#ccf7bba0';ctx.lineWidth=3;ctx.beginPath();ctx.arc(state.x+state.w/2,state.y+35,(.6-state.pulse)*230+25,0,Math.PI*2);ctx.stroke();}}
    ctx.restore();
    if(ready)sprite(0,viewW*.78,490,285,1);
  }
  function tone(event){if(!sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.connect(g);g.connect(audio.destination);o.type='sine';const notes={jump:320,spark:720,factor:880,secure:990,hit:100,restore:180,won:1100,inspect:440};o.frequency.setValueAtTime(notes[event]||440,audio.currentTime);o.frequency.exponentialRampToValueAtTime((notes[event]||440)*1.4,audio.currentTime+.12);g.gain.setValueAtTime(.035,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.18);o.start();o.stop(audio.currentTime+.2);}catch(_){sound=false;$('#sound').textContent='Sound unavailable';}}
  function track(name){window.MYCT_ANALYTICS?.track(name,{challenge_id:P.id,entry_point:'site'});}
  function save(status){try{const raw=JSON.parse(localStorage.getItem('mycybertutor.progress.v1')||'null');localStorage.setItem('mycybertutor.progress.v1',JSON.stringify(C.recordProgress(raw,status)));return true;}catch(_){return false;}}
  function clear(){held.clear();jumpQueued=false;for(const k of Object.keys(input))input[k]=false;document.querySelectorAll('.control.active').forEach(b=>b.classList.remove('active'));}
  function sync(){
    const [district,objective]=C.objective(state);if($('#objective').textContent!==objective)$('#objective').textContent=objective;$('#district').textContent=district;
    $('#health').textContent='Shield '+state.health+'/'+(state.assist?5:3);$('#shards').textContent=P.progressLabel?P.progressLabel(state):state.sparks.length+' data sparks';
    const note=state.noticeFor>0?state.notice:'Keep moving right. Use the upper platforms to find another route.';if($('#notice').textContent!==note)$('#notice').textContent=note;
    for(const [index,key] of P.flags.entries()){const el=$('#system-'+key);el.classList.toggle('done',state.flags[key]);el.querySelector('span').textContent=state.flags[key]?'✓':'0'+(index+1);}
    const t=C.nearby(state);const label=C.actionLabel?C.actionLabel(state,t):t?.kind==='mfa'?'Unlock':t&&state.inspected.includes(t.id)?'Use':'Inspect';$('#interact').firstChild.textContent=label+' ';$('#interact').setAttribute('aria-label',t?label+' '+t.label.toLowerCase():'Inspect nearby terminal');
  }
  function launch(){
    if(!assetReady)return;
    if(state.phase==='paused'){state.phase='playing';$('#overlay').hidden=true;$('#pause').textContent='Pause';clear();canvas.focus({preventScroll:true});return;}
    const relaxed=$('#assist')?.checked??state.assist;state=C.create(relaxed);state.phase='playing';accumulator=0;clear();save('started');track('challenge_start');$('#overlay').hidden=true;$('#debrief').hidden=true;$('#mini-hud').hidden=false;$('#pause').disabled=false;$('#pause').textContent='Pause';canvas.focus({preventScroll:true});$('#game').scrollIntoView({block:'start',behavior:'instant'});sync();
  }
  function pause(){if(state.phase!=='playing')return;state.phase='paused';clear();$('#overlay .eyebrow').textContent='GAME PAUSED';$('#overlay-title').textContent='Take a breather.';$('#overlay-description').textContent='Your checkpoint and collected items are safe while this page stays open.';$('#overlay-extra').hidden=true;$('#start').textContent='Resume game';$('#overlay').hidden=false;$('#pause').textContent='Paused';$('#start').focus({preventScroll:true});}
  function won(){clear();const saved=save('complete');track('challenge_complete');$('#pause').disabled=true;$('#overlay .eyebrow').textContent='MISSION COMPLETE';$('#overlay-title').textContent=P.wonTitle;$('#overlay-description').textContent=`${P.wonDescription} ${state.sparks.length} of ${C.sparks.length} data sparks collected. Take these habits into your next lesson.`;$('#overlay-extra').hidden=true;$('#start').textContent='Play again';$('#overlay').hidden=false;$('#debrief').hidden=false;$('#save-status').textContent=saved?'Game completed. Saved with your learning progress in this browser.':'Game completed for this session. Browser storage is unavailable.';$('#start').focus({preventScroll:true});}
  $('#start').addEventListener('click',launch);$('#pause').addEventListener('click',pause);
  $('#sound').addEventListener('click',()=>{sound=!sound;$('#sound').setAttribute('aria-pressed',String(sound));$('#sound').textContent=sound?'Sound on':'Sound off';if(sound)tone('spark');});
  $('#interact').addEventListener('click',()=>{if(state.phase==='playing'){input.interact=true;canvas.focus({preventScroll:true});}});
  const keys={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'jump',ArrowUp:'jump',KeyW:'jump'};
  document.addEventListener('keydown',e=>{if(e.code==='Escape'&&state.phase==='playing'){e.preventDefault();pause();return;}if(state.phase!=='playing'||document.activeElement?.closest('input,summary')||['BUTTON','A'].includes(document.activeElement?.tagName)&&e.code==='Space')return;const k=keys[e.code];if(k){e.preventDefault();input[k]=true;if(k==='jump'&&!e.repeat)jumpQueued=true;}if(e.code==='KeyE'&&!e.repeat){e.preventDefault();input.interact=true;}});
  document.addEventListener('keyup',e=>{if(keys[e.code])input[keys[e.code]]=false;});
  document.querySelectorAll('[data-hold]').forEach(b=>{
    b.addEventListener('pointerdown',e=>{if(state.phase!=='playing')return;e.preventDefault();b.setPointerCapture(e.pointerId);held.set(e.pointerId,b.dataset.hold);input[b.dataset.hold]=true;if(b.dataset.hold==='jump')jumpQueued=true;b.classList.add('active');});
    const release=e=>{held.delete(e.pointerId);input[b.dataset.hold]=[...held.values()].includes(b.dataset.hold);b.classList.remove('active');};
    b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);b.addEventListener('lostpointercapture',release);b.addEventListener('contextmenu',e=>e.preventDefault());
    b.addEventListener('keydown',e=>{if(!['Space','Enter'].includes(e.code)||state.phase!=='playing')return;e.preventDefault();input[b.dataset.hold]=true;if(b.dataset.hold==='jump')jumpQueued=true;b.classList.add('active');});
    b.addEventListener('keyup',e=>{if(!['Space','Enter'].includes(e.code))return;input[b.dataset.hold]=false;b.classList.remove('active');});
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('blur',pause);
  document.querySelectorAll('.lesson-links a').forEach(a=>a.addEventListener('click',()=>track('challenge_lesson_open')));
  document.addEventListener('click',e=>{if(e.target.closest('[data-action="privacy"]')){const d=document.querySelector('.site-footer details');d.open=true;d.scrollIntoView({block:'nearest'});}});
  function loop(now){const elapsed=Math.min((now-last)/1000||0,.1);last=now;if(state.phase==='playing'){accumulator+=elapsed;while(accumulator>=1/60){C.tick(state,{...input,jump:input.jump||jumpQueued});jumpQueued=false;input.interact=false;accumulator-=1/60;for(const e of new Set(state.events))tone(e);if(state.phase==='won'){won();break;}}sync();}draw();requestAnimationFrame(loop);}
  $('#start').disabled=true;Promise.all([atlas.decode(),city.decode()]).then(()=>{if(!frames.length)prepareFrames();$('#start').disabled=false;resize();}).catch(assetError);
  resize();requestAnimationFrame(loop);
})();
