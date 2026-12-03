const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../dist/assets/signal-run-core.js');
const playing=(assist=false)=>Object.assign(C.create(assist),{phase:'playing'});
function frames(s,n,input={}){for(let i=0;i<n;i++)C.tick(s,input);return s;}
function useAt(s,x){s.x=x-19;s.y=390;s.vy=0;frames(s,25);C.tick(s,{interact:true});}
test('running, jumping, landing, hazards and checkpoint recovery are physical game actions',()=>{
 const s=playing();frames(s,20);assert.equal(s.grounded,true);const start=s.x;frames(s,10,{right:true});assert.ok(s.x>start+40);C.tick(s,{jump:true});assert.ok(s.vy<0);assert.ok(s.y<390);frames(s,80);assert.equal(s.grounded,true);assert.equal(s.y,390);
 s.x=580;s.y=800;s.health=1;C.tick(s);assert.equal(s.x,95);assert.equal(s.health,3);assert.equal(s.falls,1);
 s.invulnerable=0;s.time=0;s.x=805;s.y=390;C.tick(s);assert.equal(s.health,2);frames(s,3);assert.equal(s.health,2);
});
test('gates require the correct cyber actions, not merely reaching the end',()=>{
 const s=playing();s.x=1630;s.y=300;frames(s,10,{right:true});assert.ok(s.x+s.w<=1635);
 useAt(s,945);assert.equal(s.flags.link,false);assert.ok(s.inspected.includes('bait'));useAt(s,945);assert.equal(s.flags.link,false);
 useAt(s,1325);assert.equal(s.flags.link,false);useAt(s,1325);assert.equal(s.flags.link,true);
 useAt(s,3510);assert.equal(s.flags.mfa,false);s.factors=['password'];useAt(s,3510);assert.equal(s.flags.mfa,false);s.factors.push('key');useAt(s,3510);assert.equal(s.flags.mfa,true);
 useAt(s,4310);useAt(s,4310);assert.equal(s.flags.patch,false);useAt(s,4740);assert.equal(s.flags.patch,false);useAt(s,4740);assert.equal(s.flags.patch,true);
 s.x=6200;s.y=380;C.tick(s);assert.equal(s.phase,'won');assert.ok(s.events.includes('won'));
});
test('pause freezes time, movement and inputs; relaxed mode changes protection',()=>{
 const s=playing(true);assert.equal(s.health,5);s.phase='paused';const old=JSON.stringify({...s,events:[]});frames(s,100,{right:true,jump:true,interact:true});assert.equal(JSON.stringify(s),old);
});
test('the whole level is reachable in both modes using movement, jump and interact only',()=>{
 for(const assist of [false,true]){
  const s=playing(assist);
  const go=(target,done)=>{let budget=1200;while(!done()&&budget--){const d=target-(s.x+s.w/2);C.tick(s,{right:d>6,left:d< -6,jump:Math.abs(d)>70,interact:Math.abs(d)<60});}assert.ok(done(),`Unreachable target ${target}`);};
  go(1325,()=>s.flags.link);go(2548,()=>s.factors.includes('password'));go(2778,()=>s.factors.includes('key'));go(3510,()=>s.flags.mfa);go(4740,()=>s.flags.patch);go(6200,()=>s.phase==='won');
  assert.equal(s.phase,'won');assert.ok(s.sparks.length>10);
 }
});
test('game progress preserves existing lessons, projects and backup fields without downgrading completion',()=>{
 const original={version:1,completed:['essentials-3'],known:['cia'],labs:['phishing'],quizzes:[{total:3,score:2}],lastLesson:'essentials-3',careers:{draft:'my work'},missions:{'fake-store':'complete'}};
 const next=C.recordProgress(original,'complete');assert.equal(next.missions['signal-run'],'complete');assert.equal(next.missions['fake-store'],'complete');assert.deepEqual(next.careers,original.careers);assert.deepEqual(next.completed,original.completed);assert.equal(original.missions['signal-run'],undefined);assert.equal(C.recordProgress(next,'started').missions['signal-run'],'complete');assert.equal(C.recordProgress(null,'started').version,1);
});
