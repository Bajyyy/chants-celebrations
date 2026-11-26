const DAY_MS = 86400000;

function utcDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return null;
  const date = new Date(`${value}T12:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function weekday(date) {
  return date.getUTCDay();
}

function sundayOnOrBefore(date) {
  return addDays(date, -weekday(date));
}

function firstSundayOnOrAfter(date) {
  return addDays(date, (7 - weekday(date)) % 7);
}

function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function adventStart(year) {
  return sundayOnOrBefore(new Date(Date.UTC(year, 11, 3, 12)));
}

function liturgicalYearFor(date, thisYearAdvent) {
  const startYear = date >= thisYearAdvent ? date.getUTCFullYear() : date.getUTCFullYear() - 1;
  const cycleIndex = ((startYear - 2025) % 3 + 3) % 3;
  return { startYear, cycle: ['A', 'B', 'C'][cycleIndex] };
}

function franceEpiphany(year) {
  return firstSundayOnOrAfter(new Date(Date.UTC(year, 0, 2, 12)));
}

function franceBaptism(year) {
  return addDays(franceEpiphany(year), 7);
}

function dateRangeContains(date, start, end) {
  return date >= start && date <= end;
}

function celebration(title, key, rank, nature = 'official') {
  return { title, key, rank, nature, source: 'calendar' };
}

function fixedCelebration(date) {
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const fixed = new Map([
    ['1-1', ['Sainte Marie, Mère de Dieu', 'sainte-marie-mere-de-dieu', 'solemnity']],
    ['1-2', ['Saints Basile le Grand et Grégoire de Nazianze', 'basile-gregoire', 'memorial']],
    ['2-2', ['Présentation du Seigneur', 'presentation-du-seigneur', 'feast']],
    ['2-22', ['Chaire de saint Pierre, apôtre', 'chaire-saint-pierre', 'feast']],
    ['5-3', ['Saints Philippe et Jacques, apôtres', 'philippe-jacques', 'feast']],
    ['5-14', ['Saint Matthias, apôtre', 'matthias', 'feast']],
    ['5-31', ['Visitation de la Vierge Marie', 'visitation', 'feast']],
    ['6-24', ['Nativité de saint Jean Baptiste', 'nativite-jean-baptiste', 'solemnity']],
    ['6-29', ['Saints Pierre et Paul, apôtres', 'pierre-paul', 'solemnity']],
    ['7-3', ['Saint Thomas, apôtre', 'saint-thomas', 'feast']],
    ['7-22', ['Sainte Marie-Madeleine', 'marie-madeleine', 'feast']],
    ['7-25', ['Saint Jacques, apôtre', 'saint-jacques', 'feast']],
    ['8-6', ['Transfiguration du Seigneur', 'transfiguration', 'feast']],
    ['8-10', ['Saint Laurent, diacre et martyr', 'saint-laurent', 'feast']],
    ['8-15', ['Assomption de la Vierge Marie', 'assomption', 'solemnity']],
    ['8-24', ['Saint Barthélemy, apôtre', 'saint-barthelemy', 'feast']],
    ['9-8', ['Nativité de la Vierge Marie', 'nativite-vierge-marie', 'feast']],
    ['9-14', ['Exaltation de la Sainte Croix', 'exaltation-sainte-croix', 'feast']],
    ['9-21', ['Saint Matthieu, apôtre et évangéliste', 'saint-matthieu', 'feast']],
    ['9-29', ['Saints Michel, Gabriel et Raphaël, archanges', 'archanges', 'feast']],
    ['10-18', ['Saint Luc, évangéliste', 'saint-luc', 'feast']],
    ['10-28', ['Saints Simon et Jude, apôtres', 'simon-jude', 'feast']],
    ['11-1', ['Tous les saints', 'tous-les-saints', 'solemnity']],
    ['11-2', ['Commémoration de tous les fidèles défunts', 'fideles-defunts', 'commemoration']],
    ['11-9', ['Dédicace de la basilique du Latran', 'dedicace-latran', 'feast']],
    ['11-30', ['Saint André, apôtre', 'saint-andre', 'feast']],
    ['12-25', ['Nativité du Seigneur', 'nativite-du-seigneur', 'solemnity']],
    ['12-26', ['Saint Étienne, premier martyr', 'saint-etienne', 'feast']],
    ['12-27', ['Saint Jean, apôtre et évangéliste', 'saint-jean-evangeliste', 'feast']],
    ['12-28', ['Les Saints Innocents', 'saints-innocents', 'feast']]
  ]);
  const item = fixed.get(`${month}-${day}`);
  return item ? celebration(item[0], item[1], item[2]) : null;
}

function transferredFixedSolemnity(date, year, easter) {
  const solemnities = [
    { month: 2, day: 19, title: 'Saint Joseph, époux de la Vierge Marie', key: 'saint-joseph' },
    { month: 2, day: 25, title: 'Annonciation du Seigneur', key: 'annonciation' },
    { month: 11, day: 8, title: 'Immaculée Conception de la Vierge Marie', key: 'immaculee-conception' }
  ];
  const palm = addDays(easter, -7);
  const octaveEnd = addDays(easter, 7);

  for (const item of solemnities) {
    const original = new Date(Date.UTC(year, item.month, item.day, 12));
    let observed = original;
    if (dateRangeContains(original, palm, octaveEnd)) {
      observed = addDays(easter, 8);
    } else {
      const originalSeason = seasonFor(original, year, easter);
      if (weekday(original) === 0 && ['advent', 'lent', 'easter'].includes(originalSeason.key)) {
        observed = addDays(original, 1);
      }
    }

    if (dateKey(date) === dateKey(observed)) {
      const transferred = dateKey(observed) !== dateKey(original);
      return celebration(
        transferred ? `${item.title} (date transférée)` : item.title,
        item.key,
        'solemnity'
      );
    }
    if (dateKey(date) === dateKey(original) && dateKey(observed) !== dateKey(original)) {
      return null;
    }
  }
  return null;
}

function movableCelebration(date, year, easter) {
  const dayOffset = Math.round((date - easter) / DAY_MS);
  if (dayOffset === -46) return celebration('Mercredi des Cendres', 'mercredi-des-cendres', 'observance');
  if (dayOffset === -7) return celebration('Dimanche des Rameaux et de la Passion', 'rameaux', 'solemnity');
  if (dayOffset === -3) return celebration('Jeudi saint — Triduum pascal à partir de la célébration du soir', 'jeudi-saint', 'triduum');
  if (dayOffset === -2) return celebration('Vendredi saint', 'vendredi-saint', 'triduum');
  if (dayOffset === -1) return celebration('Samedi saint — Vigile pascale le soir', 'samedi-saint', 'triduum');
  if (dayOffset === 0) return celebration('Dimanche de Pâques — Résurrection du Seigneur', 'paques', 'solemnity');
  if (dayOffset === 7) return celebration('Deuxième dimanche de Pâques — Dimanche de la Divine Miséricorde', 'divine-misericorde', 'solemnity');
  if (dayOffset === 39) return celebration('Ascension du Seigneur', 'ascension', 'solemnity');
  if (dayOffset === 49) return celebration('Dimanche de Pentecôte', 'pentecote', 'solemnity');
  if (dayOffset === 56) return celebration('Sainte Trinité', 'sainte-trinite', 'solemnity');
  if (dayOffset === 63) return celebration('Saint-Sacrement du Corps et du Sang du Christ (France)', 'saint-sacrement', 'solemnity');
  if (dayOffset === 68) return celebration('Sacré-Cœur de Jésus', 'sacre-coeur', 'solemnity');
  if (dateKey(date) === dateKey(franceEpiphany(year))) return celebration('Épiphanie du Seigneur (France)', 'epiphanie', 'solemnity');
  if (dateKey(date) === dateKey(franceBaptism(year))) return celebration('Baptême du Seigneur', 'bapteme-du-seigneur', 'feast');

  const christmas = new Date(Date.UTC(year, 11, 25, 12));
  const holyFamilySunday = firstSundayOnOrAfter(addDays(christmas, 1));
  if (holyFamilySunday <= new Date(Date.UTC(year, 11, 31, 12)) && dateKey(date) === dateKey(holyFamilySunday)) {
    return celebration('Sainte Famille de Jésus, Marie et Joseph', 'sainte-famille', 'feast');
  }
  if (holyFamilySunday > new Date(Date.UTC(year, 11, 31, 12)) && dateKey(date) === `${year}-12-30`) {
    return celebration('Sainte Famille de Jésus, Marie et Joseph', 'sainte-famille', 'feast');
  }

  return null;
}

function seasonFor(date, year, easter) {
  const adventThisYear = adventStart(year);
  const ashWednesday = addDays(easter, -46);
  const triduumStart = addDays(easter, -3);
  const christmasLastYear = new Date(Date.UTC(year - 1, 11, 25, 12));
  const christmasThisYear = new Date(Date.UTC(year, 11, 25, 12));
  const christmasEnd = franceBaptism(year);

  if (date >= adventThisYear && date < new Date(Date.UTC(year, 11, 25, 12))) {
    return { key: 'advent', name: 'Temps de l’Avent' };
  }
  if ((date >= christmasLastYear && date <= christmasEnd) || date >= christmasThisYear) {
    return { key: 'christmas', name: 'Temps de Noël' };
  }
  if (date >= triduumStart && date < easter) {
    return { key: 'triduum', name: 'Triduum pascal' };
  }
  if (date >= easter && date <= addDays(easter, 49)) {
    return { key: 'easter', name: 'Temps pascal' };
  }
  if (date >= ashWednesday && date < triduumStart) {
    return { key: 'lent', name: 'Temps du Carême' };
  }
  return { key: 'ordinary', name: 'Temps ordinaire' };
}

function sundayDescription(date, season, year, easter) {
  if (weekday(date) !== 0) return null;
  if (season.key === 'advent') {
    const number = Math.floor((date - adventStart(year)) / (7 * DAY_MS)) + 1;
    return `${number}${number === 1 ? 'er' : 'e'} dimanche de l’Avent`;
  }
  if (season.key === 'lent') {
    const firstSunday = addDays(easter, -42);
    const number = Math.floor((date - firstSunday) / (7 * DAY_MS)) + 1;
    return `${number}${number === 1 ? 'er' : 'e'} dimanche de Carême`;
  }
  if (season.key === 'easter') {
    const number = Math.floor((date - easter) / (7 * DAY_MS)) + 1;
    return `${number}${number === 1 ? 'er' : 'e'} dimanche de Pâques`;
  }
  if (season.key === 'ordinary') {
    const baptism = franceBaptism(year);
    const firstOrdinarySunday = addDays(baptism, 7);
    if (date < firstOrdinarySunday) return 'Dimanche du Baptême du Seigneur';
    const pentecost = addDays(easter, 49);
    if (date > pentecost) {
      const lastSundayBeforeAdvent = addDays(adventStart(year), -7);
      const number = 34 - Math.round((lastSundayBeforeAdvent - date) / (7 * DAY_MS));
      return `${number}e dimanche du temps ordinaire`;
    }
    const number = Math.floor((date - baptism) / (7 * DAY_MS)) + 1;
    return `${number}e dimanche du temps ordinaire`;
  }
  return null;
}

export function getLiturgicalContext(dateText, selectedCelebration = null) {
  const date = utcDate(dateText);
  if (!date) {
    return {
      date: String(dateText || ''),
      uncertain: true,
      uncertaintyReasons: ['La date fournie est invalide.'],
      message: 'Date liturgique invalide.'
    };
  }

  const year = date.getUTCFullYear();
  const easter = easterSunday(year);
  const season = seasonFor(date, year, easter);
  const liturgicalYear = liturgicalYearFor(date, adventStart(year));
  const sunday = sundayDescription(date, season, year, easter);
  let observance = movableCelebration(date, year, easter) ||
    transferredFixedSolemnity(date, year, easter) ||
    fixedCelebration(date);

  if (date.getUTCMonth() === 11 && date.getUTCDate() === 24) {
    observance = celebration('Veille de la Nativité du Seigneur', 'veille-noel', 'observance');
  }
  if (date.getUTCMonth() === 11 && date.getUTCDate() === 31) {
    observance ||= celebration('Septième jour dans l’octave de Noël', 'octave-noel', 'observance');
  }
  if (date.getUTCMonth() === 0 && date.getUTCDate() <= 8 && season.key === 'christmas') {
    observance ||= celebration('Jour du temps de Noël', 'jour-noel', 'observance');
  }
  if (!observance && sunday) {
    observance = celebration(sunday, `sunday-${season.key}-${dateKey(date)}`, 'sunday');
  }

  const isBoundaryUncertain =
    (season.key === 'triduum' && (dateKey(date) === dateKey(addDays(easter, -3)) || dateKey(date) === dateKey(addDays(easter, -1)))) ||
    (date.getUTCMonth() === 11 && date.getUTCDate() === 24);
  const reasons = [];
  if (selectedCelebration) {
    observance = {
      title: selectedCelebration.title,
      key: `local-${selectedCelebration.id}`,
      rank: selectedCelebration.kind,
      nature: selectedCelebration.nature || 'local',
      source: 'admin',
      id: selectedCelebration.id
    };
  } else {
    reasons.push('Le calendrier propre au diocèse et les célébrations locales ne sont pas fournis. Le résultat décrit le calendrier général français ; confirmez les fêtes locales.');
  }
  if (isBoundaryUncertain) {
    reasons.push('Cette date comprend une transition liturgique au cours de la journée ; le contexte précis dépend de l’heure de la célébration.');
  }

  const completeForDate = Boolean(selectedCelebration || (observance && ['solemnity', 'feast', 'triduum'].includes(observance.rank) && !isBoundaryUncertain));
  return {
    date: dateKey(date),
    uncertain: !completeForDate || isBoundaryUncertain,
    uncertaintyReasons: reasons,
    time: season.name,
    season: season.key,
    dateType: observance?.rank === 'solemnity' ? 'Solennité'
      : observance?.rank === 'feast' ? 'Fête'
        : observance?.rank === 'memorial' ? 'Mémoire'
        : observance?.rank === 'triduum' ? 'Triduum pascal'
          : observance?.rank === 'commemoration' ? 'Commémoration'
            : observance?.source === 'admin' && observance.rank === 'exception' ? 'Célébration exceptionnelle'
            : sunday || 'Jour de semaine',
    liturgicalYear: liturgicalYear.cycle,
    liturgicalYearStart: liturgicalYear.startYear,
    summary: observance?.title || sunday || season.name,
    observance,
    celebration: observance?.source === 'admin' ? observance : null,
    celebrationKey: observance?.key || null,
    hasOwnCelebration: Boolean(observance?.source === 'admin' || (observance && ['solemnity', 'feast', 'triduum'].includes(observance.rank))),
    rulesNote: 'Le calendrier calcule les saisons et les principales célébrations du calendrier général français. Les propres diocésains et locaux doivent être ajoutés puis validés par l’administrateur.'
  };
}

function ruleAppliesToDate(rule, context) {
  if (rule.applies_from && context.date < rule.applies_from) return false;
  if (rule.applies_to && context.date > rule.applies_to) return false;
  return true;
}

function ruleAppliesToContext(rule, context) {
  if (!rule.published || !ruleAppliesToDate(rule, context)) return false;

  if (context.celebration?.source === 'admin') {
    return rule.scope === 'all' || rule.celebration_id === context.celebration.id;
  }

  if (context.hasOwnCelebration) {
    return rule.scope === 'all' ||
      rule.scope === `celebration:${context.celebrationKey}` ||
      (context.celebration?.id && rule.celebration_id === context.celebration.id);
  }

  if (rule.celebration_id) return false;
  return rule.scope === 'all' || rule.scope === `season:${context.season}`;
}

const STATUS_PRIORITY = { recommended: 1, discouraged: 2, incompatible: 3 };

export function evaluateSelection(context, rules, { categoryId, songId = null } = {}) {
  const applicableRules = rules.filter(rule => {
    if (!ruleAppliesToContext(rule, context)) return false;
    const hasTarget = Boolean(rule.category_id || rule.song_id);
    if (!hasTarget) return true;
    return (rule.category_id && rule.category_id === categoryId) ||
      (songId && rule.song_id && rule.song_id === songId);
  });
  applicableRules.sort((a, b) => (STATUS_PRIORITY[b.status] || 0) - (STATUS_PRIORITY[a.status] || 0));
  const decision = applicableRules[0] || null;
  return {
    status: decision?.status || 'recommended',
    rules: applicableRules,
    reason: decision?.reason || '',
    source: decision?.nature || null,
    incompatible: decision?.status === 'incompatible'
  };
}

export function getEasterSunday(year) {
  return dateKey(easterSunday(year));
}

export function isValidLiturgicalDate(dateText) {
  return utcDate(dateText) !== null;
}
