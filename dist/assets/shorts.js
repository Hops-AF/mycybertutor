/* Filtering is local. Opening YouTube never implies a completed lesson. */
(() => {
  'use strict';
  const cards = [...document.querySelectorAll('.short-card')];
  const search = document.getElementById('short-search');
  const buttons = [...document.querySelectorAll('[data-topic-filter]')];
  const count = document.getElementById('short-count');
  const empty = document.getElementById('short-empty');
  const allMatches = document.getElementById('short-all-matches');
  const showResults = document.getElementById('short-show-results');
  let topic = 'all';

  function normalize(value) {
    return value.toLowerCase().replace(/wi[\s–-]?fi/g, 'wifi')
      .replace(/(?:two|2)[\s–-]*(?:step|factor)(?:\s+(?:authentication|verification))?|multi[\s–-]?factor(?:\s+authentication)?/g, '2fa')
      .replace(/[-–’']/g, '');
  }
  const searchable = cards.map(card => ({card, text: normalize(card.dataset.search)}));

  function filter(sync) {
    const query = search.value.trim();
    const terms = normalize(query).split(/\s+/).filter(Boolean);
    let visible = 0;
    let matched = 0;
    for (const {card, text} of searchable) {
      const matches = terms.every(term => text.includes(term));
      if (matches) matched++;
      card.hidden = !matches || (topic !== 'all' && card.dataset.topic !== topic);
      if (!card.hidden) visible++;
    }
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.topicFilter === topic));
    }
    const active = buttons.find(button => button.dataset.topicFilter === topic);
    const status = `${visible} of ${cards.length} Shorts${topic === 'all' ? '' : ' · ' + active.textContent}`;
    if (count.textContent !== status) count.textContent = status;
    empty.hidden = visible !== 0;
    showResults.hidden = !visible || (!query && topic === 'all');
    allMatches.hidden = visible !== 0 || matched === 0;
    if (!allMatches.hidden) allMatches.textContent = `Show ${matched} ${matched === 1 ? 'Short' : 'Shorts'} in all topics`;
    if (sync) {
      const url = new URL(location.href);
      if (topic === 'all') url.searchParams.delete('topic');
      else url.searchParams.set('topic', topic);
      if (query) url.searchParams.set('q', query);
      else url.searchParams.delete('q');
      if (document.querySelector(':target.short-card[hidden]')) url.hash = '';
      if (url.href !== location.href) history.replaceState(history.state, '', url);
    }
  }
  function restore() {
    const params = new URLSearchParams(location.search);
    topic = buttons.some(button => button.dataset.topicFilter === params.get('topic')) ? params.get('topic') : 'all';
    search.value = (params.get('q') || '').slice(0, search.maxLength);
    filter(false);
  }
  function progress() {
    let completed = [];
    try {
      const record = JSON.parse(localStorage.getItem('mycybertutor.progress.v1'));
      if (record?.version === 1 && Array.isArray(record.completed)) completed = record.completed;
    } catch {}
    for (const card of cards) {
      const label = card.querySelector('.short-status');
      label.dataset.original ||= label.textContent;
      label.textContent = completed.includes(card.dataset.lessonId) ? '✓ LESSON COMPLETED · REVISIT ANYTIME' : label.dataset.original;
    }
  }
  for (const button of buttons) {
    button.addEventListener('click', () => {
      topic = button.dataset.topicFilter;
      filter(true);
    });
  }
  function focusResult() {
    cards.find(card => !card.hidden)?.querySelector('h2').focus();
  }
  showResults.addEventListener('click', focusResult);
  search.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && !showResults.hidden) {
      event.preventDefault();
      focusResult();
    }
  });
  allMatches.addEventListener('click', () => {
    topic = 'all';
    filter(true);
    focusResult();
  });
  document.getElementById('short-reset').addEventListener('click', () => {
    topic = 'all';
    search.value = '';
    filter(true);
    search.focus();
  });
  search.addEventListener('input', () => filter(true));
  window.addEventListener('storage', progress);
  window.addEventListener('pageshow', () => { restore(); progress(); });
  window.addEventListener('popstate', restore);
  document.getElementById('short-controls').hidden = false;
  restore();
  progress();
})();
