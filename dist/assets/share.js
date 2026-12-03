/* Public milestone messages. Never serialize the private progress backup. */
(() => {
  'use strict';
  const SITE_URL = 'https://mycybertutor.com/';
  function createMessage(progress, data, includeScore = false) {
    const completed = new Set(progress.completed);
    const count = data.lessons.filter(l => completed.has(l.id)).length;
    const paths = data.paths.filter(p => {
      const lessons = data.lessons.filter(l => l.path === p.id);
      return lessons.length > 0 && lessons.every(l => completed.has(l.id));
    }).length;
    const parts = [count
      ? `I've completed ${count} of ${data.lessons.length} cybersecurity lessons on MyCyberTutor!`
      : "I'm starting my cybersecurity learning journey with MyCyberTutor!"];
    if (paths) parts.push(`${paths} learning ${paths === 1 ? 'path' : 'paths'} complete.`);
    const results = progress.quizzes.filter(q => q.mode === 'quiz' && q.total > 0);
    if (includeScore && results.length) {
      const best = Math.max(...results.map(q => Math.round(100 * q.score / q.total)));
      parts.push(`My best practice quiz: ${best}%.`);
    }
    parts.push('Learn with me.');
    const text = parts.join(' ');
    return {title:'MyCyberTutor progress', text, url:SITE_URL, fullText:`${text}\n${SITE_URL}`};
  }
  function links(message) {
    const url = encodeURIComponent(message.url);
    const text = encodeURIComponent(message.text);
    const full = encodeURIComponent(message.fullText);
    return {
      x:`https://x.com/intent/tweet?text=${text}&url=${url}`,
      whatsapp:`https://wa.me/?text=${full}`,
      facebook:`https://www.facebook.com/sharer/sharer.php?u=${url}`,
      linkedin:`https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      sms:`sms:?body=${full}`,
    };
  }
  window.MYCT_SHARE = Object.freeze({createMessage, links});
})();
