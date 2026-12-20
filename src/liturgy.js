const DAY_MS = 86400000;

export const LITURGICAL_CONTENT = {
  advent: {
    title: 'Avent',
    description: 'L’Avent est un temps d’attente et de préparation à la venue du Christ. Les chants doivent exprimer l’espérance, la veille, la conversion et l’attente du Messie. Il convient de ne pas anticiper pleinement la joie de Noël. Une attention particulière peut être portée à la figure de Marie.',
    omittedCategories: ['gloria'],
    prefer: ['attente', 'espérance', 'conversion', 'venue du Messie', 'Marie'],
    avoid: ['chants de Noël', 'chants de la Nativité', 'chants trop festifs']
  },
  christmas: {
    title: 'Temps de Noël',
    description: 'Noël célèbre la naissance du Christ, son incarnation et sa manifestation au monde. Les chants doivent exprimer la joie, la lumière, la paix et la venue du Sauveur. Le répertoire peut évoluer selon la fête célébrée : naissance du Christ, Sainte Famille, Épiphanie ou Baptême du Seigneur.',
    omittedCategories: [],
    prefer: ['Nativité', 'incarnation', 'lumière', 'joie', 'paix'],
    avoid: ['chants de Carême', 'chants de pénitence', 'chants de la Passion']
  },
  ordinary: {
    title: 'Temps ordinaire',
    description: 'Le temps ordinaire célèbre le mystère du Christ dans sa plénitude, son enseignement et sa mission. Les chants doivent être choisis en fonction des lectures du dimanche et de la vie chrétienne.',
    omittedCategories: [],
    prefer: ['vie du Christ', 'enseignement', 'mission', 'foi', 'rassemblement de l’Église'],
    avoid: ['chants de Noël', 'chants de Pâques', 'chants de la Passion sans rapport avec les lectures ou la célébration']
  },
  lent: {
    title: 'Temps du Carême',
    description: 'Le Carême est un temps de conversion, de pénitence, de prière et de préparation à Pâques. Les chants doivent favoriser le recueillement, le retour à Dieu et la méditation. L’Alléluia est supprimé pendant toute cette période.',
    omittedCategories: ['gloria', 'alleluia'],
    prefer: ['conversion', 'repentir', 'miséricorde', 'prière', 'retour à Dieu', 'fragilité humaine'],
    avoid: ['Alléluia', 'chants de Résurrection', 'chants festifs de Pâques', 'chants de Noël', 'chants d’entrée trop triomphants']
  },
  triduum: {
    title: 'Semaine sainte',
    description: 'Les célébrations de la Semaine sainte sont particulières et ne suivent pas simplement les règles générales du Carême.',
    omittedCategories: [],
    prefer: ['Passion', 'Croix', 'Eucharistie', 'Résurrection', 'lumière'],
    avoid: ['chants festifs sans rapport avec la célébration']
  },
  easter: {
    title: 'Temps pascal',
    description: 'Le temps pascal dure cinquante jours, du dimanche de Pâques jusqu’au dimanche de Pentecôte inclus. Il célèbre la Résurrection du Christ, sa victoire sur la mort et la vie nouvelle.',
    omittedCategories: [],
    prefer: ['Résurrection', 'vie nouvelle', 'joie', 'victoire du Christ', 'lumière'],
    avoid: []
  }
};

export const CELEBRATION_CONTENT = {
  'mercredi-des-cendres': { title: 'Mercredi des Cendres', description: 'Cette célébration ouvre le Carême. Les chants doivent exprimer la conversion, le repentir, la miséricorde de Dieu, le retour à Dieu et la fragilité humaine.', omittedCategories: ['gloria', 'alleluia'], prefer: ['conversion', 'repentir', 'miséricorde'] },
  'sunday-lent-4': { title: 'Dimanche de Laetare', description: 'Le quatrième dimanche du Carême possède un caractère de joie particulière au milieu de cette période de pénitence. Les chants peuvent exprimer cette espérance, sans anticiper pleinement la joie pascale.', omittedCategories: ['gloria', 'alleluia'], prefer: ['espérance', 'joie intérieure', 'conversion'] },
  'rameaux': { title: 'Dimanche des Rameaux', description: 'Le dimanche des Rameaux célèbre l’entrée de Jésus à Jérusalem et annonce sa Passion. Les chants doivent traduire le passage de l’acclamation joyeuse à la méditation de la souffrance du Christ.', omittedCategories: ['gloria', 'alleluia'], prefer: ['Hosanna', 'Christ Roi', 'entrée à Jérusalem', 'Croix', 'Passion'], avoid: ['chants sans rapport avec la Passion'] },
  'jeudi-saint': { title: 'Jeudi saint', description: 'Le Jeudi saint célèbre l’institution de l’Eucharistie, l’institution du sacerdoce et le commandement de l’amour fraternel. Les chants doivent mettre particulièrement en valeur le mystère eucharistique, le partage et le service.', omittedCategories: [], prefer: ['Eucharistie', 'Corps et Sang du Christ', 'amour fraternel', 'service', 'partage', 'adoration'] },
  'vendredi-saint': { title: 'Vendredi saint', description: 'Le Vendredi saint commémore la Passion et la mort du Christ sur la Croix. Il ne s’agit pas d’une messe, mais de la célébration de la Passion du Seigneur. Les chants doivent être sobres et méditatifs.', omittedCategories: ['gloria', 'alleluia'], prefer: ['Passion', 'Croix', 'souffrance du Christ', 'miséricorde', 'impropères'], avoid: ['chants festifs', 'chants célébrant déjà la Résurrection'] },
  'samedi-saint': { title: 'Vigile pascale', description: 'La Vigile pascale marque le passage des ténèbres à la lumière et célèbre la victoire du Christ sur la mort. Les chants accompagnent la lumière, la Résurrection, les rites baptismaux et l’Eucharistie.', omittedCategories: [], prefer: ['lumière', 'passage', 'Résurrection', 'victoire sur la mort', 'baptême', 'vie nouvelle'] },
  'paques': { title: 'Pâques', description: 'La fête de Pâques célèbre la Résurrection du Christ. Les chants doivent exprimer la victoire sur la mort et la joie pascale. La séquence Victimae paschali laudes est prévue avant l’Alléluia.', omittedCategories: [], prefer: ['Résurrection', 'victoire sur la mort', 'joie pascale'] },
  'ascension': { title: 'Ascension', description: 'L’Ascension célèbre la montée du Christ auprès du Père, sa glorification et la mission confiée aux disciples. Privilégier les chants sur l’élévation du Christ, sa gloire et l’envoi en mission.', omittedCategories: [], prefer: ['élévation du Christ', 'gloire', 'mission', 'envoi'] },
  'pentecote': { title: 'Pentecôte', description: 'La Pentecôte célèbre la venue de l’Esprit Saint et la naissance missionnaire de l’Église. Les chants doivent évoquer l’Esprit Saint, ses dons, sa puissance et son action dans l’Église.', omittedCategories: [], prefer: ['Esprit Saint', 'dons de l’Esprit', 'mission', 'Église'] },
  'assomption': { title: 'Assomption', description: 'L’Assomption invite à choisir des chants à Marie, à son élévation dans la gloire et à l’espérance de la résurrection.', omittedCategories: [], prefer: ['Marie', 'gloire', 'résurrection', 'espérance'] },
  'tous-les-saints': { title: 'Toussaint', description: 'La Toussaint invite à choisir des chants sur la sainteté, les saints, la communion des saints et la vie éternelle.', omittedCategories: [], prefer: ['sainteté', 'saints', 'communion des saints', 'vie éternelle'] },
  'sainte-famille': { title: 'Sainte Famille', description: 'La Sainte Famille invite à choisir des chants sur la famille, l’incarnation et la vie familiale.', omittedCategories: [], prefer: ['famille', 'incarnation', 'vie familiale'] },
  'epiphanie': { title: 'Épiphanie', description: 'L’Épiphanie célèbre la manifestation du Christ aux nations, symbolisée par les mages.', omittedCategories: [], prefer: ['manifestation du Christ', 'mages', 'nations', 'lumière'] },
  'bapteme-du-seigneur': { title: 'Baptême du Seigneur', description: 'Le Baptême du Seigneur célèbre le baptême de Jésus et la manifestation de la Trinité.', omittedCategories: [], prefer: ['baptême', 'Jésus', 'Trinité', 'Esprit Saint'] }
};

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
  const epiphany = franceEpiphany(year);
  return addDays(epiphany, epiphany.getUTCDate() >= 7 ? 1 : 7);
}

function dateRangeContains(date, start, end) {
  return date >= start && date <= end;
}

function celebration(title, key, rank, nature = 'official') {
  return { title, key, rank, nature, source: 'calendar' };
}

const OFFICIAL_SOURCES = {
  gloria: 'PGMR, n° 53 — https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20030317_ordinamento-messale_fr.html#53',
  alleluia: 'PGMR, n° 62 — https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20030317_ordinamento-messale_fr.html#62',
  triduum: 'Conférence des évêques de France, Le Triduum pascal selon les rubriques du Missel romain — https://liturgie.catholique.fr/celebrer-dans-le-temps/du-careme-au-temps-pascal/la-semaine-sainte/307220-le-triduum-pascal-selon-les-rubriques-de-la-nouvelle-traduction-du-missel-romain/'
};

export function getOfficialLiturgicalRules() {
  return [
    {
      id: 'built-in-gloria',
      title: 'Gloria aux dimanches hors Avent et Carême, solennités et fêtes',
      nature: 'official',
      rule_kind: 'liturgical',
      status: 'recommended',
      scope: 'Dimanches hors Avent et Carême, solennités et fêtes',
      reason: 'Le Gloria est chanté ou dit aux dimanches hors Avent et Carême, aux solennités et aux fêtes. Il est omis aux messes ordinaires de l’Avent et du Carême.',
      source_reference: OFFICIAL_SOURCES.gloria,
      published: 1,
      pastoral_validated: 1
    },
    {
      id: 'built-in-alleluia',
      title: 'Acclamation avant l’Évangile pendant le Carême',
      nature: 'official',
      rule_kind: 'liturgical',
      status: 'recommended',
      scope: 'Toute célébration du Carême',
      reason: 'Pendant le Carême, l’Alléluia est remplacé par le verset avant l’Évangile ou un autre chant autorisé. Cette règle concerne l’acclamation à l’Évangile, pas les mots présents dans tout chant.',
      source_reference: OFFICIAL_SOURCES.alleluia,
      published: 1,
      pastoral_validated: 1
    },
    {
      id: 'built-in-triduum',
      title: 'Célébrations propres du Triduum pascal',
      nature: 'official',
      rule_kind: 'liturgical',
      status: 'recommended',
      scope: 'Jeudi saint, Vendredi saint, Veillée pascale et Pâques',
      reason: 'Le Triduum comprend des célébrations distinctes. Le Vendredi saint est la Célébration de la Passion du Seigneur, et non une messe. La Veillée pascale comprend la liturgie de la lumière et l’Exsultet, la liturgie de la Parole, la liturgie baptismale et la liturgie eucharistique.',
      source_reference: OFFICIAL_SOURCES.triduum,
      published: 1,
      pastoral_validated: 1
    }
  ];
}

function builtInRulesForContext(context, categoryId) {
  const rules = [];
  const calendarCelebrationKey = context.calendarCelebrationKey || context.celebrationKey;
  const add = (title, status, reason, source_reference) => rules.push({
    id: `built-in-${categoryId}-${calendarCelebrationKey || context.season}`,
    title,
    nature: 'official',
    rule_kind: 'liturgical',
    status,
    reason,
    source_reference,
    scope: calendarCelebrationKey ? `celebration:${calendarCelebrationKey}` : `season:${context.season}`,
    category_id: categoryId,
    published: 1,
    pastoral_validated: 1,
    built_in: true
  });

  if (categoryId === 'gloria') {
    if (calendarCelebrationKey === 'rameaux') {
      add(
        'Gloria au Dimanche des Rameaux',
        'incompatible',
        'La célébration des Rameaux appartient au dimanche de Carême ; le Gloria n’est pas chanté.',
        OFFICIAL_SOURCES.gloria
      );
    } else if (['advent', 'lent'].includes(context.season) && !context.hasOwnCelebration) {
      if (context.boundaryUncertain) {
        add(
          'Gloria lors d’une transition liturgique',
          'discouraged',
          'La date comprend une transition de célébration au cours de la journée. Vérifiez le formulaire célébré : le moteur ne conclut pas à une incompatibilité à partir de la seule date.',
          OFFICIAL_SOURCES.gloria
        );
      } else {
        add(
          'Gloria pendant l’Avent ou le Carême',
          'incompatible',
          'Le Gloria est omis aux messes ordinaires de l’Avent et du Carême.',
          OFFICIAL_SOURCES.gloria
        );
      }
    }
  }

  if (categoryId === 'alleluia' && context.season === 'lent') {
    add(
      'Alléluia pendant le Carême',
      'incompatible',
      'L’Alléluia de l’acclamation à l’Évangile est omis pendant le Carême. Utilisez le verset avant l’Évangile ou un autre chant autorisé ; aucun verset liturgique n’est inventé par l’application.',
      OFFICIAL_SOURCES.alleluia
    );
  }

  return rules;
}

export function isRequiredCategory(context, category) {
  if (category.kind !== 'principal' || context.isMass === false) return false;
  if (category.id !== 'gloria') return true;
  const calendarCelebrationKey = context.calendarCelebrationKey || context.celebrationKey;
  if (calendarCelebrationKey === 'rameaux') return false;
  if (['jeudi-saint', 'samedi-saint', 'paques', 'epiphanie', 'nativite-du-seigneur'].includes(calendarCelebrationKey)) return true;
  if (['solemnity', 'feast'].includes(context.observance?.rank)) return true;
  return context.observance?.rank === 'sunday' && !['advent', 'lent'].includes(context.season);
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
    const firstOrdinarySunday = firstSundayOnOrAfter(addDays(baptism, 1));
    if (date < firstOrdinarySunday) return 'Dimanche du Baptême du Seigneur';
    const pentecost = addDays(easter, 49);
    if (date > pentecost) {
      const lastSundayBeforeAdvent = addDays(adventStart(year), -7);
      const number = 34 - Math.round((lastSundayBeforeAdvent - date) / (7 * DAY_MS));
      return `${number}e dimanche du temps ordinaire`;
    }
    const number = Math.floor((date - firstOrdinarySunday) / (7 * DAY_MS)) + 2;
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
  const calendarCelebrationKey = observance?.key || null;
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
  }
  if (isBoundaryUncertain) {
    reasons.push('Cette date comprend une transition liturgique au cours de la journée ; le contexte précis dépend de l’heure de la célébration.');
  }

  const completeForDate = Boolean(selectedCelebration || (
    observance && ['solemnity', 'feast', 'triduum', 'sunday'].includes(observance.rank) && !isBoundaryUncertain
  ));
  const celebrationKey = observance?.key || null;
  const guidanceKey = calendarCelebrationKey || celebrationKey;
  const celebrationGuidance = guidanceKey === 'rameaux'
    ? 'Dimanche des Rameaux et de la Passion : les rubriques propres à la procession et à la Passion s’appliquent ; le Gloria est omis.'
    : guidanceKey === 'jeudi-saint'
      ? 'Jeudi saint : la Messe de la Cène du Seigneur ouvre le Triduum ; les rubriques de cette célébration sont propres à ce jour.'
      : guidanceKey === 'vendredi-saint'
        ? 'Vendredi saint : Célébration de la Passion du Seigneur, et non une messe. La liturgie comprend la Parole, l’adoration de la Croix et la communion.'
        : guidanceKey === 'samedi-saint'
          ? 'Veillée pascale : célébration nocturne comprenant la liturgie de la lumière et l’Exsultet, la liturgie de la Parole, les rites baptismaux et la liturgie eucharistique.'
          : ['paques', 'ascension', 'pentecote'].includes(guidanceKey)
            ? 'Solennité du temps pascal : les règles propres à cette célébration prévalent sur les règles saisonnières générales.'
            : ['nativite-du-seigneur', 'epiphanie'].includes(guidanceKey)
              ? 'Solennité du Seigneur : le Gloria est prévu ; les chants restent à choisir dans le répertoire disponible.'
              : '';
  let centralContent = LITURGICAL_CONTENT[season.key] ? { ...LITURGICAL_CONTENT[season.key] } : null;
  let contentKey = season.key;
  if (season.key === 'lent' && sunday?.startsWith('4')) {
    centralContent = CELEBRATION_CONTENT['sunday-lent-4'];
    contentKey = 'sunday-lent-4';
  }
  if (guidanceKey && CELEBRATION_CONTENT[guidanceKey]) {
    centralContent = CELEBRATION_CONTENT[guidanceKey];
    contentKey = guidanceKey;
  }
  if (guidanceKey === 'nativite-du-seigneur') centralContent = LITURGICAL_CONTENT.christmas;
  if (guidanceKey === 'assomption') centralContent = CELEBRATION_CONTENT.assomption;
  if (guidanceKey === 'tous-les-saints') centralContent = CELEBRATION_CONTENT['tous-les-saints'];
  if (['solemnity', 'feast'].includes(observance?.rank) &&
      !['rameaux', 'vendredi-saint', 'mercredi-des-cendres'].includes(guidanceKey)) {
    centralContent = centralContent ? { ...centralContent, omittedCategories: [] } : centralContent;
  }
  return {
    date: dateKey(date),
    uncertain: !completeForDate || isBoundaryUncertain,
    uncertaintyReasons: reasons,
    time: season.name,
    season: season.key,
    dateType: observance?.rank === 'solemnity' ? 'Solennité'
      : observance?.rank === 'feast' ? 'Fête'
        : observance?.rank === 'memorial' ? 'Mémoire'
        : observance?.rank === 'triduum' && calendarCelebrationKey === 'vendredi-saint' ? 'Célébration de la Passion du Seigneur (pas une messe)'
          : observance?.rank === 'triduum' ? 'Triduum pascal'
          : observance?.rank === 'commemoration' ? 'Commémoration'
            : observance?.source === 'admin' && observance.rank === 'exception' ? 'Célébration exceptionnelle'
            : sunday || 'Jour de semaine',
    liturgicalYear: liturgicalYear.cycle,
    liturgicalYearStart: liturgicalYear.startYear,
    summary: observance?.title || sunday || season.name,
    observance,
    celebration: observance?.source === 'admin' ? observance : null,
    celebrationKey,
    calendarCelebrationKey,
    hasOwnCelebration: Boolean(observance?.source === 'admin' || (observance && ['solemnity', 'feast', 'triduum'].includes(observance.rank))),
    isMass: calendarCelebrationKey !== 'vendredi-saint',
    boundaryUncertain: isBoundaryUncertain,
    celebrationGuidance,
    calendarScope: '',
    contentKey,
    description: centralContent?.description || '',
    preferredOrientations: centralContent?.prefer || [],
    avoidedOrientations: centralContent?.avoid || [],
    omittedCategories: centralContent?.omittedCategories || []
  };
}

function ruleAppliesToDate(rule, context) {
  if (rule.applies_from && context.date < rule.applies_from) return false;
  if (rule.applies_to && context.date > rule.applies_to) return false;
  return true;
}

function ruleAppliesToContext(rule, context) {
  if (!rule.published || !ruleAppliesToDate(rule, context)) return false;

  if (rule.celebration_id) return rule.celebration_id === context.celebration?.id;

  if (context.celebration?.source === 'admin') {
    return rule.scope === 'all';
  }

  if (context.hasOwnCelebration) {
    return rule.scope === 'all' ||
      rule.scope === `celebration:${context.celebrationKey}`;
  }

  return rule.scope === 'all' || rule.scope === `season:${context.season}`;
}

const STATUS_PRIORITY = { recommended: 1, discouraged: 2, incompatible: 3 };

const MARIAN_CELEBRATIONS = new Set([
  'sainte-marie-mere-de-dieu',
  'presentation-du-seigneur',
  'visitation',
  'assomption',
  'nativite-vierge-marie',
  'immaculee-conception'
]);

export function contextLiturgicalTags(context) {
  if (!context) return [];
  const tags = new Set();
  if (context.season === 'advent') tags.add('advent');
  if (context.season === 'christmas') tags.add('christmas');
  if (context.season === 'lent') tags.add('lent');
  if (context.season === 'easter') tags.add('easter');
  if (context.season === 'ordinary') tags.add('ordinary');
  if (context.season === 'triduum') tags.add('passion-pentecost');
  const celebrationKey = context.calendarCelebrationKey || context.celebrationKey;
  if (['rameaux', 'jeudi-saint', 'vendredi-saint', 'samedi-saint', 'pentecote'].includes(celebrationKey)) {
    tags.add('passion-pentecost');
  }
  if (MARIAN_CELEBRATIONS.has(celebrationKey)) {
    tags.add('marian');
  }
  return [...tags];
}

function normalizeLyricsForScan(value) {
  return String(value || '')
    .replace(/œ/gi, 'oe')
    .replace(/æ/gi, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function analyzeLyricsForContext(context, lyrics) {
  if (!context || !lyrics || !String(lyrics).trim()) return [];
  const normalized = normalizeLyricsForScan(lyrics);
  const calendarCelebrationKey = context.calendarCelebrationKey || context.celebrationKey;
  const gloriaOmitted = Boolean(
    context.omittedCategories?.includes('gloria') ||
    calendarCelebrationKey === 'rameaux' ||
    calendarCelebrationKey === 'vendredi-saint' ||
    (['advent', 'lent'].includes(context.season) && !context.hasOwnCelebration && !context.boundaryUncertain)
  );
  const alleluiaOmitted = Boolean(
    context.omittedCategories?.includes('alleluia') ||
    context.season === 'lent' ||
    ['mercredi-des-cendres', 'rameaux', 'vendredi-saint'].includes(calendarCelebrationKey)
  );

  const matched = [];
  if (gloriaOmitted) {
    if (/(^|[^a-z0-9])gloire[\s\p{P}]+a[\s\p{P}]+dieu([^a-z0-9]|$)/u.test(normalized)) {
      matched.push('Gloire à Dieu');
    }
    if (/\bgloria[\s\p{P}]+in[\s\p{P}]+excelsis[\s\p{P}]+deo\b/u.test(normalized)) matched.push('Gloria in excelsis Deo');
    else if (/\bgloria\b/.test(normalized)) matched.push('Gloria');
    if (/\bpaix[\s\p{P}]+sur[\s\p{P}]+la[\s\p{P}]+terre[\s\p{P}]+aux[\s\p{P}]+hommes\b/u.test(normalized)) matched.push('Paix sur la terre aux hommes');
    if (/\bet[\s\p{P}]+in[\s\p{P}]+terra[\s\p{P}]+pax\b/u.test(normalized)) matched.push('Et in terra pax');
  }
  if (alleluiaOmitted) {
    if (/\b(?:alleluia|alleluya|halleluja|hallelujah)\b/.test(normalized)) {
      matched.push(/\b(?:halleluja|hallelujah)\b/.test(normalized) && !/\ballelu[yi]a\b/.test(normalized) ? 'Hallelujah' : 'Alléluia');
    }
  }
  if (context.season === 'advent' && !context.hasOwnCelebration && !context.boundaryUncertain) {
    if (/\bil[\s\p{P}]+est[\s\p{P}]+ne[\s\p{P}]+le[\s\p{P}]+divin[\s\p{P}]+enfant\b/u.test(normalized)) matched.push('Il est né le divin enfant');
    if (/\baujourd[\s\p{P}]+hui[\s\p{P}]+un[\s\p{P}]+sauveur[\s\p{P}]+nous[\s\p{P}]+est[\s\p{P}]+ne\b/u.test(normalized)) matched.push('Aujourd’hui, un Sauveur nous est né');
  }
  return matched;
}

export function evaluateSelection(context, rules, { categoryId, songId = null, songLyrics = null } = {}) {
  const builtInRules = builtInRulesForContext(context, categoryId);
  const matchedExpressions = songId && songLyrics ? analyzeLyricsForContext(context, songLyrics) : [];
  const lyricsWarning = matchedExpressions.length
    ? `Déconseillé car contient « ${matchedExpressions.join(' », « ')} »`
    : '';
  const lyricsRules = lyricsWarning ? [{
    id: `lyrics-expression-${songId}`,
    title: 'Expression inadaptée au temps liturgique',
    nature: 'local',
    rule_kind: 'recommendation',
    status: 'discouraged',
    reason: lyricsWarning,
    matchedExpressions,
    scope: `season:${context.season}`,
    category_id: categoryId,
    song_id: songId,
    published: 1,
    pastoral_validated: 1,
    built_in: true
  }] : [];
  const applicableRules = [...builtInRules, ...lyricsRules, ...rules.filter(rule => {
    if (!ruleAppliesToContext(rule, context)) return false;
    if ((rule.nature === 'local' || rule.rule_kind === 'recommendation') && !rule.pastoral_validated) return false;
    return (!rule.category_id || rule.category_id === categoryId) &&
      (!rule.song_id || rule.song_id === songId);
  })];
  applicableRules.sort((a, b) => (STATUS_PRIORITY[b.status] || 0) - (STATUS_PRIORITY[a.status] || 0));
  const decision = applicableRules[0] || null;
  return {
    status: decision?.status || 'recommended',
    rules: applicableRules,
    reason: decision?.reason || '',
    lyricsWarning,
    matchedExpressions,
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
