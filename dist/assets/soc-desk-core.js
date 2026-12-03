/* SOC Shift workbench: local simulation rules, never real security actions. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SOCDeskCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const own=(o,k)=>Boolean(o&&Object.prototype.hasOwnProperty.call(o,k));
  const safeNote=v=>typeof v==='string'?v.slice(0,2000):'';
  const uniq=a=>[...new Set(a)];
  const strings=a=>Array.isArray(a)?a.filter(x=>typeof x==='string'):[];
  const fields=['priority','disposition','owner','summary','unknowns','nextSteps','reviewed'];
  const enums={priority:['high','medium','low'],disposition:['investigating','escalated','expected','contained','handoff'],owner:['You','Morgan','Jordan','Riley','Amir','Operations']};
  const queryFields=['id','time','source','event','user','host','ip','file','message','ticket','outcome','detail','evidenceid','entity','after','before'];
  const blank=()=>({claimed:null,opened:[],pinned:[],seenEvents:[],timeline:[],queries:[],tools:[],toolTargets:{},fields:{priority:'medium',disposition:'investigating',owner:'You',summary:'',unknowns:'',nextSteps:'',reviewed:false},activity:[],completed:false});
  function create(d){return {version:2,started:true,active:0,cases:Object.fromEntries(d.levels.map(l=>[l.id,blank()])),legacyImported:false,showResults:false};}
  function accessible(s,index){return Number.isInteger(index)&&index>=0&&index<Object.keys(s.cases).length&&Object.values(s.cases).slice(0,index).every(c=>c.completed);}
  function pair(s,d,id){const i=d.levels.findIndex(l=>l.id===id);return i>=0&&accessible(s,i)?[d.levels[i],s.cases[id]]:null;}
  function recordVisible(l,c,id){const gate=l.gatedRecords?.[id];return !gate||c.tools.includes(gate);}
  function records(l,c){return l.evidence.filter(e=>recordVisible(l,c,e.id));}
  function events(l,c){return l.events.filter(e=>!e.evidenceId||recordVisible(l,c,e.evidenceId));}
  function availableRecords(s,d,id){const p=pair(s,d,id);return p?records(...p):[];}
  function availableEvents(s,d,id){const p=pair(s,d,id);return p?events(...p):[];}
  function now(l,c){return (c.completed?l.successReceipt.match(/^\d{2}:\d{2} UTC/)?.[0]:null)||[...l.tools].reverse().find(t=>c.tools.includes(t.id))?.at||l.time;}
  function log(l,c,kind,message){c.activity.push({kind,message,time:now(l,c)});c.activity=c.activity.slice(-80);}
  function claim(s,d,id,alertId){const p=pair(s,d,id);if(!p)return {ok:false,message:'Complete the current assignment before starting this case.'};const [l,c]=p;
    if(c.completed)return {ok:false,message:'This submitted case is read-only.'};
    if(alertId!==l.targetAlert)return {ok:false,message:`Keep this alert in the queue. This assignment needs ownership of ${l.targetAlert}; inspect its entity and business context first.`};
    if(c.claimed!==alertId){c.claimed=alertId;log(l,c,'ownership',`${alertId} assigned to you for investigation.`);}return {ok:true,message:`You own ${l.caseId}. Begin with its events and supporting records.`};}
  function parseQuery(input){if(typeof input!=='string'||input.length>300)return {ok:false,error:'Keep the query to 300 characters.'};const q=input.trim();if(!q)return {ok:true,terms:[]};
    let tokens=[],buf='',quote=false;
    for(const ch of q){if(ch==='"'){quote=!quote;buf+=ch;}else if(/\s/.test(ch)&&!quote){if(buf){tokens.push(buf);buf='';}}else buf+=ch;}
    if(quote)return {ok:false,error:'Close the quoted value, for example event:"Process started".'};if(buf)tokens.push(buf);
    if(tokens.length>24)return {ok:false,error:'Use a shorter search with at most 24 terms.'};
    const terms=[];let previousAnd=true;
    for(const token of tokens){if(/^AND$/i.test(token)){if(previousAnd)return {ok:false,error:'Put AND between two search terms.'};previousAnd=true;continue;}
      if(/^(OR|NOT)$/i.test(token)||/[|<>]/.test(token))return {ok:false,error:'This training search supports field:value and AND. Use after: or before: for time.'};
      let field=null,value=token;const match=token.match(/^([a-zA-Z][a-zA-Z0-9_]*)(:|=)(.*)$/);
      if(match){field=match[1].toLowerCase();value=match[3];if(!queryFields.includes(field))return {ok:false,error:`Unknown field “${match[1]}”. Try user, host, ip, file, message, ticket, source or event.`};}
      if(value.startsWith('"')&&value.endsWith('"'))value=value.slice(1,-1);else if(value.includes('"'))return {ok:false,error:'Quote the full value, for example event:"Process started".'};
      if(!value)return {ok:false,error:'Add a value after the field name.'};
      if(['after','before','time'].includes(field)&&!/^\d{2}:\d{2}(:\d{2})?$/.test(value))return {ok:false,error:'Use a UTC time such as after:16:04:00.'};
      if(['after','before','time'].includes(field)){const [h,m,sec=0]=value.split(':').map(Number);if(h>23||m>59||sec>59)return {ok:false,error:'Use a valid 24-hour UTC time.'};value=`${value}${value.length===5?':00':''}`;}
      terms.push({field,value:value.toLowerCase()});previousAnd=false;
    }
    if(previousAnd)return {ok:false,error:'Add a search term after AND.'};return {ok:true,terms};}
  function matches(e,term){const {field,value}=term;if(field==='after')return e.time>=value;if(field==='before')return e.time<=value;
    const values=field==='entity'?[e.user,e.host,e.ip,e.file,e.message]:field?[e[field==='evidenceid'?'evidenceId':field]]:Object.values(e);
    const text=values.map(v=>String(v??'').toLowerCase());if(!field)return text.some(v=>v.includes(value));
    return text.some(v=>value.endsWith('*')?v.startsWith(value.slice(0,-1)):v===value);}
  function find(list,q,source='all'){const parsed=parseQuery(q);if(!parsed.ok)return {...parsed,events:[]};if(typeof source!=='string'||source.length>40)return {ok:false,error:'Choose a source from the filter.',events:[]};
    return {ok:true,events:list.filter(e=>(source==='all'||source===''||e.source===source)&&parsed.terms.every(term=>matches(e,term))).sort((a,b)=>a.time.localeCompare(b.time)||a.id.localeCompare(b.id))};}
  function queryEvents(s,d,id,q='',source='all'){const p=pair(s,d,id);return p?find(events(...p),q,source):{ok:false,error:'This assignment is not available yet.',events:[]};}
  function search(s,d,id,q='',source='all'){const p=pair(s,d,id);if(!p)return queryEvents(s,d,id,q,source);const [l,c]=p,result=find(events(l,c),q,source);if(result.ok&&!c.completed){const item={query:q.trim(),source:source||'all',matched:result.events.map(e=>e.id)};c.queries=c.queries.filter(x=>x.query!==item.query||x.source!==item.source);c.queries.push(item);c.queries=c.queries.slice(-20);log(l,c,'search',`Searched ${item.query||'all events'} (${item.source}); ${result.events.length} results.`);}return result;}
  function openRecord(s,d,id,recordId){const p=pair(s,d,id);if(!p)return false;const [l,c]=p;if(!records(l,c).some(e=>e.id===recordId))return false;if(!c.completed&&!c.opened.includes(recordId))c.opened.push(recordId);return true;}
  function togglePin(s,d,id,recordId){const p=pair(s,d,id);if(!p)return false;const [l,c]=p;if(c.completed||!c.claimed||!c.opened.includes(recordId)||!records(l,c).some(e=>e.id===recordId))return false;const at=c.pinned.indexOf(recordId);if(at>=0)c.pinned.splice(at,1);else{if(c.pinned.length>=8)return false;c.pinned.push(recordId);}c.fields.reviewed=false;log(l,c,'evidence',`${at<0?'Attached':'Removed'} source record ${recordId}.`);return true;}
  function openEvent(s,d,id,eventId){const p=pair(s,d,id);if(!p)return false;const [l,c]=p;if(!events(l,c).some(e=>e.id===eventId))return false;if(!c.completed&&!c.seenEvents.includes(eventId))c.seenEvents.push(eventId);return true;}
  function toggleTimeline(s,d,id,eventId){const p=pair(s,d,id);if(!p)return false;const [l,c]=p;if(c.completed||!c.claimed||!c.seenEvents.includes(eventId)||!events(l,c).some(e=>e.id===eventId))return false;const at=c.timeline.indexOf(eventId);if(at>=0)c.timeline.splice(at,1);else{if(c.timeline.length>=20)return false;c.timeline.push(eventId);}c.timeline.sort((a,b)=>l.events.find(e=>e.id===a).time.localeCompare(l.events.find(e=>e.id===b).time));c.fields.reviewed=false;log(l,c,'timeline',`${at<0?'Added':'Removed'} event ${eventId} ${at<0?'to':'from'} the case timeline.`);return true;}
  function setField(s,d,id,field,value){const p=pair(s,d,id);if(!p||!fields.includes(field))return false;const [l,c]=p;if(c.completed||!c.claimed)return false;
    if(field==='reviewed'){c.fields.reviewed=value===true;return true;}
    if(enums[field]){if(!enums[field].includes(value))return false;if(c.fields[field]!==value)log(l,c,'case',`${field[0].toUpperCase()+field.slice(1)} changed to ${value}.`);c.fields[field]=value;}else c.fields[field]=safeNote(value);c.fields.reviewed=false;return true;}
  function execute(s,d,id,toolId,payload={}){const p=pair(s,d,id);if(!p)return {ok:false,message:'This assignment is not available yet.'};const [l,c]=p,tool=l.tools.find(t=>t.id===toolId);
    if(!tool)return {ok:false,message:'Choose an action from this case’s runbook.'};if(c.completed)return {ok:false,message:'This submitted case is read-only.'};if(!c.claimed)return {ok:false,message:'Claim the assigned alert before requesting an action.'};if(c.tools.includes(toolId))return {ok:true,message:tool.message};
    const missing=(tool.requiresRecords||[]).filter(r=>!c.opened.includes(r));if(missing.length)return {ok:false,message:`Review ${missing.map(id=>l.evidence.find(e=>e.id===id)?.label||id).join(' and ')} before this action.`};
    if((tool.requiresTools||[]).some(t=>!c.tools.includes(t)))return {ok:false,message:'Submit the preceding request before checking its result.'};
    if(tool.target&&String(payload?.target||'').trim().toLowerCase()!==tool.target.toLowerCase())return {ok:false,message:`The approval is scoped to ${tool.target}. Enter that exact hostname; no broader action is authorized.`};
    c.tools.push(toolId);if(tool.target)c.toolTargets[toolId]=tool.target;c.fields.reviewed=false;log(l,c,'response',tool.message);return {ok:true,message:tool.message};}
  function requirements(s,d,id){const p=pair(s,d,id);if(!p)return [{id:'available',label:'Complete the previous assignment.',done:false}];const [l,c]=p,need=l.completion;
    const keyEvents=new Set([...(need.timeline||[]),...l.events.filter(e=>(need.records||[]).includes(e.evidenceId)).map(e=>e.id)]);
    const narrowed=c.queries.some(q=>{const res=find(events(l,c),q.query,q.source);return res.ok&&(q.query.trim()||q.source!=='all')&&res.events.length>0&&res.events.length<events(l,c).length&&res.events.some(e=>keyEvents.has(e.id));});
    const list=[{id:'claimed',label:`Take ownership of ${l.targetAlert}.`,done:c.claimed===l.targetAlert},{id:'search',label:'Run a focused event search connected to this case.',done:narrowed}];
    for(const record of need.records||[]){const e=l.evidence.find(e=>e.id===record);list.push({id:'record:'+record,label:`Attach ${e?.label||record} to the case.`,done:c.pinned.includes(record)});}
    for(const event of need.timeline||[]){const e=l.events.find(e=>e.id===event);list.push({id:'event:'+event,label:`Retain ${e?.event||event} at ${e?.time||''} UTC in the timeline.`,done:c.timeline.includes(event)});}
    for(const tool of need.tools||[])list.push({id:'tool:'+tool,label:`Complete ${l.tools.find(t=>t.id===tool)?.label||tool}.`,done:c.tools.includes(tool)});
    if(need.priority)list.push({id:'priority',label:`Set priority to ${need.priority} based on the affected business context.`,done:c.fields.priority===need.priority});
    list.push({id:'disposition',label:`Record disposition: ${need.disposition}.`,done:c.fields.disposition===need.disposition},{id:'owner',label:`Assign the next owner: ${need.owner}.`,done:c.fields.owner===need.owner});
    for(const field of need.noteFields||[])list.push({id:'note:'+field,label:`Write ${field==='nextSteps'?'next steps and the next check':field} in your own words.`,done:Boolean(c.fields[field]?.trim())});
    list.push({id:'reviewed',label:'Self-review your notes against the evidence, open questions, and next owner.',done:c.fields.reviewed===true});return list;}
  function submitCase(s,d,id){const p=pair(s,d,id);if(!p)return {ok:false,message:'This assignment is not available yet.'};const [l,c]=p;if(c.completed)return {ok:true,message:l.successReceipt};const missing=requirements(s,d,id).filter(r=>!r.done);if(missing.length)return {ok:false,message:'Morgan returned the case for follow-up. The work stays saved.',missing};c.completed=true;log(l,c,'submitted',l.successReceipt);return {ok:true,message:l.successReceipt};}
  function totals(s,d){return d.levels.reduce((out,l)=>{const c=s.cases[l.id];out.completed+=c.completed?1:0;out.evidence+=c.pinned.length;out.timeline+=c.timeline.length;out.actions+=c.tools.length;return out;},{completed:0,evidence:0,timeline:0,actions:0});}
  function restoreActivity(raw,l,c){
    const allowed=new Map(),allow=(kind,text)=>allowed.set(kind+'\n'+text,true);
    if(c.claimed)allow('ownership',`${c.claimed} assigned to you for investigation.`);
    for(const id of c.opened)for(const verb of ['Attached','Removed'])allow('evidence',`${verb} source record ${id}.`);
    for(const id of c.seenEvents){allow('timeline',`Added event ${id} to the case timeline.`);allow('timeline',`Removed event ${id} from the case timeline.`);}
    for(const [field,values] of Object.entries(enums))for(const value of values)allow('case',`${field[0].toUpperCase()+field.slice(1)} changed to ${value}.`);
    for(const q of c.queries)for(let n=0;n<=l.events.length;n++)allow('search',`Searched ${q.query||'all events'} (${q.source}); ${n} results.`);
    for(const tool of l.tools.filter(t=>c.tools.includes(t.id)))allow('response',tool.message);
    if(c.completed)allow('submitted',l.successReceipt);
    const times=new Set([l.time,...l.tools.filter(t=>c.tools.includes(t.id)).map(t=>t.at),...(c.completed?[now(l,c)]:[])]);
    const sources=new Set(['all',...l.events.map(e=>e.source)]);
    const validSearch=a=>{if(a.kind!=='search'||typeof a.message!=='string'||a.message.length>500)return false;const m=a.message.match(/^Searched (.+) \(([^()\r\n]+)\); (\d{1,4}) results\.$/);return Boolean(m&&sources.has(m[2])&&Number(m[3])<=l.events.length&&parseQuery(m[1]==='all events'?'':m[1]).ok);};
    const kept=Array.isArray(raw)?raw.slice(-80).filter(a=>a&&times.has(a.time)&&(allowed.has(a.kind+'\n'+a.message)||validSearch(a))).map(a=>({kind:a.kind,message:a.message,time:a.time})):[];
    if(kept.length)c.activity=kept;
  }
  function restore(raw,d){const s=create(d);if(!raw||raw.version!==2)return s;s.legacyImported=raw.legacyImported===true;let unlocked=true;
    for(const l of d.levels){const r=own(raw.cases,l.id)?raw.cases[l.id]:null,c=s.cases[l.id];if(!r||typeof r!=='object'){unlocked=false;continue;}
      // Preserve bounded writing even when an older or malformed checkpoint locks this assignment.
      for(const f of ['summary','unknowns','nextSteps'])c.fields[f]=safeNote(r.fields?.[f]);
      if(!unlocked)continue;
      c.claimed=r.claimed===l.targetAlert?l.targetAlert:null;
      const opened=uniq(strings(r.opened)).filter(id=>l.evidence.some(e=>e.id===id));
      if(c.claimed)for(const tool of l.tools){if(strings(r.tools).includes(tool.id)&&(tool.requiresTools||[]).every(id=>c.tools.includes(id))&&(tool.requiresRecords||[]).every(id=>opened.includes(id)&&recordVisible(l,c,id))&&(!tool.target||(own(r.toolTargets,tool.id)&&r.toolTargets[tool.id]===tool.target))){c.tools.push(tool.id);if(tool.target)c.toolTargets[tool.id]=tool.target;}}
      c.opened=opened.filter(id=>recordVisible(l,c,id));c.pinned=c.claimed?uniq(strings(r.pinned)).filter(id=>c.opened.includes(id)).slice(0,8):[];
      const validEvents=new Set(events(l,c).map(e=>e.id));c.seenEvents=uniq(strings(r.seenEvents)).filter(id=>validEvents.has(id));c.timeline=c.claimed?uniq(strings(r.timeline)).filter(id=>c.seenEvents.includes(id)).slice(0,20):[];c.timeline.sort((a,b)=>l.events.find(e=>e.id===a).time.localeCompare(l.events.find(e=>e.id===b).time));
      for(const f of ['priority','disposition','owner'])if(enums[f].includes(r.fields?.[f]))c.fields[f]=r.fields[f];c.fields.reviewed=r.fields?.reviewed===true;
      if(Array.isArray(r.queries))for(const q of r.queries.slice(-20)){if(!q||typeof q.query!=='string'||typeof q.source!=='string')continue;const res=find(events(l,c),q.query,q.source);if(res.ok)c.queries.push({query:q.query,source:q.source,matched:res.events.map(e=>e.id)});}
      // Rebuild receipts from validated tools instead of trusting arbitrary saved log messages.
      if(c.claimed)c.activity.push({kind:'ownership',message:`${c.claimed} assigned to you for investigation.`,time:l.time});
      for(const t of l.tools.filter(t=>c.tools.includes(t.id)))c.activity.push({kind:'response',message:t.message,time:t.at});
      c.completed=r.completed===true&&requirements(s,d,l.id).every(x=>x.done);if(c.completed)log(l,c,'submitted',l.successReceipt);restoreActivity(r.activity,l,c);unlocked=c.completed;
    }
    const first=d.levels.findIndex(l=>!s.cases[l.id].completed),cap=first<0?d.levels.length-1:first;s.active=Math.max(0,Math.min(Number.isInteger(raw.active)?raw.active:0,cap));s.showResults=raw.showResults===true&&totals(s,d).completed===d.levels.length;return s;}
  function migrateLegacy(raw,d){const s=create(d);if(!raw||raw.version!==1||!raw.cases)return s;s.legacyImported=true;
    for(const l of d.levels){const old=own(raw.cases,l.id)?raw.cases[l.id]:null;if(!old)continue;const c=s.cases[l.id];c.fields.summary=safeNote(old.note);c.opened=uniq(strings(old.opened)).filter(id=>l.evidence.some(e=>e.id===id)&&!l.gatedRecords?.[id]);}
    return s;}
  function recordProgress(raw,status){const p=raw&&raw.version===1&&typeof raw==='object'&&!Array.isArray(raw)?{...raw}:{version:1,completed:[],knownCards:[],scenarios:{},quizzes:[]};const missions=p.missions&&typeof p.missions==='object'&&!Array.isArray(p.missions)?{...p.missions}:{};if(['started','complete'].includes(status))missions['soc-shift']=missions['soc-shift']==='complete'?'complete':status;p.missions=missions;return p;}
  function exportReport(s,d){const t=totals(s,d),lines=['SOC Shift | MyCyberTutor','Fictional analyst workbench. No real security actions were performed.',`Assignments submitted: ${t.completed}/${d.levels.length}`,'Notes are learner-authored and self-reviewed, not automatically graded.',''];
    for(const l of d.levels){const c=s.cases[l.id];if(!c.claimed&&!['summary','unknowns','nextSteps'].some(f=>c.fields[f].trim()))continue;
      lines.push(`${l.caseId} | ${l.title}`,`Status: ${c.completed?'Submitted':'In progress'} | Priority: ${c.fields.priority} | Disposition: ${c.fields.disposition} | Owner: ${c.fields.owner}`,'Search history:');
      for(const q of c.queries)lines.push(`- ${q.query||'All events'} | ${q.source} | ${q.matched.length} matching events`);
      lines.push('Evidence attached:');for(const id of c.pinned){const e=l.evidence.find(e=>e.id===id);lines.push(`- ${e.id} | ${e.source} | ${e.time} | ${e.label}`);}
      lines.push('Investigation timeline:');for(const id of c.timeline){const e=l.events.find(e=>e.id===id);lines.push(`- ${e.time} UTC | ${e.id} | ${e.event} | ${e.user||e.host||e.ip||e.ticket||''} | ${e.detail}`);}
      lines.push('Response receipts:');for(const id of c.tools){const tool=l.tools.find(t=>t.id===id);lines.push(`- ${tool.at} | ${tool.label} | ${tool.message}`);}
      lines.push('Summary:',c.fields.summary||'(Not written)','Unknowns:',c.fields.unknowns||'(Not written)','Next steps:',c.fields.nextSteps||'(Not written)',`Self-reviewed: ${c.fields.reviewed?'Yes':'No'}`,'');if(c.completed)lines.push('Reference handoff:',l.handoffModel,'');
    }return lines.join('\n');}
  return {create,restore,migrateLegacy,accessible,availableRecords,availableEvents,claim,parseQuery,queryEvents,search,openRecord,togglePin,openEvent,toggleTimeline,setField,execute,requirements,submitCase,totals,exportReport,recordProgress,safeNote};
});
