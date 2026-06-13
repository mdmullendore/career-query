import { DateTime } from 'luxon';

export const ALLOWED_SCRAPE_HOURS_MT = new Set([7, 11, 14, 18]);

export function isWithinScrapeWindow(): boolean {
  const hour = DateTime.now().setZone('America/Denver').hour;
  return ALLOWED_SCRAPE_HOURS_MT.has(hour);
}

export const SCRAPE_WINDOW_LABEL = '7am, 11am, 2pm, and 6pm MT';
