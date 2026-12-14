const SEASON_PHRASES = {
  advent: 'pendant l’Avent',
  christmas: 'pendant le temps de Noël',
  lent: 'pendant le Carême',
  easter: 'pendant le temps pascal',
  ordinary: 'pendant le temps ordinaire',
  triduum: 'pendant le Triduum pascal'
};

function ruleForStatus(decision, status) {
  return decision?.rules?.find(rule => rule.status === status);
}

export function liturgicalContextPhrase(context, decision) {
  const rule = ruleForStatus(decision, decision?.status);
  const scope = rule?.scope || '';

  if (scope.startsWith('season:')) {
    return SEASON_PHRASES[scope.slice('season:'.length)] || 'dans ce contexte';
  }

  if ((scope.startsWith('celebration:') && context?.hasOwnCelebration) || rule?.celebration_id) {
    return context?.summary
      ? `pour la célébration « ${context.summary} »`
      : 'pour cette célébration';
  }

  if (scope.startsWith('celebration:') && SEASON_PHRASES[context?.season]) {
    return SEASON_PHRASES[context.season];
  }

  return 'dans ce contexte';
}

export function summarizeIncompatibilities(categories, context) {
  return categories.flatMap(category => {
    if (category.decision?.incompatible) {
      const phrase = liturgicalContextPhrase(context, category.decision);
      const message = category.id === 'gloria'
        ? `Gloria écarté ${phrase}.`
        : `La catégorie « ${category.name} » est écartée ${phrase}.`;
      return [{ categoryId: category.id, message }];
    }

    const songDecision = category.songs.find(song => song.decision?.incompatible)?.decision;
    if (!songDecision) return [];

    const phrase = liturgicalContextPhrase(context, songDecision);
    return [{
      categoryId: category.id,
      message: `${category.name} : certains chants écartés ${phrase}.`
    }];
  });
}

export function gloriaRuleNotice(category, context) {
  if (category.id !== 'gloria' || !category.decision?.rules?.length) return '';
  if (category.decision.status === 'incompatible') return '';
  if (category.decision.status !== 'discouraged') return '';

  return `Gloria déconseillé ${liturgicalContextPhrase(context, category.decision)}. Le choix reste possible.`;
}
