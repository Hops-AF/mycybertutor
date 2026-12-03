'use strict';

const labViews = ['message', 'evidence', 'verify'];
const labViewNames = {
  message: 'Message',
  evidence: 'Evidence',
  verify: 'Verification',
};

for (const lab of document.querySelectorAll('[data-field-lab]')) {
  const tabs = Array.from(lab.querySelectorAll('button[data-lab-view]'));
  const panels = Array.from(lab.querySelectorAll('[data-lab-panel]'));
  const step = lab.querySelector('[data-lab-step]');
  const status = lab.querySelector('[data-lab-status]');
  const result = lab.querySelector('[data-lab-result]');
  const seen = new Set();

  function show(view, { announce = true, focus = false } = {}) {
    const index = labViews.indexOf(view);
    const active = panels.find(panel => panel.dataset.labPanel === view);
    if (index < 0 || !active) return;

    seen.add(view);
    for (const tab of tabs) {
      const name = tab.dataset.labView;
      tab.setAttribute('aria-pressed', String(name === view));
      tab.classList.toggle('is-seen', seen.has(name));
    }
    for (const panel of panels) panel.hidden = panel !== active;

    if (step) step.textContent = `0${index + 1} / 03`;
    if (announce && status) {
      status.textContent = `Step ${index + 1} of 3. ${labViewNames[view]}.`;
    }

    if (focus) {
      const heading = active.querySelector('[tabindex="-1"]');
      if (!heading) return;
      heading.focus({ preventScroll: true });
      const bounds = heading.getBoundingClientRect();
      if (bounds.top < 0 || bounds.bottom > window.innerHeight) {
        heading.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  const standalone = lab.hasAttribute('data-inbox-page');
  function navigate(view, focus = false) {
    if (standalone && location.hash !== '#lab-' + view) history.pushState(null, '', '#lab-' + view);
    show(view, { focus });
    if (standalone) window.MYCT_INBOX?.record(view);
  }
  function currentView() {
    const view = location.hash.slice(5);
    return location.hash.startsWith('#lab-') && labViews.includes(view) ? view : 'message';
  }
  for (const tab of tabs) {
    tab.addEventListener('click', () => navigate(tab.dataset.labView));
  }
  for (const action of lab.querySelectorAll('button[data-lab-next]')) {
    action.addEventListener('click', () => {
      if (result && action.dataset.labNext === 'verify') result.open = true;
      navigate(action.dataset.labNext, true);
    });
  }
  for (const replay of lab.querySelectorAll('button[data-lab-replay]')) {
    replay.addEventListener('click', () => {
      seen.clear();
      if (result) result.open = false;
      navigate('message', true);
    });
  }

  if (standalone) {
    window.addEventListener('hashchange', () => {
      const view=currentView();
      show(view,{focus:true});
      window.MYCT_INBOX?.record(view);
    });
    document.addEventListener('myct:practice-restore', () => {
      const record=window.MYCT_INBOX?.read();
      const view=record?.complete?'verify':record?.stage||'message';
      history.replaceState(null,'','#lab-'+view);
      show(view,{announce:false});
    });
  }
  const record=standalone?window.MYCT_INBOX?.read():null;
  const restored=record?.complete?'verify':record?.stage||'message';
  show(standalone && location.hash.startsWith('#lab-')?currentView():restored,{announce:false});

}
