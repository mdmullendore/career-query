import { DateTime } from 'luxon';

export const ALLOWED_SCRAPE_HOURS_MT = new Set([7, 11, 14, 18]);
export const DEAD_JOBS_DIGEST_HOUR_MT = 19;

export function isWithinScrapeWindow(): boolean {
  const hour = DateTime.now().setZone('America/Denver').hour;
  return ALLOWED_SCRAPE_HOURS_MT.has(hour);
}

export function isDeadJobsDigestWindow(): boolean {
  const hour = DateTime.now().setZone('America/Denver').hour;
  return hour === DEAD_JOBS_DIGEST_HOUR_MT;
}

export function getMountainTimeDayBounds(now = DateTime.now()): { start: Date; end: Date } {
  const mt = now.setZone('America/Denver');
  return {
    start: mt.startOf('day').toJSDate(),
    end: mt.endOf('day').toJSDate(),
  };
}

export const SCRAPE_WINDOW_LABEL = '7am, 11am, 2pm, and 6pm MT';
export const DEAD_JOBS_DIGEST_LABEL = '7pm MT';
