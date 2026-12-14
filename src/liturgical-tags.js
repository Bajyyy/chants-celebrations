export const LITURGICAL_TAGS = Object.freeze([
  { id: 'advent', label: 'Avent', color: 'advent', marker: '🟣' },
  { id: 'lent', label: 'Carême', color: 'lent', marker: '🟪' },
  { id: 'christmas', label: 'Noël et Épiphanie', color: 'christmas', marker: '⚪' },
  { id: 'easter', label: 'Temps pascal', color: 'easter', marker: '🟡' },
  { id: 'passion-pentecost', label: 'Passion, Semaine sainte et Pentecôte', color: 'passion', marker: '🔴' },
  { id: 'ordinary', label: 'Temps ordinaire', color: 'ordinary', marker: '🟢' },
  { id: 'marian', label: 'Fêtes mariales', color: 'marian', marker: '🔵' }
]);

const TAG_IDS = new Set(LITURGICAL_TAGS.map(tag => tag.id));
const MARKER_TAGS = new Map(LITURGICAL_TAGS.map(tag => [tag.marker, tag.id]));

export function normalizeLiturgicalTags(value) {
  let candidates = [];
  if (Array.isArray(value)) {
    candidates = value;
  } else if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      candidates = Array.isArray(parsed) ? parsed : [value];
    } catch {
      candidates = [...value].flatMap(marker => {
        const tag = MARKER_TAGS.get(marker);
        return tag ? [tag] : [];
      });
    }
  }

  return [...new Set(candidates
    .map(candidate => typeof candidate === 'string' ? candidate.trim() : '')
    .filter(candidate => TAG_IDS.has(candidate)))];
}

export function sourceMarkerToTags(marker) {
  return normalizeLiturgicalTags(String(marker || ''));
}
