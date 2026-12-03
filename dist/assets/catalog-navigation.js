'use strict';

(() => {
  const fillerWords = new Set('a an and are at can do for from got how i if in into is it me my of on or should the to what with you your'.split(' '));
  function searchPhrase(text) {
    const words = text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/['’]/g, '').match(/[\p{L}\p{N}]+/gu) || [];
    const keywords = words.filter(word => !fillerWords.has(word));
    return (keywords.length ? keywords : words).join(' ');
  }

  function indexLesson(node, lesson) {
    const title = searchPhrase(node.querySelector('strong').textContent);
    const slug = searchPhrase(new URL(node.href).pathname.split('/').filter(Boolean).at(-1));
    const aliases = node.dataset.directoryAliases?.split('|').map(searchPhrase) || [];
    const takeaway = lesson?.takeaway || '';
    node.querySelector('.directory-summary').textContent = takeaway;
    const fields = [
      [title, 5], ...aliases.map(alias => [alias, 4]), [slug, 3],
      [searchPhrase(lesson?.intro || ''), 2], [searchPhrase(takeaway), 2],
      [searchPhrase(node.closest('[data-directory-group]').querySelector('h2').textContent), 1],
    ];
    const weights = new Map();
    for (const [phrase, weight] of fields) {
      for (const word of phrase.split(' ')) weights.set(word, Math.max(weight, weights.get(word) || 0));
    }
    return {node, list: node.parentElement, title, slug, aliases, fields, weights};
  }

  function rankLesson(entry, phrase, terms) {
    // Exact titles and aliases come first, then longer fields that contain the phrase.
    const exact = entry.title === phrase ? 3 : entry.aliases.includes(phrase) ? 2 : entry.slug === phrase ? 1 : 0;
    let phraseWeight = 0;
    for (const [field, weight] of entry.fields) {
      if (` ${field} `.includes(` ${phrase} `)) phraseWeight = Math.max(phraseWeight, weight);
    }
    let wordWeight = 0;
    for (const term of terms) {
      const weight = entry.weights.get(term);
      if (weight) wordWeight += weight;
      else if (term.length >= 3 && [...entry.weights.keys()].some(word => word.startsWith(term))) wordWeight += 0.5;
      else return 0;
    }
    return exact * 100 + phraseWeight * 10 + wordWeight / terms.length;
  }

  function lessonFilter(search, results, count) {
    const groups = [...document.querySelectorAll('[data-directory-group]')];
    const lessons = new Map(window.MYCT_DATA?.lessons?.map(lesson => [lesson.id, lesson]));
    const entries = [...document.querySelectorAll('[data-directory-item]')]
      .map(node => indexLesson(node, lessons.get(node.querySelector('[data-done]').dataset.done)));
    const topics = document.querySelector('[data-directory-topics]');
    const suggestions = document.querySelector('[data-directory-suggestions]');
    let previousPhrase;
    let best;
    return () => {
      const phrase = searchPhrase(search.value) || search.value.trim();
      if (phrase === previousPhrase) return;
      const searching = Boolean(phrase);
      let found = entries.length;
      best?.removeAttribute('data-directory-best');
      best = undefined;
      if (searching) {
        const terms = [...new Set(phrase.split(' '))];
        const matches = entries.map(entry => ({node: entry.node, score: rankLesson(entry, phrase, terms)}))
          .filter(match => match.score).sort((a, b) => b.score - a.score);
        results.replaceChildren(...matches.map(match => match.node));
        found = matches.length;
        if (found > 1 && matches[0].score >= 100 && matches[0].score > matches[1].score) {
          best = matches[0].node;
          best.setAttribute('data-directory-best', '');
        }
      } else if (previousPhrase) {
        for (const {node, list} of entries) list.append(node);
      }
      for (const group of groups) group.hidden = searching;
      topics.hidden = searching;
      results.hidden = !searching || found === 0;
      suggestions.hidden = !searching || found > 0;
      const status = found ? `${found} lesson${found === 1 ? '' : 's'}` : 'No matching lessons. Try a shorter search.';
      if (count.textContent !== status) count.textContent = status;
      previousPhrase = phrase;
    };
  }

  function glossaryFilter(search, count) {
    const entries = [...document.querySelectorAll('.glossary-item[data-directory-item]')].map(node => ({
      node, text: [node.querySelector('h2').textContent, node.querySelector('p').textContent].join(' ').toLowerCase(),
    }));
    return () => {
      const query = search.value.trim().toLowerCase();
      let found = 0;
      for (const {node, text} of entries) {
        node.hidden = !text.includes(query);
        if (!node.hidden) found++;
      }
      const status = found ? `${found} term${found === 1 ? '' : 's'}` : 'No matching terms. Try another search.';
      if (count.textContent !== status) count.textContent = status;
    };
  }

  const search = document.querySelector('[data-directory-search]');
  const badges = [...document.querySelectorAll('[data-done]')];
  if (search) {
    const results = document.querySelector('[data-directory-results]');
    const count = document.querySelector('[data-directory-count]');
    const filter = results ? lessonFilter(search, results, count) : glossaryFilter(search, count);
    document.querySelector('[data-directory-tools]').hidden = false;
    const clear = document.querySelector('[data-directory-clear]');
    function applySearch() {
      clear.hidden = !search.value;
      filter();
    }
    function saveSearch() {
      const url = new URL(window.location.href);
      const query = search.value.trim();
      if (query) url.searchParams.set('q', query);
      else url.searchParams.delete('q');
      if (query && url.hash.startsWith('#topic-')) url.hash = '';
      if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
      applySearch();
    }
    function restoreSearch() {
      search.value = (new URL(window.location.href).searchParams.get('q') || '').slice(0, search.maxLength);
      applySearch();
    }
    clear.addEventListener('click', () => {
      search.value = '';
      saveSearch();
      search.focus();
    });
    search.addEventListener('input', saveSearch);
    window.addEventListener('pageshow', restoreSearch);
    window.addEventListener('popstate', restoreSearch);
    restoreSearch();
  }
  function showCompletion() {
    let completed;
    try {
      completed = JSON.parse(localStorage.getItem('mycybertutor.progress.v1'))?.completed;
    } catch { completed = []; }
    const done = new Set(Array.isArray(completed) ? completed : []);
    for (const badge of badges) badge.hidden = !done.has(badge.dataset.done);
  }
  showCompletion();
  window.addEventListener('pageshow', showCompletion);
  window.addEventListener('storage', showCompletion);
})();
