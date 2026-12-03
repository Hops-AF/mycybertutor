/* Local, user-started teaching sequences. No storage, network, or progress writes. */
(() => {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const players = new Map();
  function create(el) {
    const steps = [...el.querySelectorAll('.motion-transcript li')].map(li => ({
      title: li.querySelector('strong').textContent,
      text: li.querySelector('p').textContent,
      node: Number(li.dataset.node), token: li.dataset.token,
      from: li.dataset.from === undefined ? null : Number(li.dataset.from),
      to: li.dataset.to === undefined ? null : Number(li.dataset.to)
    }));
    if (!steps.length) return;
    let index = 0, timer = null;
    const q = s => el.querySelector(s);
    const play = q('[data-motion="play"]');
    const stepButtons = [...el.querySelectorAll('[data-motion-step]')];
    function pause() {
      clearTimeout(timer); timer = null;
      el.classList.remove('is-playing');
      play.textContent = index === steps.length - 1 ? 'Replay sequence' : 'Play sequence';
      play.setAttribute('aria-pressed', 'false');
    }
    function draw(announce = false) {
      const step = steps[index];
      el.style.setProperty('--motion-pos', String(step.to ?? step.node));
      el.dataset.step = String(index);
      stepButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      el.querySelectorAll('.motion-node').forEach((node,i) => node.classList.toggle('is-active',i === step.node));
      const token = q('.motion-token');
      token.textContent = step.token;
      token.getAnimations?.().forEach(animation => animation.cancel());
      if (announce && !reduced.matches && step.from !== null) {
        token.animate?.([
          {transform:`translateX(${step.from * 100}%)`},
          {transform:`translateX(${step.to * 100}%)`}
        ], {duration:1100,easing:'ease-in-out'});
      }
      q('.motion-step-title').textContent = step.title;
      q('.motion-step-copy').textContent = step.text;
      q('.motion-count').textContent = `${index + 1} / ${steps.length}`;
      q('[data-motion="back"]').disabled = index === 0;
      q('[data-motion="next"]').disabled = index === steps.length - 1;
      if (announce) q('.motion-announcement').textContent = `Step ${index + 1} of ${steps.length}: ${step.title}. ${step.text}`;
    }
    function schedule() {
      timer = setTimeout(() => {
        if (!el.isConnected || document.hidden || reduced.matches || el.closest('dialog:not([open])')) { pause(); return; }
        index += 1; draw(true);
        if (index === steps.length - 1) pause(); else schedule();
      }, 6500);
    }
    function preference() {
      pause(); el.classList.toggle('is-reduced', reduced.matches);
      play.hidden = reduced.matches;
      q('.motion-preference').hidden = !reduced.matches;
    }
    el.addEventListener('click', event => {
      const button = event.target.closest('[data-motion], [data-motion-step]');
      if (!button || button.disabled) return;
      const action = button.dataset.motion;
      if (action === 'play') {
        if (timer) { pause(); return; }
        if (reduced.matches) return;
        // Only one sequence runs at once, even with a lesson dialog open.
        players.forEach(p => p.pause());
        if (index === steps.length - 1) index = 0;
        draw(true); el.classList.add('is-playing');
        play.textContent = 'Pause'; play.setAttribute('aria-pressed', 'true'); schedule();
      } else {
        pause();
        if (button.dataset.motionStep !== undefined) {
          index = Number(button.dataset.motionStep);
        } else {
          index = action === 'reset' ? 0 : Math.max(0, Math.min(steps.length - 1, index + (action === 'next' ? 1 : -1)));
        }
        draw(true);
        play.textContent = index === steps.length - 1 ? 'Replay sequence' : 'Play sequence';
      }
    });
    q('.motion-step-picker').hidden = false;
    q('.motion-controls').hidden = false;
    q('.motion-caption').hidden = false;
    q('.motion-transcript').open = false;
    el.classList.add('motion-ready');
    players.set(el,{pause,preference}); preference(); draw();
  }
  function mount() {
    players.forEach((player,el) => { if (!el.isConnected) {player.pause();players.delete(el);} });
    document.querySelectorAll('.lesson-motion:not(.motion-ready)').forEach(create);
  }
  function pauseAll() { players.forEach(player => player.pause()); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseAll(); });
  document.addEventListener('close', pauseAll, true);
  reduced.addEventListener('change', () => players.forEach(player => player.preference()));
  window.MYCT_MOTION = Object.freeze({mount,pauseAll});
  mount();
})();
