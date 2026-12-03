/* SOC Shift: deterministic, local-only training rules. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SOCShiftCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const safeNote=value=>typeof value==='string'?value.slice(0,2000):'';
  const own=(o,k)=>o&&Object.prototype.hasOwnProperty.call(o,k);
  const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every(x=>b.includes(x));
  const blank=()=>({opened:[],pinned:[],answers:{},attempts:{},passed:{},step:0,note:'',noteReviewed:false,completed:false});
  function create(data){return {version:1,started:false,active:0,cases:Object.fromEntries(data.levels.map(l=>[l.id,blank()])),showResults:false};}
  function accessible(s,index){return Number.isInteger(index)&&index>=0&&index<Object.keys(s.cases).length&&Object.values(s.cases).slice(0,index).every(c=>c.completed);}
  function get(s,d,id){const index=d.levels.findIndex(l=>l.id===id);return index>=0&&accessible(s,index)?[d.levels[index],s.cases[id]]:null;}
  function openRecord(s,d,id,record){const pair=get(s,d,id);if(!pair||!pair[0].evidence.some(e=>e.id===record))return false;const c=pair[1];if(!c.completed&&!c.opened.includes(record))c.opened.push(record);return true;}
  function togglePin(s,d,id,record){const pair=get(s,d,id);if(!pair)return false;const c=pair[1];if(c.completed||!c.opened.includes(record)||!pair[0].evidence.some(e=>e.id===record))return false;const at=c.pinned.indexOf(record);if(at>=0)c.pinned.splice(at,1);else{if(c.pinned.length>=4)return false;c.pinned.push(record);}return true;}
  function choose(s,d,id,stepId,optionId){const pair=get(s,d,id);if(!pair)return false;const [l,c]=pair,step=l.steps[c.step];if(c.completed||!step||step.id!==stepId||c.passed[stepId]||!step.options.some(o=>o.id===optionId))return false;
    const values=c.answers[stepId]||[];c.answers[stepId]=step.kind==='multiple'?(values.includes(optionId)?values.filter(x=>x!==optionId):[...values,optionId]):[optionId];return true;}
  function submit(s,d,id){const pair=get(s,d,id);if(!pair)return {ok:false,message:'Open the available case first.'};const [l,c]=pair,step=l.steps[c.step];if(!step||c.completed||c.passed[step.id])return {ok:false,message:'This decision has already been recorded.'};
    if(c.opened.length<2||!c.pinned.length)return {ok:false,message:'Open at least two evidence records and pin one supporting record before submitting.'};
    const chosen=c.answers[step.id]||[];if(!chosen.length)return {ok:false,message:'Choose a response before submitting.'};
    const correct=same(chosen,step.correct);c.attempts[step.id]=Math.min(99,(c.attempts[step.id]||0)+1);if(correct)c.passed[step.id]=true;
    return {ok:true,correct,message:correct?'Decision recorded.':'Reconsider with the evidence.',feedback:step.options.filter(o=>chosen.includes(o.id)).map(o=>o.feedback).join(' '),explanation:step.explanation};}
  function advance(s,d,id){const pair=get(s,d,id);if(!pair)return false;const [l,c]=pair;if(c.completed||!c.passed[l.steps[c.step]?.id]||c.step>=l.steps.length-1)return false;c.step++;return true;}
  function score(s,d,id){const l=d.levels.find(l=>l.id===id),c=s.cases[id];if(!l||!c)return {evidence:0,decisions:0,total:0};
    const relevant=c.pinned.filter(x=>l.requiredEvidence.includes(x)).length;
    const evidence=Math.round(20*relevant/l.requiredEvidence.length);
    const decisions=l.steps.reduce((n,step)=>n+(c.passed[step.id]?(c.attempts[step.id]===1?10:5):0),0);
    return {evidence,decisions,total:evidence+decisions};}
  function finish(s,d,id){const pair=get(s,d,id);if(!pair)return null;const [l,c]=pair;if(c.completed||!c.pinned.length||!l.steps.every(step=>c.passed[step.id])||(l.requiresHandoff&&(!c.note.trim()||!c.noteReviewed)))return null;c.completed=true;return score(s,d,id);}
  function totals(s,d){const done=d.levels.filter(l=>s.cases[l.id]?.completed);const out=done.reduce((sum,l)=>{const r=score(s,d,l.id);for(const k of ['evidence','decisions','total'])sum[k]+=r[k];return sum;},{evidence:0,decisions:0,total:0});return {...out,completed:done.length,maximum:d.levels.length*50};}
  function restore(raw,d){const s=create(d);if(!raw||raw.version!==1)return s;s.started=raw.started===true;let unlocked=true;
    for(const l of d.levels){const r=own(raw.cases,l.id)&&raw.cases[l.id],c=s.cases[l.id];if(!r||!unlocked){unlocked=false;continue;}
      const valid=new Set(l.evidence.map(e=>e.id));c.opened=Array.isArray(r.opened)?[...new Set(r.opened.filter(id=>valid.has(id)))]:[];
      c.pinned=Array.isArray(r.pinned)?[...new Set(r.pinned.filter(id=>c.opened.includes(id)))].slice(0,4):[];c.note=safeNote(r.note);c.noteReviewed=r.noteReviewed===true&&Boolean(c.note.trim());
      let sequential=true;
      for(const step of l.steps){const ids=new Set(step.options.map(o=>o.id));const choices=own(r.answers,step.id)&&r.answers[step.id];c.answers[step.id]=Array.isArray(choices)?[...new Set(choices.filter(id=>ids.has(id)))].slice(0,step.kind==='multiple'?ids.size:1):[];
        const n=own(r.attempts,step.id)&&r.attempts[step.id];c.attempts[step.id]=Number.isInteger(n)&&n>0?Math.min(n,99):0;
        if(sequential&&own(r.passed,step.id)&&r.passed[step.id]===true&&c.attempts[step.id]>0&&same(c.answers[step.id],step.correct)&&c.opened.length>=2&&c.pinned.length){c.passed[step.id]=true;}else sequential=false;
      }
      const first=l.steps.findIndex(step=>!c.passed[step.id]);const requested=Number.isInteger(r.step)?r.step:0;
      c.step=Math.max(0,Math.min(requested,first<0?l.steps.length-1:first));
      c.completed=r.completed===true&&first<0&&c.pinned.length>0&&(!l.requiresHandoff||(c.note.trim()&&c.noteReviewed));c.completed=Boolean(c.completed);unlocked=c.completed;
    }
    const requested=Number.isInteger(raw.active)?raw.active:0;const last=d.levels.findIndex(l=>!s.cases[l.id].completed);const cap=last<0?d.levels.length-1:last;s.active=Math.max(0,Math.min(requested,cap));s.showResults=raw.showResults===true&&totals(s,d).completed===d.levels.length;return s;}
  function recordProgress(raw,status){const p=raw&&raw.version===1&&typeof raw==='object'&&!Array.isArray(raw)?{...raw}:{version:1,completed:[],knownCards:[],scenarios:{},quizzes:[]};const missions=p.missions&&typeof p.missions==='object'&&!Array.isArray(p.missions)?{...p.missions}:{};if(['started','complete'].includes(status))missions['soc-shift']=missions['soc-shift']==='complete'?'complete':status;p.missions=missions;return p;}
  function exportReport(s,d){const t=totals(s,d);const lines=['SOC Shift | MyCyberTutor','Fictional Harbor Books training shift. This is a learning record, not a professional credential.',`Completed cases: ${t.completed}/${d.levels.length}`,`Training points: ${t.total}/${t.maximum} (evidence ${t.evidence}, decisions ${t.decisions})`,'All scenario times are UTC. Notes are learner-authored and are not automatically graded.',''];
    for(const l of d.levels){const c=s.cases[l.id];if(!c.opened.length&&!c.completed)continue;lines.push(`${l.time} | ${l.title}`,`Status: ${c.completed?'Completed':'In progress'}`,'Pinned evidence:');for(const id of c.pinned){const e=l.evidence.find(e=>e.id===id);lines.push(`- ${e.time} | ${e.source} | ${e.id} | ${e.label}: ${e.summary}`);}lines.push('Decisions:');for(const step of l.steps){if(c.passed[step.id])lines.push(`- ${step.title}: ${step.options.filter(o=>(c.answers[step.id]||[]).includes(o.id)).map(o=>o.label).join('; ')}`);}lines.push('My case note:',c.note||'(No note written.)','');if(c.completed)lines.push('Reference handoff:',l.handoffModel,'');}
    return lines.join('\n');}
  return {create,restore,accessible,openRecord,togglePin,choose,submit,advance,finish,score,totals,exportReport,recordProgress,safeNote};
});
