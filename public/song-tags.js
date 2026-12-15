export const liturgicalTagOptions = [
  { id: 'advent', label: 'Avent', color: 'advent' },
  { id: 'lent', label: 'Carême', color: 'lent' },
  { id: 'christmas', label: 'Noël et Épiphanie', color: 'christmas' },
  { id: 'easter', label: 'Temps pascal', color: 'easter' },
  { id: 'passion-pentecost', label: 'Passion, Semaine sainte et Pentecôte', color: 'passion' },
  { id: 'ordinary', label: 'Ordinaire', color: 'ordinary' },
  { id: 'marian', label: 'Fêtes mariales', color: 'marian' }
];
const seasonLabels = new Map(liturgicalTagOptions.map(option => [option.id, option]));

export function getLiturgicalTagIds(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function liturgicalTagCheckboxes() {
  return liturgicalTagOptions.map(tag => `<label class="tag-choice"><input type="checkbox" data-liturgical-tag="${tag.id}"><span class="liturgical-tag" data-season="${tag.color}">${tag.label}</span></label>`).join('');
}

export function liturgicalTagsMarkup(value) {
  let tags = [];
  if (Array.isArray(value)) tags = value;
  else if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      tags = Array.isArray(parsed) ? parsed : [value];
    } catch {
      tags = value.split(/[;,|]/);
    }
  }
  const normalized = [...new Set(tags.map(tag => String(tag).trim()))]
    .map(tag => seasonLabels.get(tag)).filter(Boolean);
  if (!normalized.length) return '<div class="liturgical-tags"><span class="muted">Association liturgique non renseignée</span></div>';
  return `<div class="liturgical-tags">${normalized.map(tag => `<span class="liturgical-tag" data-season="${tag.color}">${tag.label}</span>`).join('')}</div>`;
}
