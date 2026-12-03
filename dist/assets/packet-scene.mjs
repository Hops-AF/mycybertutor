import * as THREE from '/hero/vendor/three.r169.module.min.js';

// Rendering only: the lesson state and evidence live in packet-core.mjs.
export function createNetwork(host, {onSelect, onFallback, reduced = false}) {
  const renderer = new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.setClearColor(0xf3f6ed,0);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');host.prepend(canvas);
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-8,8,5,-5,.1,100);
  camera.position.set(8,16,23);camera.lookAt(0,.1,.15);
  scene.add(new THREE.HemisphereLight(0xffffff,0xc2cdb8,2.5));
  const sun=new THREE.DirectionalLight(0xfff8e7,3.3);sun.position.set(-5,12,8);sun.castShadow=true;
  sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-9,right:9,top:8,bottom:-7,near:1,far:35});sun.shadow.bias=-.0008;sun.shadow.normalBias=.04;scene.add(sun);
  const mats=new Map();
  const mat=color=>{if(!mats.has(color))mats.set(color,new THREE.MeshStandardMaterial({color,roughness:.7,metalness:.03}));return mats.get(color);};
  function box(parent,w,h,d,x,y,z,color){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  function round(parent,w,d,r,height,x,y,z,color){const shape=new THREE.Shape();shape.moveTo(-w/2+r,-d/2);shape.lineTo(w/2-r,-d/2);shape.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r);shape.lineTo(w/2,d/2-r);shape.quadraticCurveTo(w/2,d/2,w/2-r,d/2);shape.lineTo(-w/2+r,d/2);shape.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r);shape.lineTo(-w/2,-d/2+r);shape.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2);
    const m=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.04,bevelThickness:.04,curveSegments:6}),mat(color));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  function ball(parent,r,x,y,z,color){const m=new THREE.Mesh(new THREE.SphereGeometry(r,20,12),mat(color));m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
  function tube(parent,points,color,r=.035){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'catmullrom',.15);const m=new THREE.Mesh(new THREE.TubeGeometry(curve,30,r,8,false),mat(color));m.castShadow=true;parent.add(m);return m;}
  round(scene,14.4,7.3,.9,.15,0,-.22,0.2,0xe4ebd8);
  round(scene,14.55,7.45,1,.10,0,-.36,.2,0xd4dec8);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.13}));ground.rotation.x=-Math.PI/2;ground.position.y=-.38;ground.receiveShadow=true;scene.add(ground);
  // Subtle physical-grid marks make the network feel like a tabletop model.
  const dots=[];for(let x=-6.5;x<=6.5;x+=.55)for(let z=-2.8;z<3.4;z+=.55)dots.push(x,-.02,z);
  const gridGeo=new THREE.BufferGeometry();gridGeo.setAttribute('position',new THREE.Float32BufferAttribute(dots,3));scene.add(new THREE.Points(gridGeo,new THREE.PointsMaterial({color:0xc1cfb6,size:.028,sizeAttenuation:true})));
  const pos={laptop:[-5,0,1.55],router:[-1.65,0,1.55],internet:[1.7,0,1.55],website:[5.1,0,1.55],dns:[.1,0,-2.1]};
  const names={laptop:['Your laptop','THE REQUEST STARTS HERE'],router:['Router + firewall','ROUTE · CHECK'],internet:['The Internet','MANY NETWORKS'],website:['Website','203.0.113.20'],dns:['DNS resolver','NAME → ADDRESS']};
  const groups={},pickables=[],rings={};
  const labels=host.querySelector('.map-labels');
  for(const [id,[x,y,z]] of Object.entries(pos)){
    const g=new THREE.Group();g.position.set(x,y,z);g.userData.node=id;scene.add(g);groups[id]=g;
    round(g,2.3,1.8,.27,.13,0,0,0,0xf8faef);
    const ring=new THREE.Mesh(new THREE.RingGeometry(1.1,1.16,48),new THREE.MeshBasicMaterial({color:0x4f9b68,transparent:true,opacity:0,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.18;g.add(ring);rings[id]=ring;
    const hit=box(g,2.5,2,2,0,.8,0,0xffffff);hit.material=new THREE.MeshBasicMaterial({visible:false});hit.userData.node=id;pickables.push(hit);
    const label=document.createElement('div');label.className='map-label';label.dataset.label=id;label.innerHTML=names[id][0]+'<small>'+names[id][1]+'</small>';labels.append(label);
  }
  const laptop=groups.laptop;
  round(laptop,1.65,1.1,.08,.1,0,.2,.18,0x315b48);
  const lid=new THREE.Group();lid.position.set(0,.25,-.28);lid.rotation.x=-.16;laptop.add(lid);
  box(lid,1.65,1.09,.11,0,.55,0,0x285441);box(lid,1.44,.86,.018,0,.57,.065,0xd9eccd);
  box(lid,1.23,.07,.02,0,.87,.08,0x739a6e);box(lid,.72,.08,.02,-.21,.62,.08,0x34805c);box(lid,1.08,.035,.02,-.03,.46,.08,0x93b48a);box(lid,.8,.035,.02,-.17,.35,.08,0x93b48a);
  for(let row=0;row<3;row++)for(let col=0;col<8;col++)box(laptop,.12,.015,.09,-.55+col*.155,.315,.0+row*.15,0x64836c);
  box(laptop,.4,.012,.19,0,.316,.65,0x72967a);
  const router=groups.router;round(router,1.7,1,.15,.35,0,.22,.06,0xf7e8c8);
  box(router,1.5,.06,.65,0,.63,.05,0xe7c46f);
  for(const x of [-.62,.62]){box(router,.07,.8,.07,x,.99,-.28,0x8c7449);ball(router,.048,x,1.4,-.28,0x8c7449);}
  const linkLight=ball(router,.055,-.48,.48,.58,0x3e8f61);for(const x of [-.15,.12,.39])box(router,.13,.07,.025,x,.47,.58,0xb48a3f);
  // A literal small gate stands for the firewall beside the router.
  for(const x of [-.43,.43])box(router,.08,.46,.08,x,.85,.65,0x9b6d29);box(router,.94,.08,.08,0,1.1,.65,0x9b6d29);
  const gate=box(router,.7,.06,.06,0,.9,.66,0xa47732);
  const internet=groups.internet;
  const globe=new THREE.Mesh(new THREE.SphereGeometry(.67,24,18),new THREE.MeshStandardMaterial({color:0x70a58c,roughness:.35,transparent:true,opacity:.18}));globe.position.y=.96;internet.add(globe);
  for(const [rotation,r] of [[[0,0,0],.69],[[Math.PI/2,0,0],.69],[[0,Math.PI/2,0],.69]]){const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.018,6,52),mat(0x4d8971));ring.position.y=.96;ring.rotation.set(...rotation);internet.add(ring);}
  box(internet,.07,.32,.07,0,.34,0,0x739c82);
  const dns=groups.dns;round(dns,1.4,1,.13,.28,0,.2,0,0xaca0c5);
  for(let i=0;i<3;i++){const c=box(dns,1.28,.65,.09,-.12+i*.12,.76+i*.12,-.3+i*.25,[0xc5bbdb,0xd7d0e6,0xeeeaf6][i]);c.rotation.z=-.08+i*.04;box(dns,.7,.05,.02,-.01+i*.12,.85+i*.12,-.24+i*.25,0x8876a4);box(dns,.4,.05,.02,-.16+i*.12,.69+i*.12,-.24+i*.25,0xaca0c5);}
  const web=groups.website;round(web,1.1,.9,.1,1.45,0,.2,0,0x346e54);
  for(let i=0;i<3;i++){box(web,.86,.28,.04,0,.55+i*.39,.49,0x25543f);ball(web,.037,-.29,.55+i*.39,.52,0xb9e39a);box(web,.32,.035,.02,.14,.55+i*.39,.52,0x84ac7b);}
  // Paths sit on the tabletop; DNS branches away from the website route.
  const at=id=>[pos[id][0],.1,pos[id][2]];
  const cable=new THREE.Group();scene.add(cable);
  tube(cable,[[-3.85,.13,1.55],[-3.35,.13,1.55],[-2.8,.13,1.55]],0x739d78,.05);
  tube(cable,[[-3.35,.13,1.55],[-2.8,.13,1.55]],0x739d78,.055);
  // The full cable is hidden when broken, leaving two disconnected ends.
  const broken=new THREE.Group();scene.add(broken);tube(broken,[[-3.85,.13,1.55],[-3.5,.13,1.55],[-3.35,.13,1.95]],0xb77a4b,.05);tube(broken,[[-2.8,.13,1.55],[-3.04,.13,1.55]],0xb77a4b,.05);
  for(const [a,b] of [['router','internet'],['internet','website'],['internet','dns']]){const p1=at(a),p2=at(b);tube(scene,[p1,[(p1[0]+p2[0])/2,.1,(p1[2]+p2[2])/2],p2],a==='internet'&&b==='dns'?0xb8accb:0x91ad84,.045);}
  const parcel=new THREE.Group();round(parcel,.29,.23,.04,.22,0,0,0,0xe6ad38);box(parcel,.035,.24,.25,0,.12,0,0xffe8a1);scene.add(parcel);parcel.visible=false;
  const halo=new THREE.Mesh(new THREE.RingGeometry(.2,.27,28),new THREE.MeshBasicMaterial({color:0xe6b04d,transparent:true,opacity:.35,side:THREE.DoubleSide}));halo.rotation.x=-Math.PI/2;scene.add(halo);halo.visible=false;
  let selected='laptop',paused=reduced,visible=true,diagram=false,motion=null,raf=0,last=0,disposed=false;
  const ray=new THREE.Raycaster(),mouse=new THREE.Vector2();
  function render(){renderer.render(scene,camera);}
  function resize(){const {width,height}=host.getBoundingClientRect();if(!width||!height)return;renderer.setSize(width,height,false);const aspect=width/height,h=Math.max(8.1,(aspect<1.6?15.8:13.9)/aspect);camera.left=-h*aspect/2;camera.right=h*aspect/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix();for(const [id,[x,y,z]] of Object.entries(pos)){const v=new THREE.Vector3(x,.08,z+1.08).project(camera),label=labels.querySelector(`[data-label="${id}"]`);label.style.left=`${(v.x+1)/2*width}px`;label.style.top=`${(-v.y+1)/2*height}px`;}render();}
  function select(id){selected=id;for(const key of Object.keys(groups)){rings[key].material.opacity=key===id?.7:0;labels.querySelector(`[data-label="${key}"]`).classList.toggle('selected',key===id);}render();}
  function position(t){if(!motion)return;const i=Math.min(motion.points.length-2,Math.floor(t));const p=motion.points[i].clone().lerp(motion.points[i+1],Math.min(1,t-i));parcel.position.copy(p);parcel.rotation.y=t*.6;halo.position.set(p.x,.16,p.z);}
  function tick(now){raf=0;if(disposed||!motion||paused||!visible||diagram)return;const dt=last?Math.min((now-last)/1000,.05):0;last=now;motion.t+=dt*1.65;position(Math.min(motion.t,motion.points.length-1));render();if(motion.t<motion.points.length-1)raf=requestAnimationFrame(tick);else{motion=null;last=0;}}
  function wake(){last=0;if(!raf&&motion&&!paused&&visible&&!diagram)raf=requestAnimationFrame(tick);}
  function flow(path){if(raf)cancelAnimationFrame(raf);raf=0;last=0;if(!path.length){parcel.visible=false;halo.visible=false;motion=null;render();return;}const points=path.map(id=>new THREE.Vector3(pos[id][0],.5,pos[id][2]));if(points.length===1)points.push(points[0].clone());motion={points,t:0};parcel.visible=true;halo.visible=true;if(paused||diagram){position(points.length-1);motion=null;render();}else{position(0);wake();}}
  function click(e){if(diagram||e.button!==0)return;const rect=canvas.getBoundingClientRect();mouse.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(mouse,camera);const hit=ray.intersectObjects(pickables)[0];if(hit)onSelect(hit.object.userData.node);}
  function move(e){const rect=canvas.getBoundingClientRect();mouse.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(mouse,camera);canvas.style.cursor=ray.intersectObjects(pickables).length?'pointer':'default';}
  function lost(e){e.preventDefault();onFallback('3D is unavailable. The diagram and every activity control still work.');}
  canvas.addEventListener('click',click);canvas.addEventListener('pointermove',move);canvas.addEventListener('webglcontextlost',lost);
  const ro=new ResizeObserver(resize);ro.observe(host);
  const io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting&&!document.hidden;wake();});io.observe(host);
  const visibility=()=>{visible=!document.hidden;wake();};document.addEventListener('visibilitychange',visibility);
  select(selected);resize();
  return {
    select,
    work(enabled,connected){labels.querySelector('[data-label="website"]').innerHTML=enabled?'Team portal<small>10.20.0.20 · PRIVATE</small>':'Website<small>203.0.113.20</small>';labels.querySelector('[data-label="internet"]').innerHTML=enabled?`Work gateway<small>${connected?'VPN CONNECTED':'VPN DISCONNECTED'}</small>`:'The Internet<small>MANY NETWORKS</small>';globe.material.color.setHex(enabled?0x8272b4:0x70a58c);render();},
    update({link=true,blocked=false}){cable.visible=link;broken.visible=!link;linkLight.material=mat(link?0x3e8f61:0xbc673d);gate.rotation.z=blocked?0:Math.PI/3;gate.material=mat(blocked?0xaf6843:0x689354);render();},
    flow,
    pause(value){paused=value;if(paused&&raf){cancelAnimationFrame(raf);raf=0;}else wake();render();},
    diagram(value){diagram=value;if(value&&raf){cancelAnimationFrame(raf);raf=0;}if(!value){resize();wake();}},
    dispose(){disposed=true;if(raf)cancelAnimationFrame(raf);ro.disconnect();io.disconnect();document.removeEventListener('visibilitychange',visibility);canvas.removeEventListener('click',click);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('webglcontextlost',lost);scene.traverse(o=>{o.geometry?.dispose();if(o.material&&!mats.has(o.material.color?.getHex()))o.material.dispose?.();});for(const m of mats.values())m.dispose();renderer.dispose();canvas.remove();labels.replaceChildren();}
  };
}
