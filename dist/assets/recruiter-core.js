/* Fictional practice. Decisions stay in memory; only mission status is saved. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MYCT_RECRUITER=api;})(typeof window==='undefined'?globalThis:window,()=>{
 'use strict';
 const ID='fake-recruiter';
 const clues={
  sender:{title:'Who sent it?',value:'hiring@cedarline-careers.example',why:'Cedarline’s known website is cedarline.example. This message uses a different domain. A familiar name is not proof that the sender represents the company.'},
  fee:{title:'What do they want?',value:'Pay $300 to unlock onboarding.',why:'The offer requires a payment before Leo can start. Do not pay for the promise of a job, even if the recruiter calls the fee refundable.'},
  pressure:{title:'Why the rush?',value:'No interview. Pay within 10 minutes.',why:'The sudden offer and deadline discourage questions. Pause and verify. A polished offer letter or a remote role does not establish who is behind it.'}
 };
 const fresh=()=>({stage:'offer',clues:[],notice:''});
 function step(s,action){
  if(s.stage==='offer'&&action==='inspect')return {...s,stage:'inspect',notice:''};
  if(s.stage==='offer'&&action==='accept')return {...s,stage:'pause',notice:''};
  if(s.stage==='pause'&&action==='inspect')return {...s,stage:'inspect',notice:''};
  if(s.stage==='inspect'&&Object.hasOwn(clues,action))return {...s,clues:[...new Set([...s.clues,action])],notice:action};
  if(s.stage==='inspect'&&action==='decide'&&s.clues.length===3)return {...s,stage:'verify',notice:''};
  if(s.stage==='verify'&&action==='reply')return {...s,notice:'Replying lets the same unverified sender vouch for themselves. Find the company’s real contact details independently.'};
  if(s.stage==='verify'&&action==='pay')return {...s,notice:'A promise to refund the fee does not make it safe. Keep your money and verify the offer through an independent route.'};
  if(s.stage==='verify'&&action==='official')return {...s,stage:'complete',notice:''};
  return s;
 }
 function recordProgress(raw,status){
  if(!['started','complete'].includes(status))throw new Error('Invalid mission status');
  if(raw!==null&&(!raw||raw.version!==1||!['completed','known','labs','quizzes'].every(k=>Array.isArray(raw[k]))))return null;
  const base=raw||{version:1,completed:[],known:[],labs:[],quizzes:[],lastLesson:null};
  const missions={...(base.missions&&typeof base.missions==='object'?base.missions:{})};
  missions[ID]=missions[ID]==='complete'||status==='complete'?'complete':'started';
  return {...base,missions};
 }
 return {ID,clues,fresh,step,recordProgress};
});
