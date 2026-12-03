/* Fictional recovery bench. No real files are accessed or changed. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.MYCT_BACKUPS_LAB = api; api.mount(undefined, root.MYCT_VISUAL_LABS?.ui); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const VERSIONS = Object.freeze({
    1: Object.freeze({revision:1,name:'project-plan.txt',text:'Launch day: Friday\nOwner: Harbor Studio'}),
    2: Object.freeze({revision:2,name:'project-plan.txt',text:'Launch day: Monday\nOwner: Harbor Studio'})
  });
  const clone = value => value === null ? null : JSON.parse(JSON.stringify(value));
  function createBackupDemo() {
    let working = 1, synced = 1, backup = 1, restored = null, latest = 1, verified = false;
    let action = 'ready', message = 'Start with a small change. The protected backup currently holds revision 1.';
    const seen = new Set();
    const snapshot = () => ({working:clone(VERSIONS[working] || null),synced:clone(VERSIONS[synced] || null),backup:clone(VERSIONS[backup]),restored:clone(VERSIONS[restored] || null),latest,verified,stale:restored !== null && restored < latest,action,message,seen:[...seen]});
    return {
      snapshot,
      save() {
        if (working === null || working === 2) return false;
        working = synced = latest = 2; action = 'save';
        message = 'Revision 2 saved: launch day is now Monday. Sync follows the change; the isolated backup still holds revision '+backup+'.';
        return true;
      },
      capture() {
        if (working === null) return false;
        backup = working; action = 'capture';
        message = 'Revision '+backup+' copied to the isolated backup. A copy is not yet a tested recovery. The test folder has not changed.';
        return true;
      },
      delete() {
        if (working === null) return false;
        working = synced = null; action = 'delete'; seen.add('deletion');
        message = 'Practice folder deleted. The sync mirror follows that deletion. The isolated backup is unchanged.';
        return true;
      },
      restore() {
        restored = backup; verified = false; action = 'restore'; seen.add('restore');
        message = 'Revision '+restored+' restored into a separate test folder. Your working folder was not overwritten. Open the test file to inspect its contents.';
        return true;
      },
      verify() {
        if (restored === null) return false;
        verified = true; action = 'verify'; seen.add('verify');
        message = restored < latest
          ? 'The file opens, but it is an older copy: Friday instead of Monday. The restore works; the latest change was not in this backup.'
          : 'The test file opens and matches the latest saved revision. You have checked recovery, not just the copy operation.';
        return true;
      },
      reset() {
        working = synced = backup = latest = 1; restored = null; verified = false; action = 'ready'; seen.clear();
        message = 'Practice reset. Working file, sync mirror, and protected backup all hold revision 1.';
      }
    };
  }
  let sequence = 0;
  function mount(doc = typeof document === 'undefined' ? null : document, ui = typeof window === 'undefined' ? null : window.MYCT_VISUAL_LABS?.ui) {
    if (!doc || !ui) return;
    doc.querySelectorAll('[data-visual-lab="backups"]').forEach(el => {
      if (el.dataset.visualReady) return;
      el.dataset.visualReady = 'true';
      const id = 'backup-bench-'+(++sequence), lab = createBackupDemo(), esc = ui.escape;
      const icon = '<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M8 3h18l10 11v27H8zM26 3v12h10M15 23h14m-14 8h10"/></svg>';
      el.innerHTML = `<div class="vl-heading"><p class="eyebrow">VISUAL LAB · RECOVERY BENCH</p><h3 id="${id}-title">Make a change. Get it back.</h3><p>Save a change, then decide when to take a backup. Delete the practice folder and see which revision you can recover.</p></div>
        <div class="vl-backup-workspace"><div class="vl-reader-chrome"><span class="vl-window-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>Harbor Studio · fictional files</span></div>
        <div class="vl-backup-grid">
          <section class="vl-backup-folder" data-folder="working"><div class="vl-backup-folder-heading"><span class="vl-backup-number">01</span><h4>Working folder</h4><span class="vl-backup-badge">DAILY USE</span></div><div class="vl-backup-file"></div><div class="vl-backup-buttons"><button type="button" data-vl-action="save">Save Monday change</button><button type="button" data-vl-action="delete">Delete practice folder</button></div></section>
          <section class="vl-backup-folder" data-folder="synced"><div class="vl-backup-folder-heading"><span class="vl-backup-number">02</span><h4>Sync mirror</h4><span class="vl-backup-badge">FOLLOWS CHANGES</span></div><div class="vl-backup-file"></div><p class="vl-backup-help">Changes and deletions follow automatically in this model.</p></section>
          <section class="vl-backup-folder" data-folder="backup"><div class="vl-backup-folder-heading"><span class="vl-backup-number">03</span><h4>Isolated backup</h4><span class="vl-backup-badge">SEPARATE COPY</span></div><div class="vl-backup-file"></div><div class="vl-backup-buttons"><button type="button" data-vl-action="capture">Capture a new backup</button></div></section>
          <section class="vl-backup-folder" data-folder="restored"><div class="vl-backup-folder-heading"><span class="vl-backup-number">04</span><h4>Restore test folder</h4><span class="vl-backup-badge">CHECK HERE</span></div><div class="vl-backup-file"></div><div class="vl-backup-buttons"><button type="button" data-vl-action="restore">Restore into test folder</button><button type="button" data-vl-action="verify">Open test file</button></div></section>
        </div></div>
        <div class="vl-diagram vl-backup-diagram"></div><div class="vl-backup-open-file" hidden></div><div class="vl-result is-pending"></div>
        <div class="vl-actions"><button type="button" data-vl-action="reset">Reset practice</button></div><p class="vl-progress"></p><p class="vl-status sr-only" role="status" aria-live="polite"></p>
        <details class="vl-technical"><summary>What does this model leave out?</summary><p class="vl-note">Sync services may offer a recycle bin or version history, with different retention limits. This exercise shows a simple mirror, not every provider’s recovery features. The backup is assumed to be isolated from everyday changes. Real backups also need encryption, access controls, and regular restore tests. Nothing here reads or changes your files.</p></details>`;
      el.setAttribute('aria-labelledby',id+'-title');
      const update = announce => {
        const s = lab.snapshot();
        el.dataset.backupAction = s.action;
        for (const key of ['working','synced','backup','restored']) {
          const folder = el.querySelector(`[data-folder="${key}"]`), file = s[key];
          folder.classList.toggle('is-empty',!file);
          folder.classList.toggle('is-verified',key==='restored'&&s.verified);
          folder.querySelector('.vl-backup-file').innerHTML = file
            ? `${icon}<div><strong>${esc(file.name)}</strong><span>Revision ${file.revision} · ${file.revision===1?'Friday':'Monday'}</span><small>${key==='restored'?(s.verified?(s.stale?'Opened · older revision':'Opened · latest revision'):'Restored · not inspected'):key==='backup'?'Protected from everyday changes':key==='synced'?'Mirrors the working folder':'Your current working copy'}</small></div>`
            : `<span class="vl-backup-empty-icon" aria-hidden="true">${key==='restored'?'↙':'−'}</span><div><strong>${key==='restored'?'Ready for a restore':'No file here'}</strong><span>${key==='restored'?'Separate from your working files':'Deleted in this practice run'}</span></div>`;
        }
        el.querySelector('[data-vl-action="save"]').disabled = !s.working || s.working.revision===2;
        el.querySelector('[data-vl-action="delete"]').disabled = !s.working;
        el.querySelector('[data-vl-action="capture"]').disabled = !s.working;
        el.querySelector('[data-vl-action="verify"]').disabled = !s.restored;
        const node = (x,y,title,subtitle,kind='') => `<g class="vl-backup-map-node ${kind}"><rect x="${x}" y="${y}" width="250" height="74" rx="12"/><text x="${x+18}" y="${y+29}" class="vl-backup-map-title">${title}</text><text x="${x+18}" y="${y+54}" class="vl-backup-map-detail">${subtitle}</text></g>`;
        const link = (path,active,blocked=false) => ui.wire(path,blocked?'is-blocked':active?'is-active':'');
        el.querySelector('.vl-backup-diagram').innerHTML = `<div class="vl-trace-label"><span>FOLLOW THE COPIES</span><span>SIMULATED</span></div><svg viewBox="0 0 640 264" role="img" aria-label="${esc('Working folder '+(s.working?'revision '+s.working.revision:'deleted')+'. Sync mirror '+(s.synced?'revision '+s.synced.revision:'deleted')+'. Isolated backup revision '+s.backup.revision+'. Test folder '+(s.restored?'revision '+s.restored.revision+(s.verified?', opened and checked':', not inspected'):'empty')+'.')}">${link('M270 63 H370',s.action==='save',s.action==='delete')}${link('M145 100 V166',s.action==='capture')}${link('M270 203 H370',s.action==='restore')}${node(20,26,'Working folder',s.working?'Revision '+s.working.revision:'Deleted',s.working?'':'is-empty')}${node(370,26,'Sync mirror',s.synced?'Revision '+s.synced.revision:'Deletion followed',s.synced?'':'is-empty')}${node(20,166,'Isolated backup','Revision '+s.backup.revision,'is-protected')}${node(370,166,'Test folder',s.restored?'Revision '+s.restored.revision+(s.verified?' · opened':' · unchecked'):'Empty',s.verified?'is-verified':'')}<text x="320" y="47" text-anchor="middle" class="vl-backup-map-label">SYNC</text><text x="159" y="139" class="vl-backup-map-label">CAPTURE</text><text x="320" y="187" text-anchor="middle" class="vl-backup-map-label">RESTORE</text></svg>`;
        const opened = el.querySelector('.vl-backup-open-file');
        opened.hidden = !s.verified;
        opened.innerHTML = s.verified ? `<div class="vl-reader-chrome"><span>TEST FOLDER / ${esc(s.restored.name)}</span><span>REVISION ${s.restored.revision}</span></div><pre>${esc(s.restored.text)}</pre><p>${s.stale?'Expected latest change: Monday. This recovered file still says Friday.':'The launch day matches your latest saved working file.'}</p>` : '';
        const result = el.querySelector('.vl-result');
        result.className = 'vl-result '+(s.verified?(s.stale?'is-caution':'is-pass'):'is-pending');
        let headline = 'Your backup is a point in time.';
        if(s.action==='save') headline='Sync moved forward. The backup stayed put.';
        if(s.action==='capture') headline='Copy captured. Recovery still needs a test.';
        if(s.action==='delete') headline='A mirror follows the deletion too.';
        if(s.action==='restore') headline='Restored separately. Now inspect it.';
        if(s.action==='verify') headline=s.stale?'It opens, but the latest change is missing.':'A restore you have actually checked.';
        result.innerHTML=`<strong>${headline}</strong><p>${esc(s.message)}</p>${s.verified&&s.stale&&!s.working?'<p>Reset and try again: save the Monday change, capture a new backup, then delete and restore.</p>':''}`;
        const progress = el.querySelector('.vl-progress');
        progress.style.setProperty('--vl-progress',s.seen.length/3*100+'%');
        progress.textContent = `${s.seen.length} of 3 observations · ${s.seen.includes('deletion')?'✓':'○'} sync deletion · ${s.seen.includes('restore')?'✓':'○'} separate restore · ${s.seen.includes('verify')?'✓':'○'} inspect contents`;
        if(announce) el.querySelector('.vl-status').textContent=s.message;
      };
      el.addEventListener('click',event=>{
        const target=event.target.closest('[data-vl-action]');
        if(!target||!el.contains(target)) return;
        const action=target.dataset.vlAction;
        if(!['save','capture','delete','restore','verify','reset'].includes(action)) return;
        lab[action](); update(true);
      });
      update(false);
    });
  }
  return {VERSIONS,createBackupDemo,mount};
});
