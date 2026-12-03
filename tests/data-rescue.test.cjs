const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../dist/assets/data-rescue-core.js');
const playing=(assist=false)=>Object.assign(C.create(assist),{phase:'playing'});
const frames=(s,n,input={})=>{for(let i=0;i<n;i++)C.tick(s,input);};
function useAt(s,id){const t=C.terminals.find(t=>t.id===id);s.x=t.x-19;s.y=t.y-70;s.vy=0;s.interactCooldown=0;C.tick(s,{interact:true});}

test('Sam must contain, recover all pieces, and pass both restore checks before finishing',()=>{
 const s=playing();useAt(s,'reconnect');useAt(s,'reconnect');assert.equal(s.flags.contain,false);
 useAt(s,'isolate');assert.equal(s.flags.contain,false);useAt(s,'isolate');assert.equal(s.flags.contain,true);
 assert.equal(C.hazardActive(C.hazards[0],s),false);
 useAt(s,'mirror');useAt(s,'mirror');assert.equal(s.flags.recover,false);
 useAt(s,'vault');useAt(s,'vault');assert.equal(s.flags.recover,false);
 useAt(s,'open-file');assert.deepEqual(s.checks,[]);
 s.factors=['archive-a','archive-b'];useAt(s,'vault');assert.equal(s.flags.recover,false);
 s.factors.push('archive-c');useAt(s,'vault');assert.equal(s.flags.recover,true);
 useAt(s,'open-file');useAt(s,'open-file');assert.deepEqual(s.checks,['open']);assert.equal(s.flags.verify,false);
 s.x=6900;s.y=390;C.tick(s);assert.equal(s.phase,'playing');
 useAt(s,'compare');assert.equal(s.flags.verify,true);
 s.x=6900;s.y=390;C.tick(s);assert.equal(s.phase,'won');
});

test('moving lifts carry Sam through a full cycle and pause freezes them',()=>{
 const s=playing(),lift=C.platforms.find(p=>p.id==='archive-lift');
 s.x=lift.x+60;s.y=lift.y-s.h;s.grounded=true;s.support=lift.id;
 let high=s.y,low=s.y;
 for(let i=0;i<600;i++){
  C.tick(s);const p=C.platformsAt(s).find(p=>p.id===lift.id);
  assert.ok(Math.abs(s.y+s.h-p.y)<.01);assert.equal(s.support,lift.id);high=Math.min(high,s.y);low=Math.max(low,s.y);
 }
 assert.ok(low-high>100);
 s.phase='paused';const before=JSON.stringify({...s,events:[]});frames(s,120,{right:true,jump:true,interact:true});assert.equal(JSON.stringify(s),before);
});

test('both play modes are completable by real movement, jumping, lift riding and interaction',()=>{
 for(const assist of [false,true]){
  const s=playing(assist);
  const go=(target,done,walk=false)=>{
   let budget=2400;
   while(!done()&&budget--){const d=target-(s.x+s.w/2);C.tick(s,{right:d>6,left:d< -6,jump:!walk&&Math.abs(d)>70,interact:Math.abs(d)<60});}
   assert.ok(done(),`Unreachable target ${target}, relaxed=${assist}`);
  };
  go(1300,()=>s.flags.contain);
  go(2108,()=>s.factors.includes('archive-a'));
  go(2345,()=>s.x>2280&&s.grounded&&s.support==='archive-lift');
  // Ride without jumping before crossing to the archive's upper ledges.
  const before=s.y;frames(s,30);assert.notEqual(s.y,before);assert.equal(s.support,'archive-lift');
  go(2555,()=>s.x>2500&&s.grounded&&s.y<300);
  go(2640,()=>Math.abs(2640-(s.x+19))<7,true);
  go(2788,()=>s.factors.includes('archive-b'));
  go(3070,()=>s.x>3010&&s.grounded&&s.y<300);
  go(3338,()=>s.factors.includes('archive-c'));
  go(3880,()=>s.flags.recover);
  go(4890,()=>s.checks.includes('open'));
  go(5170,()=>s.x>5100&&s.grounded&&s.y<300);
  go(5400,()=>s.flags.verify);
  go(6900,()=>s.phase==='won');
  assert.equal(s.factors.length,3);assert.equal(s.checks.length,2);assert.ok(s.sparks.length>10);
 }
});

test('falls keep collected pieces and recovery checks; completion preserves other learning records',()=>{
 const s=playing(true);s.flags.contain=true;s.checkpoint=1680;s.factors=['archive-a'];s.checks=['open'];s.y=800;C.tick(s);
 assert.equal(s.x,1680);assert.equal(s.health,5);assert.deepEqual(s.factors,['archive-a']);assert.deepEqual(s.checks,['open']);
 const original={version:1,completed:['essentials-5'],known:['cia'],labs:[],quizzes:[],careers:{draft:'my work'},missions:{'signal-run':'complete','fake-store':'complete'}};
 const next=C.recordProgress(original,'complete');assert.equal(next.missions['data-rescue'],'complete');assert.equal(next.missions['signal-run'],'complete');assert.equal(next.missions['fake-store'],'complete');assert.deepEqual(next.careers,original.careers);assert.equal(original.missions['data-rescue'],undefined);assert.equal(C.recordProgress(next,'started').missions['data-rescue'],'complete');
});
