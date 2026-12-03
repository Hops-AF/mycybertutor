/* A fictional inbox. Only started/completed status is stored. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MYCT_CODE_CHAT=api;})(typeof window==='undefined'?globalThis:window,()=>{
 'use strict';
 const ID='code-chat';
 const fresh=()=>({stage:'request',notice:''});
 function step(s,action){
  if(s.stage==='request'&&action==='send')return {...s,stage:'sent',notice:''};
  if(['request','sent'].includes(s.stage)&&action==='inspect')return {...s,stage:'inspect',notice:''};
  if(s.stage==='inspect'&&action==='sam')return {...s,notice:'Look at the service message: “Sign-in for Leo.” This code is for Leo’s account. The story in the chat cannot change that.'};
  if(s.stage==='inspect'&&action==='leo')return {...s,stage:'verify',notice:''};
  if(s.stage==='verify'&&action==='same-chat')return {...s,notice:'“Yes, it’s me. Hurry!” Whoever controls the account can reply. That does not establish that you are talking to Sam.'};
  if(s.stage==='verify'&&action==='new-number')return {...s,notice:'The person in the suspicious chat supplied that number. Use a contact method you already had for Sam, or speak in person.'};
  if(s.stage==='verify'&&action==='saved-number')return {...s,stage:'call',notice:''};
  if(s.stage==='call'&&action==='protect')return {...s,stage:'complete',notice:''};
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
 return {ID,fresh,step,recordProgress};
});
