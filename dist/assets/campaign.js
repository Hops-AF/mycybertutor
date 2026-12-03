/* Keep an already-open homepage aligned with the hosted campaign clock. */
(() => {
  'use strict';
  const hero = document.getElementById('campaign-hero');
  if (!hero) return;
  const spotlight = document.getElementById('homepage-short');
  const thumbnail = spotlight?.querySelector('[data-campaign-thumbnail]');
  let timer;
  let loading = false;
  function apply(active) {
    if (!active || !active.fields || !/^\/(?:lessons\/[a-z0-9-]+\/(?:#[a-z0-9-]+)?|shorts\/|#paths)$/.test(active.lessonUrl) || !/^https:\/\/www\.youtube\.com\/shorts\/[A-Za-z0-9_-]{11}$/.test(active.videoUrl)) return;
    document.querySelectorAll('[data-campaign-field]').forEach(node => {
      const value = active.fields[node.dataset.campaignField];
      if (typeof value === 'string') node.textContent = value;
    });
    document.querySelectorAll('[data-campaign-link="lesson"]').forEach(node => node.href = active.lessonUrl);
    document.querySelectorAll('[data-campaign-link="video"]').forEach(node => node.href = active.videoUrl);
    hero.dataset.campaignDay = String(active.day ?? 'evergreen');
    if (thumbnail) {
      const videoId = active.videoUrl.split('/').at(-1);
      const candidates = active.optimizedThumbnailSources?.length ? active.optimizedThumbnailSources : active.thumbnailSources;
      const sources = Array.isArray(candidates) ? candidates.filter(source =>
        Number.isInteger(source?.width) && source.width > 0 &&
        [1, 2].some(version => source.url === `/assets/shorts/home/${videoId}-${source.width}w-v${version}.webp`)
      ) : [];
      if (sources.length) {
        thumbnail.setAttribute('alt', active.thumbnailAlt || active.fields.featureTitle);
        thumbnail.setAttribute('srcset', sources.map(source => `${source.url} ${source.width}w`).join(', '));
        thumbnail.setAttribute('src', (sources.find(source => source.width === 162) || sources[0]).url);
      } else {
        thumbnail.setAttribute('alt', '');
        thumbnail.removeAttribute('src');
        thumbnail.removeAttribute('srcset');
      }
    }
    if (spotlight) spotlight.hidden = active.day == null && !active.featureId;
  }
  async function refresh() {
    clearTimeout(timer);
    if (document.hidden || loading) return;
    loading = true;
    let delay = 60000;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch('/api/campaign', {cache:'no-store', signal:controller.signal});
      if (!response.ok) throw new Error('Campaign unavailable');
      const current = await response.json();
      apply(current.active);
      const untilNext = Date.parse(current.nextAt) - Date.parse(current.serverNow);
      // Use elapsed server-relative time, not the visitor's wall clock.
      delay = Number.isFinite(untilNext) ? Math.min(900000, Math.max(1000, untilNext + 250)) : 900000;
    } catch {
      // Keep the complete server-rendered feature when offline or retrying.
    } finally {
      clearTimeout(timeout);
      loading = false;
      if (!document.hidden) timer = setTimeout(refresh, delay);
    }
  }
  document.addEventListener('visibilitychange', () => {
    clearTimeout(timer);
    if (!document.hidden) void refresh();
  });
  window.addEventListener('pageshow', () => { void refresh(); });
  void refresh();
})();
