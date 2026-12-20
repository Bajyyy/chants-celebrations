import { db } from './database.js';
import { normalizeLiturgicalTags } from './liturgical-tags.js';
import { contextLiturgicalTags, evaluateSelection, getLiturgicalContext, isRequiredCategory, isValidLiturgicalDate } from './liturgy.js';
import { createPartitionLookup } from './partitions.js';
import { psalmEntry, psalmForDay } from './psalms.js';

const titleCollator = new Intl.Collator('fr', { sensitivity: 'base' });

export function getValidatedCelebration(date, celebrationId) {
  if (!celebrationId) return null;
  const record = db.prepare('SELECT * FROM celebrations WHERE id = ? AND celebration_date = ? AND published = 1')
    .get(celebrationId, date);
  return record || null;
}

export function getPreparationContext(date, celebrationId) {
  if (!isValidLiturgicalDate(date)) return { error: 'Date invalide.' };
  let selectedCelebration = null;
  let ambiguousCelebrationCount = 0;
  if (celebrationId) {
    selectedCelebration = getValidatedCelebration(date, celebrationId);
    if (!selectedCelebration) return { error: 'Célébration inconnue, non validée ou associée à une autre date.' };
  } else {
    const datedCelebrations = db.prepare('SELECT * FROM celebrations WHERE celebration_date = ? AND published = 1 ORDER BY title').all(date);
    if (datedCelebrations.length === 1) selectedCelebration = datedCelebrations[0];
    else ambiguousCelebrationCount = datedCelebrations.length;
  }
  const context = getLiturgicalContext(date, selectedCelebration);
  if (ambiguousCelebrationCount > 1) {
    context.uncertain = true;
    context.hasOwnCelebration = true;
    context.uncertaintyReasons.push('Plusieurs célébrations validées existent à cette date ; le contexte propre doit être clarifié par l’administrateur.');
  }
  return { context };
}

function selectionData() {
  const rules = db.prepare('SELECT * FROM liturgical_rules WHERE published = 1').all();
  const categories = db.prepare('SELECT * FROM categories WHERE active = 1 ORDER BY sort_order').all();
  const songs = db.prepare(`
    SELECT s.*, c.name AS category_name
    FROM songs s JOIN categories c ON c.id = s.category_id
    WHERE s.active = 1 AND c.active = 1
  `).all();
  return { rules, categories, songs };
}

function compareSongs(left, right) {
  if (left.psalm_for_day !== right.psalm_for_day) return Number(right.psalm_for_day) - Number(left.psalm_for_day);
  const leftRank = left.decision.status === 'discouraged' ? 2 : left.matches_context_tag ? 0 : 1;
  const rightRank = right.decision.status === 'discouraged' ? 2 : right.matches_context_tag ? 0 : 1;
  return leftRank - rightRank || titleCollator.compare(left.title, right.title);
}

export function liturgySelection(date, celebrationId, storageDirectory) {
  const { context, error } = getPreparationContext(date, celebrationId);
  if (error) return { error };
  const { rules, categories, songs } = selectionData();
  const contextTags = new Set(contextLiturgicalTags(context));
  const partitionStatus = createPartitionLookup(storageDirectory);
  const songsByCategory = new Map(categories.map(category => [category.id, []]));

  for (const song of songs) {
    songsByCategory.get(song.category_id).push({
      ...song,
      usage_count: Number(song.usage_count || 0),
      matches_context_tag: normalizeLiturgicalTags(song.liturgical_tags).some(tag => contextTags.has(tag)),
      has_partition: partitionStatus(song).has_partition,
      psalm_for_day: song.category_id === 'psaume' && psalmForDay(song.id, context),
      psalm_occasion: psalmEntry(song.id)?.occasion,
      decision: evaluateSelection(context, rules, { categoryId: song.category_id, songId: song.id, songLyrics: song.lyrics })
    });
  }

  return {
    context,
    categories: categories.map(category => ({
      ...category,
      decision: evaluateSelection(context, rules, { categoryId: category.id }),
      required: isRequiredCategory(context, category),
      songs: songsByCategory.get(category.id).sort(compareSongs)
    }))
  };
}

export function validateLiturgicalSelection(date, celebrationId, selection, previousSelection = []) {
  const { context, error } = getPreparationContext(date, celebrationId);
  if (error) return error;
  const { rules, categories, songs } = selectionData();
  const previousKyrie = new Set(previousSelection.filter(item => item?.category_id === 'kyrie').map(item => item.song_id));
  const keptKyrie = previousKyrie.size > 1 && selection
    .filter(item => item?.category_id === 'kyrie')
    .every(item => previousKyrie.has(item.song_id));
  const seenCategories = new Set();
  const seenSongs = new Set();
  const songsById = new Map(songs.map(song => [song.id, song]));
  const categoriesById = new Map(categories.map(category => [category.id, category]));
  for (const item of selection) {
    if (!item || typeof item.song_id !== 'string' || typeof item.category_id !== 'string') {
      return 'Chaque chant sélectionné doit référencer un chant et une catégorie.';
    }
    if (seenSongs.has(`${item.category_id}:${item.song_id}`)) return 'Un même chant ne peut pas être sélectionné plusieurs fois dans une catégorie.';
    seenSongs.add(`${item.category_id}:${item.song_id}`);
    const allowsMultiple = item.category_id === 'chants-scouts' || (item.category_id === 'kyrie' && keptKyrie);
    if (seenCategories.has(item.category_id) && !allowsMultiple) {
      return 'Un seul chant par catégorie peut être sélectionné.';
    }
    seenCategories.add(item.category_id);
    const category = categoriesById.get(item.category_id);
    if (!category) return 'Catégorie sélectionnée inconnue ou inactive.';
    const categoryDecision = evaluateSelection(context, rules, { categoryId: category.id });
    if (categoryDecision.incompatible) {
      return `Catégorie incompatible : ${category.name} — ${categoryDecision.reason || 'règle validée'}.`;
    }
    const song = songsById.get(item.song_id);
    if (!song || song.category_id !== item.category_id) return 'Chant sélectionné inconnu, inactif ou associé à une autre catégorie.';
    const songDecision = evaluateSelection(context, rules, { categoryId: category.id, songId: song.id, songLyrics: song.lyrics });
    if (songDecision.incompatible) {
      return `Chant incompatible : ${song.title} — ${songDecision.reason || 'règle validée'}.`;
    }
  }
  const entry = selection.find(item => item.category_id === 'chant-entree');
  const exit = selection.find(item => item.category_id === 'envoi');
  const entrySong = entry ? songsById.get(entry.song_id) : null;
  const exitSong = exit ? songsById.get(exit.song_id) : null;
  if (entry && exit && (entry.song_id === exit.song_id ||
      (entrySong?.source_identity && entrySong.source_identity === exitSong?.source_identity))) {
    return 'Le même chant ne peut pas être utilisé à l’entrée et à l’envoi.';
  }
  return null;
}
