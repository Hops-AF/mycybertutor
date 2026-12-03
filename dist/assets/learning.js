/* Local learning recommendations. No requests or individual answers are stored. */
window.MYCT_LEARNING = (() => {
  const clean = (ids, data) => [...new Set((Array.isArray(ids) ? ids : []).filter(id => data.lessons.some(l => l.id === id)))];
  function next(state, data) {
    const unfinished = data.lessons.filter(l => !state.completed.includes(l.id));
    const last = data.lessons.find(l => l.id === state.lastLesson);
    const active = data.paths.find(p => p.id === state.activePath);
    if (active?.career) {
      const foundation=data.foundation.map(id=>data.lessons.find(l=>l.id===id)).find(l=>!state.completed.includes(l.id));
      const career=unfinished.find(l=>l.path===active.id);
      if (foundation || career) return foundation || career;
    }
    return unfinished.find(l => l.id === last?.id)
      || unfinished.find(l => l.path === active?.id)
      || unfinished.find(l => l.path === last?.path)
      || unfinished.find(l => clean(state.review, data).includes(l.id))
      || unfinished[0] || null;
  }
  function record(state, data, id, correct) {
    const review = clean(state.review, data).filter(item => item !== id);
    if (!correct && data.lessons.some(l => l.id === id)) review.push(id);
    return review;
  }
  function practice(state, data, mode) {
    const review = clean(state.review, data);
    if (mode === 'review') return data.lessons.filter(l => review.includes(l.id)).sort((a,b) => review.indexOf(a.id)-review.indexOf(b.id)).slice(0,5);
    const current = next(state, data) || data.lessons.find(l => l.id === state.lastLesson) || data.lessons[0];
    const completed = data.lessons.filter(l => state.completed.includes(l.id));
    const familiar = completed.sort((a,b) => Number(b.path === current?.path)-Number(a.path === current?.path));
    // Start with familiar topics, then fill the five-question session from the
    // current path. A single completed lesson should not shorten the session.
    const pool = [...familiar, ...data.lessons.filter(l => l.path === current?.path), ...data.lessons];
    return [...new Map(pool.map(l => [l.id,l])).values()].slice(0,5);
  }
  function lessonCheckpoint(id, raw) {
    if (!raw || typeof raw !== 'object' || !['essentials-3','essentials-2','essentials-8'].includes(id)) return null;
    const target = ['learn','try','lesson-checkin','recap'].includes(raw.target) ? raw.target : 'learn';
    const value = {target};
    if (raw.revealed === true) value.revealed = true;
    const lab = raw.practice;
    if (!lab || typeof lab !== 'object') return value;
    const subset = (items, allowed) => allowed.filter(item => Array.isArray(items) && items.includes(item));
    if (id === 'essentials-3') {
      const records = {};
      for (const message of ['urgent','receipt']) {
        const record = lab.records?.[message];
        records[message] = {inspected:subset(record?.inspected, ['sender','destination','request']),
          verified:record?.verified === true, reported:record?.reported === true};
      }
      value.practice = {selected:lab.selected === 'receipt' ? 'receipt' : 'urgent', records};
    } else if (id === 'essentials-2') {
      value.practice = {password:lab.password === 'unique' ? 'unique' : 'shared',
        method:['question','code','key'].includes(lab.method) ? lab.method : 'none',
        tested:lab.tested === true, seen:subset(lab.seen, ['reuse','unique','mfa'])};
    }
    return value;
  }
  function mergeLessonCheckpoint(id, local, incoming) {
    if (!local) return incoming;
    if (!incoming) return local;
    const combined = {...local};
    if (local.target === 'learn' && !local.practice && !local.revealed) combined.target = incoming.target;
    if (incoming.revealed) combined.revealed = true;
    if (!local.practice || !incoming.practice) {
      if (incoming.practice) combined.practice = incoming.practice;
      return combined;
    }
    const lab = {...local.practice};
    if (id === 'essentials-3') {
      lab.records = {};
      for (const message of ['urgent','receipt']) {
        const a = local.practice.records[message], b = incoming.practice.records[message];
        lab.records[message] = {inspected:[...new Set([...a.inspected, ...b.inspected])],
          verified:a.verified || b.verified, reported:a.reported || b.reported};
      }
    } else if (id === 'essentials-2') {
      lab.seen = [...new Set([...local.practice.seen, ...incoming.practice.seen])];
    }
    combined.practice = lab;
    return combined;
  }
  return {clean, next, record, practice, lessonCheckpoint, mergeLessonCheckpoint};
})();
