const analyticsGuidance = document.querySelector('[data-analytics-guidance]');
const analyticsSwitch = document.querySelector('#analytics-footer #analytics-toggle:not(:disabled)');
if (analyticsGuidance && analyticsSwitch) analyticsGuidance.hidden = false;

document.addEventListener('click',event=>{
 if(!event.target.closest('[data-action="privacy"]'))return;
 const details=document.querySelector('#activity-privacy');
 if(details){details.open=true;details.scrollIntoView({block:'nearest'});details.querySelector('summary')?.focus({preventScroll:true});}
});


const activityCards = [...document.querySelectorAll('[data-activity-id]')];
for (const card of activityCards) {
  const label=card.querySelector('[data-activity-label]');
  card.dataset.originalAction=label.textContent;
}

function refreshActivities() {
  const progress=window.MYCT_MISSIONS?.readPracticeRecord();
  for (const card of activityCards) {
    const id=card.dataset.activityId;
    const status=progress?.missions?.[id];
    const checkpoint=window.MYCT_MISSIONS?.practiceCheckpoint(id,progress?.practiceCheckpoints?.[id]);
    const note=card.querySelector('[data-activity-status]');
    const label=card.querySelector('[data-activity-label]');
    const challenge=card.querySelector('a').pathname.startsWith('/challenges/');
    note.hidden=!['started','complete'].includes(status);
    label.textContent=card.dataset.originalAction;
    if (status==='complete') {
      note.textContent='Completed in this browser';
      if (challenge) label.textContent='Review completed challenge';
    } else if (status==='started') {
      note.textContent='Started in this browser';
      if (challenge) label.textContent=checkpoint?'Continue challenge':'Restart challenge';
    }
  }
}

refreshActivities();
window.addEventListener('pageshow',refreshActivities);
window.addEventListener('storage',refreshActivities);
