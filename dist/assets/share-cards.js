/* Images are generated locally from an explicit public milestone allowlist. */
window.MYCT_CARDS = (() => {
  'use strict';
  const URL_HOME='https://mycybertutor.com/';
  const MARK='M510 243C484 243 464 263 464 290V465C464 500 445 525 414 545C384 565 349 580 319 581C272 583 234 560 231 529C227 495 245 466 278 441C309 419 343 421 373 442C382 448 392 454 403 454C423 454 437 439 435 420C434 402 425 389 410 378C384 357 352 342 318 341C273 337 231 354 197 384C162 415 141 459 141 510C141 556 157 596 188 625C217 652 257 666 304 666C369 666 429 635 478 590C495 635 531 666 580 666H620C647 666 667 648 667 624C667 600 648 584 622 584H605C574 584 556 564 556 533V429H651C679 429 700 410 700 385C700 360 680 341 652 341H556V290C556 263 536 243 510 243Z';
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function catalog(progress,data){
    const ids=new Set(progress.completed||[]);
    return {lessons:data.lessons.filter(l=>ids.has(l.id)),tracks:data.paths.filter(p=>p.career&&data.lessons.some(l=>l.path===p.id)&&data.lessons.filter(l=>l.path===p.id).every(l=>ids.has(l.id)))};
  }
  function model(progress,data,options={}){
    const c=catalog(progress,data),kind=['lesson','career'].includes(options.kind)?options.kind:'progress';
    const lesson=c.lessons.find(l=>l.id===options.item)||c.lessons[c.lessons.length-1];
    const track=c.tracks.find(t=>t.id===options.item)||c.tracks[0];
    const earned=kind==='progress'||Boolean(kind==='lesson'?lesson:track);
    const sampleLesson=data.lessons[0],sampleTrack=data.paths.find(p=>p.career);
    const selected=kind==='lesson'?(lesson||sampleLesson):kind==='career'?(track||sampleTrack):null;
    const name=typeof options.name==='string'?options.name.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,36):'';
    const results=(progress.quizzes||[]).filter(q=>q.mode==='quiz'&&Number.isFinite(q.score)&&Number.isFinite(q.total)&&q.total>0&&q.score>=0&&q.score<=q.total);
    const score=options.includeScore&&results.length?Math.max(...results.map(q=>Math.round(q.score/q.total*100))):null;
    const title=kind==='lesson'?selected.title:kind==='career'?selected.name:c.lessons.length?'Small wins. Real progress.':'My next chapter starts here.';
    const count=kind==='career'?data.lessons.filter(l=>l.path===selected.id).length:c.lessons.length;
    const total=kind==='career'?count:data.lessons.length;
    const topic=kind==='lesson'?data.paths.find(p=>p.id===selected.path).name:'';
    const url=kind==='lesson'?URL_HOME.replace(/\/$/,'')+selected.url:kind==='career'?`${URL_HOME}careers/${selected.slug}/`:URL_HOME;
    const sentence=kind==='lesson'?`I completed “${title}” on MyCyberTutor.`:kind==='career'?`I completed all ${count} lessons in the ${title} career track on MyCyberTutor. A learning milestone, not a certification.`:c.lessons.length?`I've completed ${count} of ${total} cybersecurity lessons on MyCyberTutor!`:"I'm starting my cybersecurity learning journey with MyCyberTutor!";
    const text=[name?`${name}:`:'',sentence,score!==null?`Best practice quiz: ${score}%.`:'','Learn with me.'].filter(Boolean).join(' ');
    return {kind,earned,title,count,total,topic,name,score,url,text,fullText:`${text}\n${url}`,story:options.format==='story'};
  }
  function draw(canvas,m){
    const w=1080,h=m.story?1920:1080;canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d');if(!c)throw new Error('Image drawing unavailable');
    const dark=m.kind==='progress',career=m.kind==='career';
    const bg=dark?'#163e32':career?'#e6edf7':'#f5f7ec',ink=dark?'#f7f9ee':'#183e32',muted=dark?'#cadcc9':'#476351',accent=dark?'#d6efa5':career?'#315787':'#194a3c';
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    const text=(t,x,y,size=32,color=ink,weight=400,font='Arial')=>{c.fillStyle=color;c.font=`${weight} ${size}px ${font}`;c.fillText(t,x,y);};
    const line=(x1,y1,x2,y2,color,width=2)=>{c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();};
    const wrap=(s,size,maxWidth)=>{c.font=`600 ${size}px Arial`;const words=s.split(/\s+/),rows=[];let row='';for(const word of words){if(row&&c.measureText(row+' '+word).width>maxWidth){rows.push(row);row=word;}else row+=(row?' ':'')+word;}if(row)rows.push(row);return rows;};
    const top=m.story?160:74;
    c.save();c.translate(84,top-40);c.scale(.12,.12);c.translate(-130,-232);c.fillStyle=ink;c.fill(new Path2D(MARK));c.restore();
    text('mycyber',170,top,40,ink,700);c.font='700 40px Arial';text('tutor.',170+c.measureText('mycyber').width,top,40,ink,400);
    text(!m.earned?'PREVIEW · NOT YET EARNED':m.kind==='lesson'?'ONE LESSON. ONE SMALL WIN.':career?'CAREER LEARNING MILESTONE':'MY CYBERSECURITY JOURNEY',84,top+104,25,muted,700);
    let size=m.story?80:64,rows=wrap(m.title,size,900);while(rows.length>3&&size>38){size-=2;rows=wrap(m.title,size,900);}
    rows.forEach((r,i)=>text(r,84,top+188+i*size*1.14,size,ink,600));
    const graphicY=m.story?1040:600;
    if(m.kind==='lesson'){
      c.beginPath();c.arc(540,graphicY,m.story?220:132,0,Math.PI*2);c.fillStyle='#dcebc9';c.fill();
      const k=m.story?1.6:1;c.beginPath();c.strokeStyle=accent;c.lineWidth=19*k;c.lineCap='round';c.lineJoin='round';c.moveTo(540-60*k,graphicY);c.lineTo(540-15*k,graphicY+43*k);c.lineTo(540+70*k,graphicY-48*k);c.stroke();
      text('LESSON COMPLETE',84,graphicY+(m.story?300:197),27,accent,700);
      let topicSize=32;while(topicSize>23){c.font=`400 ${topicSize}px Arial`;if(c.measureText(m.topic).width<900)break;topicSize--;}
      text(m.topic,84,graphicY+(m.story?350:242),topicSize,muted);
    }else{
      c.lineWidth=22;c.strokeStyle=dark?'#416250':'#c3d1df';c.beginPath();c.arc(540,graphicY,m.story?280:160,0,Math.PI*2);c.stroke();
      if(m.count){c.strokeStyle=accent;c.lineCap='round';c.beginPath();c.arc(540,graphicY,m.story?280:160,-Math.PI/2,-Math.PI/2+2*Math.PI*m.count/m.total);c.stroke();}
      c.textAlign='center';text(String(m.count),540,graphicY+22,m.story?180:116,ink,700);text(`OF ${m.total} LESSONS`,540,graphicY+(m.story?100:74),m.story?36:25,muted,600);c.textAlign='left';
      text(career?'Track lessons complete.':'One lesson at a time.',84,graphicY+(m.story?370:247),36,ink,500);
    }
    const footer=m.story?1660:939;
    if(m.name){let n=28;c.font=`600 ${n}px Arial`;while(c.measureText(m.name).width>900&&n>16){n--;c.font=`600 ${n}px Arial`;}text(m.name,84,footer-55,n,ink,600);}
    if(m.score!==null){text(`Best practice quiz: ${m.score}%`,84,footer-18,25,muted);}
    line(84,footer,996,footer,dark?'#5a7761':'#bacbb7');
    text('mycybertutor.com',84,footer+51,28,ink,600);
    text(career?'Learning milestone · not a certification':'Cybersecurity, one small win at a time.',84,footer+94,25,muted);
    if(!m.earned){c.fillStyle='rgba(255,255,255,.94)';c.fillRect(170,graphicY-35,740,85);c.textAlign='center';text('EXAMPLE · COMPLETE LESSONS TO SHARE',540,graphicY+17,25,'#194a3c',700);c.textAlign='left';}
    canvas.setAttribute('aria-label',`${!m.earned?'Example card. ':''}${m.title}. ${m.kind==='lesson'?m.topic:`${m.count} of ${m.total} lessons complete.`}${m.name?' '+m.name+'.':''}${m.score!==null?' Best practice quiz '+m.score+'%.':''}`);
  }
  function mount(host,progress,data,onMessage,initialLesson){
    const cat=catalog(progress,data);let options={kind:initialLesson&&cat.lessons.some(l=>l.id===initialLesson)?'lesson':'progress',item:initialLesson,format:'square',name:'',includeScore:false};
    let file=null,revision=0,current=null;
    host.innerHTML=`<div class="card-controls"><label>Card<select id="card-kind"><option value="progress">Progress snapshot</option><option value="lesson">Small win</option><option value="career">Career milestone</option></select></label><label>Layout<select id="card-format"><option value="square">Square · 1080 × 1080</option><option value="story">Story · 1080 × 1920</option></select></label></div><label class="card-item-label" hidden><span id="card-item-label">Choose a milestone</span><select id="card-item" aria-labelledby="card-item-label"></select></label><p id="card-unlock" class="card-hint"></p><div class="card-image-stage"><canvas id="share-card-canvas" role="img"></canvas></div><details class="card-personalize"><summary>Personalize your card</summary><label>Display name (optional)<input id="card-name" maxlength="36" autocomplete="off" placeholder="Leave blank to stay anonymous"></label>${(progress.quizzes||[]).some(q=>q.mode==='quiz')?'<label class="card-score"><input id="card-score" type="checkbox"> Include my best practice quiz score</label>':''}<p>Your name is used only for this card and caption. It is not saved.</p></details><div class="share-primary-actions"><button class="button primary" id="card-download" disabled>Save image</button><button class="button secondary" id="card-native" hidden disabled>Share image</button></div><p id="card-status" role="status" aria-live="polite"></p><p class="card-hint">Save the image to attach it to a post, Story, or text message. Copy the caption below. Platform links share text or a link; they do not attach the image.</p>`;
    const $=s=>host.querySelector(s),canvas=$('canvas'),status=$('#card-status'),save=$('#card-download'),native=$('#card-native');
    $('#card-kind').value=options.kind;
    function itemOptions(){
      const list=options.kind==='lesson'?cat.lessons:cat.tracks;
      $('.card-item-label').hidden=options.kind==='progress'||!list.length;
      $('#card-item-label').textContent=options.kind==='lesson'?'Completed lesson':'Completed track lessons';
      $('#card-item').innerHTML=list.map(x=>`<option value="${esc(x.id)}">${esc(x.title||x.name)}</option>`).join('');
      if(list.some(x=>x.id===options.item))$('#card-item').value=options.item;
      else if(list.length)$('#card-item').value=options.kind==='lesson'?list[list.length-1].id:list[0].id;
      options.item=$('#card-item').value;
    }
    function refresh(){
      const ticket=++revision;file=null;save.disabled=true;native.disabled=true;native.hidden=true;
      current=model(progress,data,options);onMessage(current);
      $('#card-unlock').textContent=current.earned?(current.kind==='career'?'Celebrates completed track lessons. Exercises and portfolio work are separate.':''):current.kind==='lesson'?'Preview only. Complete a lesson to unlock your small-win card.':'Preview only. Complete all eight lessons in a career track to unlock its card.';
      status.textContent='';
      try{draw(canvas,current);canvas.toBlob(blob=>{
        if(ticket!==revision||!host.isConnected)return;
        if(!blob){status.textContent='The image could not be prepared. Try another layout or copy your caption.';return;}
        file=new File([blob],`mycybertutor-${current.kind}-${current.story?'story':'square'}.png`,{type:'image/png'});
        save.disabled=!current.earned;
        let capable=false;try{capable=typeof navigator.share==='function'&&Boolean(navigator.canShare?.({files:[file]}));}catch(_){}
        native.hidden=!capable;native.disabled=!current.earned;
      },'image/png');}catch(_){status.textContent='Images are unavailable in this browser. You can still copy your caption below.';}
    }
    $('#card-kind').addEventListener('change',e=>{options.kind=e.target.value;itemOptions();refresh();});
    $('#card-format').addEventListener('change',e=>{options.format=e.target.value;refresh();});
    $('#card-item').addEventListener('change',e=>{options.item=e.target.value;refresh();});
    $('#card-name').addEventListener('input',e=>{options.name=e.target.value;refresh();});
    $('#card-score')?.addEventListener('change',e=>{options.includeScore=e.target.checked;refresh();});
    save.addEventListener('click',()=>{if(!file||!current.earned)return;const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();window.MYCT_ANALYTICS?.track('share_card_download',{card_type:current.kind,card_format:current.story?'story':'square'});setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent='Image download started. Attach it from your downloads or photos when posting.';});
    native.addEventListener('click',async()=>{if(!file||!current.earned)return;const ticket=revision,eventDetails={card_type:current.kind,card_format:current.story?'story':'square'};native.disabled=true;try{window.MYCT_ANALYTICS?.track('share_image_open',eventDetails);await navigator.share({files:[file],title:current.title,text:current.fullText});window.MYCT_ANALYTICS?.track('share_image_return',eventDetails);if(ticket===revision)status.textContent='Share menu closed. Your saved progress is unchanged.';}catch(e){window.MYCT_ANALYTICS?.track(e.name==='AbortError'?'share_image_cancel':'share_image_error',eventDetails);if(ticket===revision)status.textContent=e.name==='AbortError'?'Sharing canceled. Your card is still ready.':'Image sharing is unavailable here. Save the image and attach it in your app.';}finally{if(ticket===revision)native.disabled=false;}});
    itemOptions();refresh();
  }
  return Object.freeze({catalog,model,draw,mount});
})();
