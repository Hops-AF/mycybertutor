/* Leo the lion + shared animation helpers (used by social.html).
   Extracted from index.html; mountLeo(parent) injects the SVG, drawLion(t, state) poses him for one frame. */

/* ---------- math / tween helpers ---------- */
const $=id=>document.getElementById(id);
const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x;
const P=(t,a,b)=>cl((t-a)/(b-a));
const lerp=(a,b,k)=>a+(b-a)*k;
const E={o:t=>1-Math.pow(1-t,3),io:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,
 back:t=>{const c1=1.8,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)}};
function S(el,{x=0,y=0,s=1,sx,sy,r=0,o=1}={}){el.style.transform=`translate(${x}px,${y}px) rotate(${r}deg) scale(${sx??s},${sy??s})`;el.style.opacity=o;}
/* appear: enter at a, exit at b */
function A(el,t,a,b=1e9,{dy=36,dx=0,sc=1,d=.6,r=0,ease=E.back}={}){
  if(typeof el==='string')el=$(el);
  const k=P(t,a,a+d),ke=ease(k),ko=E.io(P(t,b-.4,b));
  S(el,{x:dx*(1-ke),y:dy*(1-ke)-ko*16,s:lerp(sc,1,ke)*(1-.06*ko),r:r*(1-ke),o:Math.min(1,k*1.8)*(1-ko)});
  return k;
}

/* ---------- icons ---------- */
const ICONS={
 photo:'<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
 card:'<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19M6.5 15h4"/>',
 chat:'<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z"/>',
 id:'<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2.2"/><path d="M6 16c.8-1.6 5.2-1.6 6 0M14.5 10h3.5M14.5 13.5h3.5"/>',
 key:'<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M16 7l3 3M14 9l2 2"/>',
 phone:'<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
 finger:'<path d="M6.3 7.5A7 7 0 0 1 18.5 9M4.8 13.5A7.2 7.2 0 0 1 5 10.5M8 19.5c-.7-1.6-1-3.4-1-5.2a5 5 0 0 1 10 0c0 1 0 1.9-.2 2.8M12 14.3c0 2.6.5 4.8 1.6 6.6M15.8 20.6c.4-.8.7-1.6.9-2.5M9.8 11.2A2.6 2.6 0 0 1 14.5 13"/>',
 lock:'<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
 flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
 check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
 x:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
 arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3.5 7l8.5 6 8.5-6"/>',
 bulb:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
};
function injectIcons(root=document){root.querySelectorAll('[data-i]').forEach(el=>{if(el.firstElementChild&&el.firstElementChild.classList.contains('ico'))return;const w=['check','x'].includes(el.dataset.i)?2.8:2;el.insertAdjacentHTML('afterbegin',`<svg class="ico" viewBox="0 0 24 24" stroke-width="${w}">${ICONS[el.dataset.i]}</svg>`)})}

/* ---------- Leo (v4: the approved ChatGPT character art) ----------
   Leo is drawn from the traced character sheet (cast_art.js, made by trace_rig.py) and animated as a cut-out puppet:
   head layer (bob/tilt), a two-segment free arm with elbow + open/relaxed paws (armPose/pawMarkup; the other
   paw stays in his pocket), plus live
   overlays for talking, blinking, stern/surprised mouths and the sunglasses. Procedural rigs: leo.v2.js / leo.v3.js.
   Same API and rig space as before: 400x500 box, feet at (200,480), drawLion(t,state). Needs cast_art.js loaded first. */
const CAST_K=.89;
/* arm pose from one outward angle (0 = hanging, 90 = out sideways, 160 = raised): [upper arm, forearm] angles from
   straight down. Keyframed so arms bend naturally — relaxed hang, shrug, point/present, raised palm, wave. */
const ARMK=[[-40,-18,-40],[0,3,-2],[10,12,6],[40,24,48],[60,32,90],[96,6,70],[112,12,84],[120,16,128],[132,50,168],[145,88,178],[160,96,188],[178,100,204]];
function armPose(a){let i=0;while(i<ARMK.length-2&&a>ARMK[i+1][0])i++;const [a0,u0,f0]=ARMK[i],[a1,u1,f1]=ARMK[i+1],k=(a-a0)/(a1-a0);return [lerp(u0,u1,k),lerp(f0,f1,k)]}
/* tapered limb segment: circle r1 at (x1,y1) to circle r2 at (x2,y2), joined by the outer tangents */
function capsule(x1,y1,r1,x2,y2,r2){const L=Math.hypot(x2-x1,y2-y1)||1,nx=-(y2-y1)/L,ny=(x2-x1)/L,f=v=>v.toFixed(1);
  return `M${f(x1+nx*r1)} ${f(y1+ny*r1)} L${f(x2+nx*r2)} ${f(y2+ny*r2)} A${r2} ${r2} 0 0 0 ${f(x2-nx*r2)} ${f(y2-ny*r2)} L${f(x1-nx*r1)} ${f(y1-ny*r1)} A${r1} ${r1} 0 0 0 ${f(x1+nx*r1)} ${f(y1+ny*r1)}Z`}
/* Sam's puff sleeve in the upper arm's frame (shoulder joint at 0,0, arm toward +y): the dress fabric, its
   five-petal flowers and a gathered hem — rounded, so it reads right at any arm angle */
function puffMarkup(){
  const fl=(x,y,r,c)=>{let g='';for(let k=0;k<5;k++){const a=k/5*Math.PI*2-.4;g+=`<circle cx="${(x+Math.cos(a)*r*.6).toFixed(1)}" cy="${(y+Math.sin(a)*r*.6).toFixed(1)}" r="${(r*.5).toFixed(1)}" fill="${c}"/>`}
    return g+`<circle cx="${x}" cy="${y}" r="${(r*.32).toFixed(1)}" fill="rgb(244,208,96)"/>`};
  return `<circle cx="0" cy="3" r="17" fill="rgb(33,47,50)"/>
    <path d="M-17 -6 C-29 4 -31 30 -25.5 53 L25.5 53 C31 30 29 4 17 -6 C9 -13 -9 -13 -17 -6Z" fill="rgb(33,47,50)"/>
    <path d="M-17 -6 C-29 4 -31 30 -25.5 53 L-15 53 C-21 30 -20 6 -10 -9 Z" fill="rgb(25,36,39)"/>
    <ellipse cx="5" cy="23" rx="4.4" ry="1.9" transform="rotate(35 5 23)" fill="rgb(104,146,92)"/><ellipse cx="-11" cy="25" rx="3.6" ry="1.6" transform="rotate(-40 -11 25)" fill="rgb(104,146,92)"/>
    ${fl(-3,12,7,'rgb(224,116,89)')}${fl(12,32,5.4,'rgb(241,167,158)')}${fl(-14,37,4.2,'rgb(178,204,229)')}
    <circle cx="11" cy="4" r="1.7" fill="rgb(244,208,96)"/><circle cx="1" cy="42" r="1.5" fill="rgb(244,208,96)"/><circle cx="-18" cy="16" r="1.4" fill="rgb(241,167,158)"/>
    <path d="M-25 46 Q-19 52 -12.5 48 Q-6 53 0 48 Q6 53 12.5 48 Q19 52 25 46 L25.5 51 Q0 58 -25.5 51Z" fill="rgb(22,31,33)"/>`}
const PAW={leo:{paw:'rgb(250,189,116)',shade:'rgb(242,160,78)',pad:'rgb(130,68,30)',line:'rgb(214,138,68)'},
           sam:{paw:'rgb(249,192,131)',shade:'rgb(234,166,106)',pad:'rgb(232,146,140)',line:'rgb(222,150,112)'}};
/* two paw drawings in the hand's own frame (wrist at 0,0, fingers toward +y, thumb toward the body):
   'm' relaxed side view, 'p' open palm with pads (thumb on +x) */
function pawMarkup(k,id){const P=PAW[k],toes=[-13,-4.5,4.5,13];
  return `<g id="${id}m"><path d="M-16 -2 C-20 12 -19 30 -11 40 C-4 47 9 46 14 38 C19 29 19 12 15 -2 Z" fill="${P.paw}"/>
    <path d="M9 2 C14 14 15 28 10 39 C16 32 19 14 15 -2 Z" fill="${P.shade}"/>
    <ellipse cx="-15" cy="17" rx="7" ry="11" transform="rotate(14 -15 17)" fill="${P.paw}"/>
    <path d="M-9 11 Q-12 18 -10 25" stroke="${P.shade}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M-4 36 Q-3 41 -4 45 M4 37 Q5 42 4 45" stroke="${P.line}" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
  <g id="${id}p" opacity="0"><path d="M-17 -2 C-22 10 -22 26 -17 34 L17 34 C22 26 22 10 17 -2 Z" fill="${P.paw}"/>
    ${toes.map(x=>`<circle cx="${x}" cy="35" r="7.6" fill="${P.paw}"/>`).join('')}
    <ellipse cx="20" cy="11" rx="7" ry="11" transform="rotate(-28 20 11)" fill="${P.paw}"/>
    <path d="M-17 0 C-21 12 -21 24 -17 32" stroke="${P.shade}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
    <path d="M-11 21 C-13 13 -6 9 0 12 C6 9 13 13 11 21 C9 28 -9 28 -11 21Z" fill="${P.pad}"/>
    ${toes.map(x=>`<ellipse cx="${x}" cy="37" rx="3.7" ry="4.5" fill="${P.pad}"/>`).join('')}
    <ellipse cx="21.5" cy="12" rx="3" ry="4.2" transform="rotate(-28 21.5 12)" fill="${P.pad}"/></g>`}
function castMount(parent,who,pre){
  const A=window.ART[who],c=A.cfg,poly=P=>'M'+P.map(p=>p.join(' ')).join(' L')+'Z';
  const cuts=[...Object.values(c.arms).filter(a=>!a.skin).map(a=>a.poly),...Object.values(c.limbs).filter(L=>L.sleeve).map(L=>L.sleeve.poly)];
  let defs=A.defs+`<clipPath id="${pre}cBody"><path clip-rule="evenodd" d="M0 0H1536V1024H0Z ${cuts.map(poly).join(' ')}"/></clipPath>`;
  if(c.overlays)defs+=`<clipPath id="${pre}cSlv"><path d="${c.overlays.map(o=>poly(o.poly)).join(' ')}"/></clipPath>`;
  const [fx,fy]=c.foot;
  parent.insertAdjacentHTML('beforeend',`<svg id="${who==='leo'?'lion':'sam'}" class="abs" width="400" height="500" viewBox="0 0 400 500">
    <defs>${defs}</defs>
    <ellipse id="${pre}shadow" cx="200" cy="484" rx="${who==='leo'?110:96}" ry="12" fill="rgba(32,54,46,.16)"/>
    <g id="${pre}body" transform="translate(200,480) scale(${CAST_K}) translate(${-fx},${-fy})">
      ${c.backing||''}
      ${A.seq.map(([k,h])=>k==='h'?`<g class="${pre}hd">${h}</g>`:`<g clip-path="url(#${pre}cBody)">${h}</g>`).join('')}
      ${A.logo?`<g id="${pre}logo">${A.logo}</g>`:''}
      <g id="${pre}head"><rect x="${Math.min(...c.head.map(p=>p[0]))}" y="${Math.min(...c.head.map(p=>p[1]))}" width="${Math.max(...c.head.map(p=>p[0]))-Math.min(...c.head.map(p=>p[0]))}" height="${Math.max(...c.head.map(p=>p[1]))-Math.min(...c.head.map(p=>p[1]))}" fill="none"/><g id="${pre}face"></g></g>
      ${Object.entries(c.limbs).map(([k,L])=>`<g id="${pre}limb${k}">
        <clipPath id="${pre}cl${k}"><path id="${pre}clP${k}"/></clipPath>
        <path id="${pre}up${k}" fill="${L.color}"/><path id="${pre}fo${k}" fill="${L.color}"/>
        <path id="${pre}sh${k}" clip-path="url(#${pre}cl${k})" stroke="${L.shade}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
        ${L.cuff?`<path id="${pre}cf${k}" fill="${L.cuff}"/>`:''}
        <g id="${pre}paw${k}">${pawMarkup(L.hand,pre+'paw'+k)}</g>
        ${L.sleeve?`<g id="${pre}puff${k}">${puffMarkup()}</g>`:''}</g>`).join('')}
      ${c.overlays?`<g clip-path="url(#${pre}cSlv)">${A.sleeveSeq.map(([k,h])=>k==='h'?`<g class="${pre}hd">${h}</g>`:h).join('')}</g>`:''}
    </g></svg>`);
  for(const k in c.limbs)document.getElementById(pre+'paw'+k).dataset.qa='leo';   // paws join the layout audit
  // the head's QA box = the true bounds of the traced head shapes (not the rough cut-out outline)
  {let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;document.querySelectorAll(`#${who==='leo'?'lion':'sam'} .${pre}hd`).forEach(e=>{const b=e.getBBox();
    x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);x1=Math.max(x1,b.x+b.width);y1=Math.max(y1,b.y+b.height)});
   const r=document.querySelector(`#${pre}head > rect`);r.setAttribute('x',x0);r.setAttribute('y',y0);r.setAttribute('width',x1-x0);r.setAttribute('height',y1-y0);}
  // face overlays (sheet coords, inside the head so they move with it)
  const f=c.face,[mx,my]=f.mouth;let h='';
  h+=`<g id="${pre}mo" opacity="0"><ellipse cx="${mx}" cy="${my+1}" rx="${who==='leo'?21:22}" ry="10" fill="${f.muzzle}"/>
      <path id="${pre}moP" fill="${f.ink}"/><path id="${pre}moT" fill="${who==='leo'?'#d9705f':'#e0808a'}"/><path id="${pre}moL" stroke="${f.ink}" stroke-width="3.4" fill="none" stroke-linecap="round"/></g>`;
  f.eyes.forEach(([x,y],j)=>{const rx=who==='leo'?17:21,ry=who==='leo'?10:12;
    h+=`<g id="${pre}lid${j}" opacity="0" transform="translate(${x},${y}) rotate(${who==='leo'?(j?4:-2):(j?3:-3)})"><ellipse rx="${rx}" ry="${ry}" fill="${f.fur}"/>
      <path id="${pre}lidL${j}" d="M${-rx+1} 1 Q0 7 ${rx-1} 1" stroke="${f.ink}" stroke-width="3.6" fill="none" stroke-linecap="round"/></g>`;
    // shock (opt-in double-take): round, wide-open eyes drawn over the traced ones
    const iris=who==='leo'?'#e3a21f':'#6f9ac0',ex=who==='leo'?12.5:15,ey=who==='leo'?14:16;
    h+=`<g id="${pre}wide${j}" opacity="0" transform="translate(${x},${y-2}) rotate(${who==='leo'?(j?4:-2):(j?3:-3)})"><ellipse cx="${j?-2:2}" rx="${rx+7}" ry="${ry+5}" fill="${f.fur}"/>
      <ellipse rx="${ex}" ry="${ey}" fill="#fff" stroke="${f.ink}" stroke-width="3"/><circle cx="${j?-2:2}" cy="1" r="${ex*.58}" fill="${iris}"/><circle cx="${j?-2:2}" cy="1" r="${ex*.32}" fill="#141010"/><circle cx="${j?1:5}" cy="-3" r="${ex*.17}" fill="#fff"/></g>`;});
  document.getElementById(pre+'face').innerHTML=h;
}
/* per-frame puppet pose shared by Leo and Sam */
function castPose(t,st,who,pre,ph0){
  const g=id=>document.getElementById(pre+id),c=window.ART[who].cfg;
  const s=st.s,air=st.air||0,land=st.land||0,env=st.env||0,talk=env>0.04,fl=st.flip?-1:1,look=(st.look||0)*fl;
  const sy=1+.05*air-.07*land, sx=1-.03*air+.06*land;
  // flip: mirror the whole puppet (faces left) — the free arm then plays the other arm's part, the logo stays readable
  document.getElementById(who==='leo'?'lion':'sam').style.transform=`translate(${st.x-200*s*sx*fl}px,${st.y-480*s*sy}px) scale(${s*sx*fl},${s*sy})`;
  if(g('logo')){const L=c.logo,lx=(L[0]+L[2])/2;g('logo').setAttribute('transform',fl<0?`translate(${2*lx},0) scale(-1,1)`:'')}
  g('shadow').setAttribute('opacity',1-air*.6);
  let arms=fl<0?[-st.arms[1],-st.arms[0]]:st.arms;if(air>0)arms=[lerp(arms[0],60,air),lerp(arms[1],-60,air)];
  for(const k in c.limbs){const L=c.limbs[k],sd=L.side,[px,py]=L.pivot;
    const [u,f]=armPose(k==='A'?arms[0]:-arms[1]);   // lesson angle -> outward angle -> shoulder + forearm angles
    if(L.sleeve)g('puff'+k).setAttribute('transform',`translate(${px},${py}) rotate(${(-sd*u).toFixed(1)}) scale(${sd*L.sleeve.puff},${L.sleeve.puff})`);   // puff sleeve rides on the upper arm
    const dir=a=>[sd*Math.sin(a*Math.PI/180),Math.cos(a*Math.PI/180)],du=dir(u),df=dir(f);
    const ex=px+du[0]*L.up,ey=py+du[1]*L.up,wx=ex+df[0]*L.fore,wy=ey+df[1]*L.fore;
    const [r0,r1,r2]=L.r;
    const st=L.sleeve?20:0;                           // in a sleeve the arm starts inside it, so its top never peeks out at the shoulder
    const sx0=px+du[0]*st,sy0=py+du[1]*st;
    const cu=capsule(sx0,sy0,r0,ex,ey,r1),cf=capsule(ex,ey,r1,wx,wy,r2);
    g('up'+k).setAttribute('d',cu);g('fo'+k).setAttribute('d',cf);g('clP'+k).setAttribute('d',cu+' '+cf);
    // underside shade: one continuous band along the inner/under edge, clipped to the arm's outline
    const nrm=(x1,y1,x2,y2)=>{const L2=Math.hypot(x2-x1,y2-y1)||1;return [-(y2-y1)/L2*sd,(x2-x1)/L2*sd]};
    const n1=nrm(px,py,ex,ey),n2=nrm(ex,ey,wx,wy),ne=[(n1[0]+n2[0])/2,(n1[1]+n2[1])/2],o=r1*.95,f1=v=>v.toFixed(1);
    g('sh'+k).setAttribute('d',`M${f1(sx0+n1[0]*o)} ${f1(sy0+n1[1]*o)} L${f1(ex+ne[0]*o)} ${f1(ey+ne[1]*o)} L${f1(wx+n2[0]*o)} ${f1(wy+n2[1]*o)}`);
    g('sh'+k).setAttribute('stroke-width',(r1*.75).toFixed(1));
    if(L.cuff){const cx0=wx-df[0]*13,cy0=wy-df[1]*13,nx=-df[1],ny=df[0],w=r2+1.5;
      g('cf'+k).setAttribute('d',`M${(cx0+nx*w).toFixed(1)} ${(cy0+ny*w).toFixed(1)} L${(wx+nx*w).toFixed(1)} ${(wy+ny*w).toFixed(1)} L${(wx-nx*w).toFixed(1)} ${(wy-ny*w).toFixed(1)} L${(cx0-nx*w).toFixed(1)} ${(cy0-ny*w).toFixed(1)}Z`)}
    g('paw'+k).setAttribute('transform',`translate(${wx.toFixed(1)},${wy.toFixed(1)}) rotate(${(-sd*f).toFixed(1)}) scale(${sd*L.hs},${L.hs})`);
    const open=cl((f-50)/18);                          // hanging: relaxed side paw; raised/presenting: open palm, pads forward
    g('paw'+k+'m').setAttribute('opacity',1-open);g('paw'+k+'p').setAttribute('opacity',open);
    g('paw'+k+'m').style.display=open>=1?'none':'';g('paw'+k+'p').style.display=open<=0?'none':'';   // hidden variant stays out of the QA bbox
  }
  const bob=Math.sin(t*2.2+ph0)*1.8-env*3, tilt=Math.sin(t*1.3+ph0)*1.5+look*.3+(st.tilt||0);   // gentle: the head stays seated on the body
  const [nx,ny]=c.neck;
  const ht=`translate(${look*.6},${bob}) rotate(${tilt} ${nx} ${ny})`;
  g('head').setAttribute('transform',ht);
  document.querySelectorAll(`#${who==='leo'?'lion':'sam'} .${pre}hd`).forEach(e=>e.setAttribute('transform',ht));
  // blink (or the happy closed-eye smile)
  const ph=(t+.3+ph0)%3.6;const blink=ph<.14, hap=st.happy&&!talk;
  const half=st.annoyed&&!blink&&!hap;   // annoyed: heavy half-closed lids (unimpressed)
  const shock=st.shock&&!hap;[0,1].forEach(j=>{const w=g('wide'+j);if(w)w.setAttribute('opacity',shock&&!blink?1:0)});
  [0,1].forEach(j=>{const L=g('lid'+j);L.dataset.base=L.dataset.base||L.getAttribute('transform');
    L.setAttribute('opacity',blink||hap||half?1:0);
    const rx=who==='leo'?16:20,ry=who==='leo'?10:12;L.setAttribute('transform',L.dataset.base+(half?` translate(0 ${-ry*1.12})`:''));
    g('lidL'+j).setAttribute('d',hap?`M${-rx} 4 Q0 -8 ${rx} 4`:half?`M${-rx-1} ${ry*.86} Q0 ${ry*1.0} ${rx+1} ${ry*.86}`:`M${-rx} 1 Q0 7 ${rx} 1`);});
  // mouth: the traced smile at rest; live overlay when talking / surprised / stern / worried
  const [mx,my]=c.face.mouth;
  let m=talk?Math.min(1,env*1.15):st.surprised?.5:0;
  const flat=!talk&&!st.surprised&&(st.stern||st.worried);
  g('mo').setAttribute('opacity',m>0||flat?1:0);
  const w=who==='leo'?16:14;
  g('moP').setAttribute('d',m>0?`M${mx-w} ${my-3} Q${mx} ${my-6-2*m} ${mx+w} ${my-4} Q${mx+2} ${my+4+20*m} ${mx-w} ${my-3}Z`:'');
  g('moT').setAttribute('d',m>.35?`M${mx-8} ${my+1+14*m} Q${mx} ${my-5+10*m} ${mx+9} ${my+14*m} Q${mx+1} ${my+5+16*m} ${mx-8} ${my+1+14*m}Z`:'');
  g('moL').setAttribute('d',flat?(st.worried?`M${mx-10} ${my+3} Q${mx} ${my-4} ${mx+10} ${my+3}`:`M${mx-13} ${my} Q${mx} ${my+2} ${mx+13} ${my-1}`):'');
}

function mountLeo(parent){
  castMount(parent,'leo','l');
  const [a,b]=window.ART.leo.cfg.face.eyes,cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;
  document.getElementById('lhead').insertAdjacentHTML('beforeend',`<g transform="translate(${cx},${cy+2}) rotate(8)"><g id="lshades" opacity="0">
    <path d="M-60 -4 L-48 -3 M60 -4 L48 -3" stroke="#0f2a22" stroke-width="4" stroke-linecap="round"/>
    <path d="M-5 -2 Q0 -6 5 -2" stroke="#0f2a22" stroke-width="4" fill="none"/>
    <path d="M-49 -7 H-5 Q-2 -7 -3 -3 L-5 8 Q-8 18 -18 18 H-35 Q-47 18 -49 6Z" fill="#0f2a22"/>
    <path d="M49 -7 H5 Q2 -7 3 -3 L5 8 Q8 18 18 18 H35 Q47 18 49 6Z" fill="#0f2a22"/>
    <g stroke="#d8ecac" stroke-linecap="round" opacity=".85"><path d="M-40 -1 L-31 9" stroke-width="3"/><path d="M14 -1 L23 9" stroke-width="3"/></g>
  </g></g>`);
}

/* state: {x,y,s,air,land,arms:[a,b],look,env,surprised,stern,smile,shades} — arm a stays in his pocket */
function drawLion(t,st){
  castPose(t,st,'leo','l',0);
  const sk=E.back(st.shades||0);
  $('lshades').setAttribute('transform',`translate(0,${-170*(1-sk)})`);
  $('lshades').setAttribute('opacity',cl((st.shades||0)*6));
}

/* ---------- QA audit (render.py audit) ----------
   Elements tagged data-qa="text|bubble|badge|leo" are checked every frame for: leaving the stage,
   text/bubble/badge outside the platform safe zone (window.QA_SAFE), clipped text (overflow), and
   overlaps between any two of them (text-on-text, bubble on Leo's mane, ...). data-qa-allow="idA idB"
   whitelists an intended overlap. */
function qaVisible(el){let e=el,o=1;while(e&&e!==document.body){const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none')return false;o*=+cs.opacity;e=e.parentElement}return o>.35}
window.qaAudit=function(){
  const stg=document.getElementById('stage'),sr=stg.getBoundingClientRect(),K=sr.width/stg.offsetWidth,W=stg.offsetWidth,H=stg.offsetHeight;
  const safe=window.QA_SAFE||{x0:0,y0:0,x1:W,y1:H};
  const items=[...document.querySelectorAll('[data-qa]')].filter(qaVisible).map(el=>{const r=el.getBoundingClientRect();
    return{id:el.id||el.dataset.qa,kind:el.dataset.qa,el,x:(r.left-sr.left)/K,y:(r.top-sr.top)/K,w:r.width/K,h:r.height/K}}).filter(a=>a.w>2&&a.h>2);
  const out=[];
  for(const a of items){
    const inFrame='qaSlide' in a.el.dataset;   // lives on a screen sliding inside a clipping frame (hidden when outside it)
    if(!inFrame&&(a.x<-2||a.y<-2||a.x+a.w>W+2||a.y+a.h>H+2))out.push('offstage:'+a.id);
    if(!inFrame&&a.kind!=='leo'&&(a.x<safe.x0||a.y<safe.y0||a.x+a.w>safe.x1||a.y+a.h>safe.y1))out.push('unsafe-zone:'+a.id);
    if(a.kind==='text'){ // truly clipped: cut by its own overflow box, or by an ancestor that hides overflow
      const cs=getComputedStyle(a.el);
      if(cs.overflow!=='visible'&&!('qaNoclip' in a.el.dataset)&&(a.el.scrollWidth>a.el.clientWidth+2||a.el.scrollHeight>a.el.clientHeight+2))out.push('clipped:'+a.id);
      if(!('qaSlide' in a.el.dataset))  // data-qa-slide: lives on a screen that slides in under a clipping frame (e.g. a phone)
      for(let e=a.el.parentElement;e&&e!==stg;e=e.parentElement){if(getComputedStyle(e).overflow==='visible')continue;
        const r=e.getBoundingClientRect(),q=a.el.getBoundingClientRect();
        if(q.left<r.left-2||q.right>r.right+2||q.top<r.top-2||q.bottom>r.bottom+2){out.push('clipped:'+a.id);break}}
    }
  }
  const allow=new Set();document.querySelectorAll('[data-qa-allow]').forEach(e=>{const[p,q]=e.dataset.qaAllow.split(' ');allow.add(p+'|'+q);allow.add(q+'|'+p)});
  for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){const a=items[i],b=items[j];
    if(a.el.contains(b.el)||b.el.contains(a.el)||allow.has(a.id+'|'+b.id))continue;
    if(a.kind==='leo'&&b.kind==='leo'&&a.el.ownerSVGElement&&a.el.ownerSVGElement===b.el.ownerSVGElement)continue;   // a character's own paw by its own head
    const ox=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),oy=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
    const tol=(a.kind==='leo'||b.kind==='leo')?14:6;
    if(ox>tol&&oy>tol)out.push('overlap:'+[a.id,b.id].sort().join('+'));}
  return out;
};
