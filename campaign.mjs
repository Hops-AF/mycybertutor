import calendar from './campaign-data.mjs';

const schedule = [...calendar.entries, calendar.afterCampaign, ...calendar.featuredShorts];

// Absolute timestamps carry the confirmed Central-time offset. Visitor clocks
// and time zones never choose the published campaign day.
export function campaignAt(now = Date.now()) {
  const time = Number(now);
  if (!Number.isFinite(time)) throw new TypeError('A valid server time is required.');
  let active = schedule[0];
  let next;
  for (const entry of schedule) {
    if (Date.parse(entry.releaseAt) > time) {
      next = entry;
      break;
    }
    active = entry;
  }
  return {
    version: calendar.version,
    timezone: calendar.timezone,
    serverNow: new Date(time).toISOString(),
    nextAt: next?.releaseAt ?? null,
    active: {
      day: active.day,
      featureId: active.featureId ?? null,
      lessonUrl: active.lessonUrl,
      videoUrl: active.videoUrl,
      thumbnailAlt: active.thumbnailAlt ?? '',
      // Open tabs using the previous campaign script still expect the original URLs.
      thumbnailSources: active.thumbnailSources ?? [],
      optimizedThumbnailSources: active.optimizedThumbnailSources ?? [],
      thumbnailUrl: active.thumbnailUrl ?? null,
      fields: active.fields,
    },
  };
}
