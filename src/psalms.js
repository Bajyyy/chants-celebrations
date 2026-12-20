import fs from 'node:fs';

export const psalmCatalog = JSON.parse(fs.readFileSync(new URL('./psalm-catalog.json', import.meta.url), 'utf8'));
const entriesById = new Map(psalmCatalog.map(entry => [entry.id, entry]));

export function psalmEntry(id) {
  return entriesById.get(id);
}

export function psalmDayKey(context) {
  if (!context?.calendarCelebrationKey || context.celebrationKey?.startsWith('local-')) return '';
  const key = context.calendarCelebrationKey;
  if (!key.startsWith('sunday-')) return key;
  const week = context.observance?.title.match(/^(\d+)(?:er|e) dimanche/i)?.[1];
  return week ? `${context.season}-${week}` : '';
}

export function psalmForDay(songId, context) {
  const entry = psalmEntry(songId);
  return Boolean(entry?.key && entry.key === psalmDayKey(context) &&
    (!entry.cycle || entry.cycle === context.liturgicalYear));
}
