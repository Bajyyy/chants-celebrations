import { escapeHtml, icon, readPreference, writePreference } from './ui.js';

const completionKey = 'messe-builder-tour-completed';
const exampleDate = '2026-09-20';

const preparationSteps = [
  ['date', 'Sélectionner une date', 'Choisissez la date de la messe dans le calendrier ou saisissez-la au clavier. Pour cette visite, une date d’exemple est sélectionnée.'],
  ['title', 'Modifier le titre', 'Le titre se remplit automatiquement. Vous pouvez le modifier. Il servira aussi à nommer le fichier ZIP.'],
  ['context', 'Le temps liturgique', 'Retrouvez ici le temps liturgique du jour, les chants à privilégier ou à éviter et le lien vers les textes du jour.'],
  ['songs', 'Choisir les chants', 'Ouvrez une catégorie pour choisir un chant. Les icônes donnent accès à la vidéo, à la partition et aux paroles quand elles sont disponibles.'],
  ['summary', 'Un dernier coup d’œil', 'Changez l’ordre des chants dans le récapitulatif et voyez quels chants requis restent à choisir.'],
  ['actions', 'Enregistrer ou exporter', 'Enregistrez pour reprendre plus tard, ou téléchargez le ZIP avec les partitions et les paroles disponibles.']
];

const menuSteps = [
  ['#library', 'Catalogue de chants', 'Retrouvez tous les chants. La recherche se fait par titre ou par auteur et peut aussi inclure les paroles.'],
  ['#saved', 'Préparations enregistrées', 'Retrouvez les préparations déjà enregistrées pour les consulter ou reprendre votre travail.'],
  ['#pedagogy', 'Comment préparer une messe', 'Consultez les repères sur les temps liturgiques et le déroulé de la messe.'],
  ['#geste', 'Geste et Prière Universelle', 'Retrouvez des repères pour préparer un geste ou une prière universelle.'],
  ['#churches', 'Églises de Noisy et Gournay', 'Retrouvez les horaires des messes du dimanche, les adresses et les contacts des églises du secteur.']
];

function demoMarkup(evaluation) {
  const { context = {}, categories = [] } = evaluation || {};
  const examples = [
    ['chant-entree', 'Chant d’entrée'],
    ['kyrie', 'Kyrie'],
    ['psaume', 'Psaume'],
    ['alleluia', 'Alléluia']
  ].map(([id, label]) => {
    const category = categories.find(item => item.id === id);
    const song = category?.songs.find(item => item.psalm_for_day && !item.decision.incompatible) ||
      category?.songs.find(item => !item.decision.incompatible);
    return { label, song };
  });
  const entrance = examples[0].song;
  const icons = [['audio', 'Audio'], ['pdf', 'Partition'], ['lyrics', 'Paroles']];
  const orientations = (key, label) => context[key]?.length ?
    `<p><strong>${label}</strong> ${context[key].map(escapeHtml).join(', ')}.</p>` : '';
  return `
    <div class="page-heading"><h1>Accueil</h1><p class="page-intro">Préparation d’exemple</p></div>
    <div class="form-row prep-fields">
      <label data-tour-demo="date">Date de messe<span class="mass-date-field"><input readonly type="text">
        <span class="icon-button tour-calendar-icon">${icon('calendar')}</span></span></label>
      <label data-tour-demo="title">Titre de la préparation<input readonly type="text"></label>
    </div>
    <section class="card time-context" data-tour-demo="context">
      <div class="section-heading">
        <h2>${escapeHtml(context.time || 'Temps ordinaire')}</h2>
        <span class="aelf-link">Textes du jour sur l’AELF ${icon('pedagogy')}</span>
      </div>
      <p><strong>${escapeHtml(context.summary || 'Temps liturgique de la date choisie')}</strong></p>
      ${orientations('preferredOrientations', 'Privilégier :')}
      ${orientations('avoidedOrientations', 'Éviter :')}
    </section>
    <section>
      <div class="section-heading"><h2>Chants requis</h2></div>
      <section class="card category-card" data-tour-demo="songs">
        <div class="category-header"><span class="category-name">Chant d’entrée</span><span class="category-status">Requis</span></div>
        <div class="category-content" data-tour-song-list>
          <article class="song-card preparation-song">
            <div class="song-main"><span class="song-title">${escapeHtml(entrance?.title || 'Exemple de chant d’entrée')}</span>
              ${entrance?.author ? `<div class="song-byline">${escapeHtml(entrance.author)}</div>` : ''}</div>
            <div class="toolbar"><div class="resource-links compact">${icons.map(([name, label]) =>
              `<span class="resource-link">${icon(name)}<span>${label}</span></span>`).join('')}</div>
              <button type="button" class="tour-demo-choice">Choisir</button>
            </div>
          </article>
        </div>
      </section>
    </section>
    <section class="tour-demo-summary" data-tour-demo="summary">
      <div class="section-heading"><h2>Récapitulatif</h2></div>
      <div class="warning"><strong>À choisir :</strong> Chant de communion</div>
      <ul class="summary-list">${examples.map(({ label, song }) => `<li class="summary-item">
        <span class="drag-handle">⠿</span><div><strong>${label}</strong><br>
        <span class="song-title">${escapeHtml(song?.title || 'Chant d’exemple')}</span></div>
        <div class="summary-actions"><span class="icon-button">↑</span><span class="icon-button">↓</span></div>
      </li>`).join('')}</ul>
    </section>
    <div class="toolbar prepare-actions" data-tour-demo="actions">
      <button type="button">${icon('save')} Enregistrer</button>
      <button type="button" class="secondary">${icon('download')} Exporter en ZIP</button>
    </div>`;
}

export function createSiteTour({ app, nav, api }) {
  const dialog = document.querySelector('#site-tour');
  const panel = dialog.querySelector('.tour-panel');
  const spotlight = dialog.querySelector('.tour-spotlight');
  const title = dialog.querySelector('#tour-title');
  const description = dialog.querySelector('#tour-description');
  const progress = dialog.querySelector('.tour-progress');
  const actions = dialog.querySelector('.tour-actions');
  const replay = document.querySelector('#replay-tour');
  let dismissed = false;
  let phase = 'welcome';
  let index = 0;
  let demo;
  let anchor;
  let originalScroll;
  let previousFocus;
  let navWasOpen;
  let layoutFrame;
  let opening = 0;

  function positionPanel() {
    if (!dialog.open) return;
    const width = dialog.clientWidth;
    const height = dialog.clientHeight;
    const margin = 12;
    const gap = 16;
    const box = panel.getBoundingClientRect();
    const clamp = (value, limit) => Math.max(margin, Math.min(value, limit - margin));
    const rect = anchor?.getBoundingClientRect();
    if (!rect || rect.bottom < 0 || rect.top >= height) {
      spotlight.hidden = true;
      dialog.classList.remove('has-spotlight');
      panel.style.left = `${clamp((width - box.width) / 2, width - box.width)}px`;
      panel.style.top = `${clamp((height - box.height) / 2, height - box.height)}px`;
      panel.removeAttribute('data-arrow');
      return;
    }

    const left = Math.max(4, rect.left - 4);
    const top = Math.max(4, rect.top - 4);
    const right = Math.min(width - 4, rect.right + 4);
    const bottom = Math.min(height - 4, rect.bottom + 4);
    Object.assign(spotlight.style, {
      left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px`
    });
    spotlight.hidden = false;
    dialog.classList.add('has-spotlight');
    let panelLeft = clamp((left + right - box.width) / 2, width - box.width);
    let panelTop = clamp(bottom + gap, height - box.height);
    let arrow = 'up';
    if (right + gap + box.width + margin <= width) {
      panelLeft = right + gap;
      panelTop = clamp((top + bottom - box.height) / 2, height - box.height);
      arrow = 'left';
    } else if (bottom + gap + box.height + margin > height) {
      panelTop = clamp(top - gap - box.height, height - box.height);
      arrow = 'down';
    }
    panel.style.left = `${panelLeft}px`;
    panel.style.top = `${panelTop}px`;
    panel.dataset.arrow = arrow;
    const center = arrow === 'left' ? (top + bottom) / 2 - panelTop : (left + right) / 2 - panelLeft;
    const extent = arrow === 'left' ? box.height : box.width;
    panel.style.setProperty('--tour-arrow-offset', `${Math.max(18, Math.min(center, extent - 18))}px`);
  }

  function scheduleLayout() {
    cancelAnimationFrame(layoutFrame);
    layoutFrame = requestAnimationFrame(positionPanel);
  }

  function action(label, callback, secondary = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    if (secondary) button.className = 'secondary';
    button.addEventListener('click', callback);
    actions.append(button);
  }

  function close() {
    if (!dialog.open) return;
    opening++;
    dialog.close();
    cancelAnimationFrame(layoutFrame);
    window.removeEventListener('resize', scheduleLayout);
    window.removeEventListener('scroll', scheduleLayout, true);
    demo?.remove();
    demo = undefined;
    anchor = undefined;
    app.classList.remove('tour-covered');
    document.body.classList.remove('tour-active');
    nav.classList.toggle('open', navWasOpen);
    window.scrollTo({ top: originalScroll, behavior: 'instant' });
    if (previousFocus?.isConnected && previousFocus !== document.body) previousFocus.focus({ preventScroll: true });
    else app.focus({ preventScroll: true });
  }

  function finish() {
    writePreference(completionKey, 'true');
    close();
  }

  function renderStep() {
    const steps = phase === 'menu' ? menuSteps : preparationSteps;
    const [target, heading, text] = steps[index];
    title.textContent = heading;
    description.textContent = text;
    progress.hidden = false;
    progress.textContent = phase === 'menu' ? `Menu · ${index + 1} sur ${steps.length}` : `Étape ${index + 1} sur ${steps.length}`;
    nav.classList.toggle('open', phase === 'menu');
    if (phase === 'menu') {
      anchor = nav.querySelector(`a[href="${target}"]`);
    } else {
      demo.querySelector('[data-tour-demo="date"] input').value = index ? '20/09/2026' : '';
      demo.querySelector('[data-tour-demo="date"] input').placeholder = 'JJ/MM/AAAA';
      demo.querySelector('[data-tour-demo="title"] input').value = index ? 'Messe du 20 septembre 2026' : '';
      demo.querySelector('[data-tour-demo="context"]').hidden = index < 2;
      demo.querySelector('[data-tour-song-list]').hidden = index < 3;
      demo.querySelector('.tour-demo-choice').textContent = index < 4 ? 'Choisir' : 'Sélectionné';
      demo.querySelector('[data-tour-demo="summary"]').hidden = index < 4;
      anchor = demo.querySelector(`[data-tour-demo="${target}"]`);
    }

    actions.replaceChildren();
    if (index > 0 || phase === 'menu') action('Précédent', () => {
      if (index > 0) index--;
      else {
        phase = 'preparation';
        index = preparationSteps.length - 1;
      }
      renderStep();
    }, true);
    if (index < steps.length - 1) action('Suivant', () => { index++; renderStep(); });
    else {
      if (phase === 'preparation') action('Voir le menu', () => {
        phase = 'menu';
        index = 0;
        renderStep();
      }, true);
      action('Terminer le tuto', finish);
    }
    anchor.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    title.focus({ preventScroll: true });
    if (phase === 'preparation') {
      const rect = anchor.getBoundingClientRect();
      const { width, height } = panel.getBoundingClientRect();
      const needed = height + 32;
      if (rect.right + width + 32 > dialog.clientWidth &&
          rect.top < needed && dialog.clientHeight - rect.bottom < needed) {
        window.scrollBy({ top: rect.top - needed, behavior: 'instant' });
      }
    }
    positionPanel();
  }

  async function start() {
    const request = ++opening;
    actions.replaceChildren();
    description.textContent = 'Chargement de la préparation d’exemple…';
    title.focus({ preventScroll: true });
    positionPanel();
    const evaluation = await api(`/api/liturgy/selection?date=${exampleDate}`).catch(() => null);
    if (!dialog.open || request !== opening) return;
    demo = document.createElement('main');
    demo.className = 'tour-demo';
    demo.setAttribute('aria-hidden', 'true');
    demo.inert = true;
    demo.innerHTML = demoMarkup(evaluation);
    app.after(demo);
    app.classList.add('tour-covered');
    phase = 'preparation';
    index = 0;
    renderStep();
  }

  function open() {
    if (dialog.open) return;
    dismissed = true;
    originalScroll = window.scrollY;
    previousFocus = document.activeElement;
    navWasOpen = nav.classList.contains('open');
    title.textContent = 'Découvrir le site';
    description.textContent = 'Une courte visite pour voir comment préparer une messe, choisir les chants et les exporter.';
    progress.hidden = true;
    actions.replaceChildren();
    action('Passer', close, true);
    action('Suivre la visite', start);
    document.body.classList.add('tour-active');
    dialog.showModal();
    title.focus({ preventScroll: true });
    positionPanel();
    window.addEventListener('resize', scheduleLayout);
    window.addEventListener('scroll', scheduleLayout, true);
  }

  dialog.querySelector('.tour-close').addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  replay.addEventListener('click', open);
  return {
    offer() {
      const completion = readPreference(completionKey);
      if (dismissed || completion === undefined || completion === 'true') return;
      // If the browser blocks storage, leave the tour available from the menu.
      if (!writePreference(completionKey, 'pending')) return;
      open();
    },
    close
  };
}
