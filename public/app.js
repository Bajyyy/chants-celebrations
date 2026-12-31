import { aelfReadingsUrl } from './aelf.js';
import { gloriaRuleNotice, summarizeIncompatibilities } from './liturgical-notices.js';
import { createAdminPage } from './admin.js';
import { resourceActionMarkup, resourceLinksMarkup, safeHttpUrl, songLyricsMarkup, youtubeEmbed } from './song-resources.js';
import { liturgicalTagsMarkup } from './song-tags.js';
import { confirmAction, escapeHtml, formatFrenchDate, icon, readPreference, toast, writePreference } from './ui.js';
import { showChurches, showPreparationGuide } from './info-pages.js';
import { bindMassDate, massDateMarkup } from './mass-date.js';
import { createSiteTour } from './site-tour.js';

const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
const navScrim = document.querySelector('#nav-scrim');
const publicPages = {
  library: libraryPage,
  saved: savedPage,
  pedagogy: container => showPreparationGuide(container, api),
  geste: gestePage,
  churches: container => showChurches(container, api)
};
const tour = createSiteTour({ app, nav, api, renderPage: (name, container) => publicPages[name](container) });
let timezone = 'Europe/Paris';
let libraryFilters = { q: '', category: '', includeLyrics: false };
let sessionRequests = new AbortController();

const state = {
  date: '',
  context: null,
  categories: [],
  celebrations: [],
  celebrationId: null,
  songsById: new Map(),
  selection: [],
  preparationId: null,
  revision: 1,
  selectionTitle: '',
  titleIsCustom: false
};
let savedPreparationSnapshot = preparationSnapshot();

function preparationDraft() {
  return {
    title: state.selectionTitle.trim() || preparationTitle(state.date),
    mass_date: state.date,
    selection: state.selection
  };
}

function preparationSnapshot(draft = preparationDraft()) {
  return JSON.stringify(draft);
}

function confirmUnsavedPreparation(event) {
  event.preventDefault();
  event.returnValue = true;
}

function updatePreparationWarning() {
  if (preparationSnapshot() === savedPreparationSnapshot) {
    window.removeEventListener('beforeunload', confirmUnsavedPreparation);
  } else {
    window.addEventListener('beforeunload', confirmUnsavedPreparation);
  }
}

function markPreparationSaved(snapshot = preparationSnapshot()) {
  savedPreparationSnapshot = snapshot;
  updatePreparationWarning();
}

async function api(url, options = {}) {
  const signal = sessionRequests.signal;
  const response = await fetch(url, { signal, ...options });
  const data = await response.json().catch(() => ({ error: 'Réponse invalide du serveur.' }));
  signal.throwIfAborted();
  if (data.code === 'SITE_AUTH_REQUIRED' && siteAuthenticated) showSiteLogin();
  if (!response.ok) throw { status: response.status, data };
  return data;
}

function preparationTitle(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return 'Messe sans date';
  const formatted = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  }).format(new Date(`${date}T12:00:00.000Z`));
  return `Messe du ${formatted}`;
}

function formatFrenchDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date de modification inconnue';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: timezone
  }).format(date);
}

let siteAuthenticated = false;

function showSiteLogin() {
  tour.close();
  siteAuthenticated = false;
  sessionRequests.abort();
  sessionRequests = new AbortController();
  state.date = '';
  state.selection = [];
  state.categories = [];
  state.songsById = new Map();
  state.preparationId = null;
  state.celebrationId = null;
  state.selectionTitle = '';
  state.titleIsCustom = false;
  markPreparationSaved();
  libraryFilters = { q: '', category: '', includeLyrics: false };
  document.body.classList.add('site-locked');
  nav.classList.remove('open');
  navScrim.classList.remove('show');
  document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  app.innerHTML = `
    <section class="access-page" aria-labelledby="site-login-title">
      <header class="access-header">
        <div class="access-wordmark">Messe builder <img src="/assets/access/cle-plate.svg" alt=""></div>
        <img class="access-group" src="/assets/access/logo-groupe-blanc.svg" alt="Scouts et Guides de France – Mérovée et Carolus, Noisy-le-Grand">
      </header>
      <div class="access-stage">
        <img class="access-sheet" src="/assets/access/feuille-de-chant.webp" width="1000" height="1137" fetchpriority="high" alt="">
        <form id="site-login-form" class="access-panel">
          <h1 id="site-login-title">Connecte toi</h1>
          <label class="visually-hidden" for="site-password">Mot de passe du site</label>
          <div class="password-field">
            <img class="access-lock" src="/assets/access/cadenas.svg" alt="">
            <div class="access-password-entry">
              <input type="password" id="site-password" name="password" placeholder="Mot de passe" autocomplete="current-password" aria-describedby="site-login-error" required>
              <div class="templar-password" aria-hidden="true"><span></span></div>
            </div>
            <button type="button" class="icon-button" data-password-toggle="site-password" aria-label="Afficher le mot de passe" aria-pressed="false">${icon('eye')}</button>
            <button type="submit"><img src="/assets/access/cle.svg" alt=""> Se connecter</button>
          </div>
          <p id="site-login-error" role="alert"></p>
        </form>
      </div>
    </section>`;
  const form = document.querySelector('#site-login-form');
  const passwordInput = form.elements.password;
  const coded = form.querySelector('.templar-password');
  const codedText = coded.querySelector('span');
  const caret = document.createElement('span');
  caret.className = 'templar-caret';
  const templarText = value => Array.from(value, character => {
    const letter = character.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
    return /^[A-Z]$/.test(letter) ? letter : '•';
  }).join('');
  const syncCode = () => {
    const { type, value, selectionEnd } = passwordInput;
    if (type !== 'password' || !value) {
      codedText.replaceChildren();
      return;
    }
    codedText.replaceChildren(templarText(value.slice(0, selectionEnd)), caret, templarText(value.slice(selectionEnd)));
    const position = caret.getBoundingClientRect().left - coded.getBoundingClientRect().left;
    if (position < 0) coded.scrollLeft += position;
    else if (position >= coded.clientWidth - 1) coded.scrollLeft += position - coded.clientWidth + 2;
  };
  document.fonts.load('12px TemplierBastax', 'ABC').then(fonts => {
    if (!fonts.length) return;
    for (const event of ['input', 'change', 'focus', 'keyup', 'click', 'select']) passwordInput.addEventListener(event, syncCode);
    syncCode();
  }).catch(() => {});
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    try {
      await api('/api/site/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput.value })
      });
      await initWithLoginFallback();
    } catch (error) {
      form.querySelector('[role=alert]').textContent = error.data?.error || 'Connexion indisponible.';
    } finally {
      button.disabled = false;
    }
  });
}

document.querySelector('#site-logout').addEventListener('click', async () => {
  try {
    await api('/api/site/logout', { method: 'POST' });
    showSiteLogin();
  } catch (error) {
    toast(error.data?.error || 'Déconnexion impossible.');
  }
});

async function init() {
  const session = await api('/api/site/session');
  if (!session.authenticated) return showSiteLogin();
  const config = await api('/api/config');
  timezone = config.timezone || timezone;
  const savedSidebarState = readPreference('sidebar-collapsed');
  const collapseSidebarByDefault = window.matchMedia('(max-width: 1100px)').matches;
  setNavCollapsed(savedSidebarState == null ? collapseSidebarByDefault : savedSidebarState === 'true');
  siteAuthenticated = true;
  document.body.classList.remove('site-locked');
  await route(location.hash.slice(1) || 'prepare');
}

function setNavCollapsed(collapsed) {
  document.body.classList.toggle('sidebar-collapsed', collapsed);
  writePreference('sidebar-collapsed', String(collapsed));
  const button = document.querySelector('#sidebar-collapse');
  if (button) {
    const label = collapsed ? 'Déplier la navigation' : 'Rétracter la navigation';
    button.setAttribute('aria-label', label);
    button.title = label;
  }
}

function setActive(routeName) {
  const activeRoute = routeName === 'song' ? 'library' : routeName;
  document.querySelectorAll('.nav a').forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${activeRoute}`));
  document.querySelector('#menu-toggle').setAttribute('aria-expanded', nav.classList.contains('open'));
}

async function route(name) {
  if (!siteAuthenticated) return;
  nav.classList.remove('open');
  navScrim.classList.remove('show');
  const [routeName, resourceId, resourceSection] = (name === 'guide' ? 'pedagogy' : name).split('/');
  setActive(routeName);
  app.dataset.page = routeName;
  window.scrollTo(0, 0);
  try {
    if (routeName === 'prepare') {
      await preparePage(name);
      if (!resourceId && siteAuthenticated && app.dataset.page === 'prepare') tour.offer();
    }
    else if (Object.hasOwn(publicPages, routeName)) await publicPages[routeName](app);
    else if (routeName === 'song' && resourceId) await songDetail(resourceId, resourceSection);
    else if (routeName === 'admin') await adminPage();
    else await preparePage('prepare');
  } catch (error) {
    if (!siteAuthenticated) return;
    app.innerHTML = `<div class="warning">Une erreur est survenue : ${escapeHtml(error.data?.error || error.message || 'Erreur inconnue')}</div>`;
  }
}

window.addEventListener('hashchange', () => {
  tour.close();
  route(location.hash.slice(1) || 'prepare');
});
document.querySelector('#menu-toggle').addEventListener('click', () => {
  const open = !nav.classList.contains('open');
  nav.classList.toggle('open', open);
  navScrim.classList.toggle('show', open);
  document.querySelector('#menu-toggle').setAttribute('aria-expanded', String(open));
});
document.querySelector('#sidebar-collapse').addEventListener('click', () =>
  setNavCollapsed(!document.body.classList.contains('sidebar-collapsed')));
navScrim.addEventListener('click', () => {
  nav.classList.remove('open');
  navScrim.classList.remove('show');
  document.querySelector('#menu-toggle').setAttribute('aria-expanded', 'false');
});
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    nav.classList.remove('open');
    navScrim.classList.remove('show');
    document.querySelector('#menu-toggle').setAttribute('aria-expanded', 'false');
  }
});

document.addEventListener('click', event => {
  const resourceButton = event.target.closest('[data-open-resource]');
  if (resourceButton) openResourceModal(resourceButton.dataset.songId, resourceButton.dataset.openResource);
  const passwordButton = event.target.closest('[data-password-toggle]');
  if (passwordButton) {
    const input = document.getElementById(passwordButton.dataset.passwordToggle);
    if (!input) return;
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    if (input.id === 'site-password') input.dispatchEvent(new Event('input'));
    passwordButton.setAttribute('aria-pressed', String(visible));
    passwordButton.setAttribute('aria-label', visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
    passwordButton.title = visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe';
    passwordButton.innerHTML = icon(visible ? 'eye-off' : 'eye');
  }
});
document.querySelector('#resource-dialog-close').addEventListener('click', () =>
  document.querySelector('#resource-dialog').close());
document.querySelector('#resource-dialog').addEventListener('close', () => {
  document.querySelector('#resource-dialog-content').replaceChildren();
});

async function preparePage(name, preserveState = false) {
  const id = name.split('/')[1];
  if (id && id !== state.preparationId) {
    const row = await api(`/api/preparations/${id}`);
    state.preparationId = row.id;
    state.revision = row.revision;
    state.date = row.mass_date || '';
    state.selection = row.selection;
    state.selectionTitle = row.title || '';
    state.titleIsCustom = Boolean(row.title && row.title !== preparationTitle(row.mass_date));
    state.celebrationId = row.celebration_id || null;
    markPreparationSaved();
  } else if (!id && !preserveState) {
    state.date = '';
    state.preparationId = null;
    state.revision = 1;
    state.selection = [];
    state.selectionTitle = '';
    state.titleIsCustom = false;
    state.celebrationId = null;
    markPreparationSaved();
  }
  if (!state.date) {
    app.innerHTML = `${preparationFieldsMarkup()}
      <section class="card time-context"><p>Choisissez une date de messe</p></section>`;
    bindPreparationFields();
    return;
  }
  const query = new URLSearchParams({ date: state.date });
  if (state.celebrationId) query.set('celebration_id', state.celebrationId);
  const evaluation = await api(`/api/liturgy/selection?${query}`);
  state.context = evaluation.context;
  state.categories = evaluation.categories;
  state.songsById = new Map(state.categories.flatMap(category => category.songs.map(song => [song.id, song])));
  state.celebrations = await api(`/api/celebrations?date=${encodeURIComponent(state.date)}`);
  if (state.celebrationId && !state.celebrations.some(item => item.id === state.celebrationId)) {
    state.celebrationId = null;
    state.selectionTitle = state.selectionTitle || '';
    return preparePage(name, true);
  }
  const readingsUrl = aelfReadingsUrl(state.date);
  const incompatibilities = summarizeIncompatibilities(state.categories, state.context);
  app.innerHTML = `${preparationFieldsMarkup()}
    <section class="card time-context">
      <div class="section-heading"><h2>${escapeHtml(state.context.time || 'Contexte indéterminé')}</h2>
        ${readingsUrl ? `<a class="aelf-link" href="${escapeHtml(readingsUrl)}" target="_blank" rel="noopener noreferrer">Textes du jour sur l’AELF ${icon('pedagogy')}</a>` : ''}
      </div>
      <p><strong>${escapeHtml(state.context.summary)}</strong></p>
      ${state.context.description ? `<p>${escapeHtml(state.context.description)}</p>` : ''}
      ${state.context.preferredOrientations?.length ? `<p><strong>Privilégier :</strong> ${state.context.preferredOrientations.map(escapeHtml).join(', ')}.</p>` : ''}
      ${state.context.avoidedOrientations?.length ? `<p><strong>Éviter :</strong> ${state.context.avoidedOrientations.map(escapeHtml).join(', ')}.</p>` : ''}
      ${state.context.celebrationGuidance ? `<p class="${state.context.isMass === false ? 'warning' : 'notice'}">${escapeHtml(state.context.celebrationGuidance)}</p>` : ''}
      ${state.context.isMass === false ? '<p class="warning"><strong>Cette page prépare des messes.</strong> Le Vendredi saint suit un rite distinct ; vérifiez les chants selon le rituel de la Passion.</p>' : ''}
      ${state.context.uncertain && state.context.boundaryUncertain ? `<div class="warning"><strong>Contexte liturgique à confirmer.</strong>${state.context.uncertaintyReasons.map(reason => `<br>${escapeHtml(reason)}`).join('')}</div>` : ''}
      ${incompatibilities.length ? `<div class="warning"><strong>Spécificité du temps :</strong><ul>${incompatibilities.map(item => `<li>${escapeHtml(item.message)}</li>`).join('')}</ul></div>` : ''}
    </section>
    <div id="save-conflict"></div>
    <section aria-labelledby="principal-heading"><div class="section-heading"><h2 id="principal-heading">Chants requis</h2></div>
      <div id="principal-sections" class="category-stack"></div>
    </section>
    <section aria-labelledby="bonus-heading"><div class="section-heading"><h2 id="bonus-heading">Chants facultatifs</h2></div>
      <div id="bonus-sections" class="category-stack"></div>
    </section>
    <section aria-labelledby="summary-heading"><div class="section-heading"><h2 id="summary-heading">Récapitulatif</h2><span class="muted">Réorganisez les chants si nécessaire</span></div>
      <div id="summary"></div>
    </section>
    <div class="toolbar prepare-actions" aria-label="Actions de la préparation">
      <button id="save-preparation">${icon('save')} Enregistrer</button>
      <button id="export-preparation" class="secondary">${icon('download')} Exporter en ZIP</button>
    </div>
  `;
  bindPreparationFields();
  document.querySelector('#save-preparation').addEventListener('click', savePreparation);
  document.querySelector('#export-preparation').addEventListener('click', exportPreparation);
  renderCategorySections();
  renderSummary();
}

function preparationFieldsMarkup() {
  const title = state.selectionTitle || (state.date ? preparationTitle(state.date) : '');
  return `
    <div class="page-heading"><h1>Accueil</h1><p class="page-intro">Choisissez une date, puis composez la célébration avec les chants disponibles.</p></div>
    <div class="form-row prep-fields">
      ${massDateMarkup(state.date)}
      <label>Titre de la préparation<input id="mass-title" value="${escapeHtml(title)}" maxlength="200" placeholder="Titre automatique, modifiable ensuite"></label>
    </div>`;
}

function bindPreparationFields() {
  const titleInput = document.querySelector('#mass-title');
  bindMassDate(async date => {
    if (date === state.date) return;
    const currentTitle = titleInput.value.trim();
    state.titleIsCustom = Boolean(currentTitle && state.titleIsCustom);
    state.selectionTitle = state.titleIsCustom ? currentTitle : '';
    state.date = date;
    state.celebrationId = null;
    updatePreparationWarning();
    await preparePage(state.preparationId ? `prepare/${state.preparationId}` : 'prepare', true);
  });
  titleInput.addEventListener('input', () => {
    state.selectionTitle = titleInput.value;
    state.titleIsCustom = Boolean(titleInput.value.trim());
    updatePreparationWarning();
  });
}

function songUsageMarkup(song) {
  const count = Number(song.usage_count);
  return `<span class="song-usage" data-usage-song="${escapeHtml(song.id)}">${count > 0
    ? `${count} ${count === 1 ? 'utilisation' : 'utilisations'}` : ''}</span>`;
}

function songLabelsMarkup(song) {
  return `<div class="song-labels">${liturgicalTagsMarkup(song.liturgical_tags)}${songUsageMarkup(song)}</div>`;
}

function categoryCard(category) {
  const selected = state.selection.filter(item => item.category_id === category.id);
  const required = Boolean(category.required);
  const omitted = Boolean(category.decision?.incompatible);
  const categoryStatus = category.decision?.incompatible ? 'incompatible'
    : category.decision?.status === 'discouraged' ? 'discouraged' : '';
  const statusText = omitted ? 'Omis pendant cette période' : (required ? 'Requis' : 'Facultatif');
  const displayName = category.id === 'alleluia' && state.context.season === 'lent'
    ? 'Acclamation avant l’Évangile'
    : category.name;
  const ruleNoticeText = category.id === 'gloria'
    ? gloriaRuleNotice(category, state.context)
    : category.decision?.rules?.length
      ? `${category.decision.reason || (categoryStatus === 'discouraged' ? 'Déconseillé dans ce contexte.' : 'Règle liturgique appliquée.')}${categoryStatus === 'discouraged' ? ' Le choix reste possible.' : ''}`
      : '';
  const ruleNotice = ruleNoticeText
    ? `<p class="${categoryStatus === 'incompatible' || categoryStatus === 'discouraged' ? 'warning' : 'notice'} category-note">${escapeHtml(ruleNoticeText)}</p>`
    : '';
  const multiple = category.id === 'chants-scouts';
  if (omitted) {
    return `<section class="card category-card category-omitted" data-category="${escapeHtml(category.id)}" aria-disabled="true">
      <div class="category-header"><span class="category-name">${escapeHtml(displayName)}</span><span class="category-status incompatible">${statusText}</span></div>
    </section>`;
  }
  return `<section class="card category-card" data-category="${escapeHtml(category.id)}">
    <details>
      <summary><span class="category-name">${escapeHtml(displayName)}</span><span class="category-status ${categoryStatus}">${statusText}</span></summary>
      <div class="category-content"></div>
    </details>
    ${ruleNotice}
    ${selected.length ? `<div class="category-selected">
      <div>${selected.map(item => {
        const selectedSong = category.songs.find(song => song.id === item.song_id);
        return selectedSong
          ? `<div class="selected-song">
              <div class="selected-song-heading"><a class="song-title" href="#song/${encodeURIComponent(item.song_id)}">${escapeHtml(selectedSong.title)}</a>${songUsageMarkup(selectedSong)}</div>
              ${resourceLinksMarkup(selectedSong, true)}
            </div>`
          : '<span class="muted">Le chant choisi n’est plus disponible dans la bibliothèque.</span>';
      }).join('')}</div>
      <div class="toolbar">${multiple ? '' : `<button class="secondary" type="button" data-edit-selection="${escapeHtml(category.id)}">${icon('edit')} Modifier</button>`}<button class="danger" type="button" data-remove-category="${escapeHtml(category.id)}">${icon('trash')} Retirer</button></div>
    </div>` : ''}
  </section>`;
}

function renderCategorySongs(content, category) {
  const songs = category.songs.filter(song => !song.decision.incompatible);
  const selected = state.selection.filter(item => item.category_id === category.id);
  const multiple = category.id === 'chants-scouts';
  const hasPsalmForDay = category.id === 'psaume' && songs.some(song => song.psalm_for_day);
  const entryId = state.selection.find(item => item.category_id === 'chant-entree')?.song_id;
  const entrySong = state.songsById.get(entryId);
  content.classList.toggle('song-grid', songs.length > 0);
  content.innerHTML = songs.map(song => {
    const alreadyEntry = category.id === 'envoi' && entrySong &&
      (song.id === entrySong.id || (entrySong.source_identity && song.source_identity === entrySong.source_identity));
    const selectedHere = selected.some(item => item.song_id === song.id);
    const discouraged = song.decision.status === 'discouraged';
    const buttonText = alreadyEntry ? 'Déjà sélectionné' : selectedHere ? 'Sélectionné' : multiple ? 'Ajouter' : 'Choisir';
    return `<article class="song-card preparation-song ${alreadyEntry ? 'selected-entry' : ''} ${discouraged ? 'discouraged' : ''} ${song.psalm_for_day ? 'psalm-today' : hasPsalmForDay ? 'psalm-alternative' : ''}">
      <div class="song-main">
        <a class="song-title" href="#song/${encodeURIComponent(song.id)}">${escapeHtml(song.title)}</a>
        <div class="song-byline">${escapeHtml(song.author || 'Auteur non renseigné')}</div>
        ${song.psalm_occasion ? `<p class="song-byline">${escapeHtml(song.psalm_occasion)}</p>` : ''}
        ${song.psalm_for_day ? '<span class="song-badge">Psaume pour ce jour-là</span>' : ''}
        ${discouraged ? `<p class="song-advice"><span class="song-badge">Déconseillé</span> ${escapeHtml(song.decision.matchedExpressions?.length ? `Contient « ${song.decision.matchedExpressions.join(' », « ')} »` : song.decision.reason || 'Le choix reste possible.')}</p>` : ''}
        ${songLabelsMarkup(song)}
      </div>
      <div class="toolbar">
        ${resourceLinksMarkup(song, true)}
        <button type="button" class="${selectedHere ? 'secondary' : ''}" data-song="${escapeHtml(song.id)}" data-category="${escapeHtml(category.id)}" ${alreadyEntry || (selectedHere && !multiple) ? 'disabled' : ''}>${buttonText}</button>
      </div>
    </article>`;
  }).join('') || '<p class="empty">Pas de chants disponibles.</p>';
}

function renderCategorySections() {
  for (const kind of ['principal', 'bonus']) {
    const section = document.querySelector(kind === 'principal' ? '#principal-sections' : '#bonus-sections');
    const categories = state.categories.filter(category => category.kind === kind);
    section.innerHTML = categories.map(categoryCard).join('') || '<p class="empty">Aucune catégorie disponible.</p>';
    section.onclick = event => {
      const button = event.target.closest('[data-song][data-category]');
      if (button) selectCategorySong(button.dataset.song, button.dataset.category);
    };
    for (const details of section.querySelectorAll('details')) {
      details.addEventListener('toggle', () => {
        const content = details.querySelector('.category-content');
        if (!details.isConnected || !details.open || content.firstElementChild) return;
        const category = categories.find(item => item.id === details.parentElement.dataset.category);
        renderCategorySongs(content, category);
      });
    }
  }
  document.querySelectorAll('[data-edit-selection]').forEach(button => button.addEventListener('click', () => {
    const details = button.closest('.category-card').querySelector('details');
    const summary = details.querySelector('summary');
    summary.focus({ preventScroll: true });
    details.open = true;
    summary.scrollIntoView({ block: 'nearest' });
  }));
  document.querySelectorAll('[data-remove-category]').forEach(button => button.addEventListener('click', () => {
    state.selection = state.selection.filter(item => item.category_id !== button.dataset.removeCategory);
    renderCategorySections();
    renderSummary();
  }));
}

function selectCategorySong(songId, categoryId) {
  const selectedSong = state.songsById.get(songId);
  const entryId = state.selection.find(item => item.category_id === 'chant-entree')?.song_id;
  const entrySong = state.songsById.get(entryId);
  if (categoryId === 'envoi' && entrySong && selectedSong &&
      (entrySong.id === selectedSong.id ||
        (entrySong.source_identity && entrySong.source_identity === selectedSong.source_identity))) return;
  const multiple = categoryId === 'chants-scouts';
  const existing = state.selection.findIndex(item =>
    item.category_id === categoryId && (!multiple || item.song_id === songId));
  const item = { song_id: songId, category_id: categoryId };
  if (existing < 0) state.selection.push(item);
  else if (multiple) state.selection.splice(existing, 1);
  else state.selection[existing] = item;
  renderCategorySections();
  renderSummary();
}

function renderSummary() {
  updatePreparationWarning();
  const node = document.querySelector('#summary');
  if (!node) return;
  const missingRequired = state.categories
    .filter(category => category.required)
    .filter(category => !state.selection.some(item => item.category_id === category.id))
    .map(category => category.id === 'alleluia' && state.context.season === 'lent'
      ? 'Acclamation avant l’Évangile'
      : category.name);
  const warnings = missingRequired.length
    ? `<div class="warning"><strong>À choisir :</strong><ul>${missingRequired.map(name => `<li>Chant ${escapeHtml(name)}</li>`).join('')}</ul></div>`
    : '';
  if (!state.selection.length) {
    node.innerHTML = `${warnings}<p class="empty">Aucun chant sélectionné.</p>`;
    return;
  }
  node.innerHTML = `${warnings}<ul class="summary-list">${state.selection.map((item, index) => {
    const category = state.categories.find(c => c.id === item.category_id);
    const categoryName = category?.id === 'alleluia' && state.context.season === 'lent'
      ? 'Acclamation avant l’Évangile'
      : category?.name || item.category_id;
    return `<li class="summary-item" draggable="true" data-index="${index}">
      <span class="drag-handle" aria-hidden="true" title="Glisser pour réordonner">⠿</span>
      <div><strong>${escapeHtml(categoryName)}</strong><br><span class="muted" data-song-title="${escapeHtml(item.song_id)}">Chargement du chant…</span></div>
      <div class="summary-actions" data-summary-actions="${index}"></div>
    </li>`;
  }).join('')}</ul>`;
  node.onclick = event => {
    const removeButton = event.target.closest('[data-remove]');
    if (removeButton) {
      state.selection.splice(Number(removeButton.dataset.remove), 1);
      renderCategorySections();
      renderSummary();
      return;
    }
    const moveButton = event.target.closest('[data-move]');
    if (moveButton) {
      const index = Number(moveButton.dataset.move);
      const target = index + Number(moveButton.dataset.direction);
      if (target < 0 || target >= state.selection.length) return;
      [state.selection[index], state.selection[target]] = [state.selection[target], state.selection[index]];
      renderSummary();
    }
  };
  state.selection.forEach(async item => {
    const song = await api(`/api/songs/${item.song_id}`).catch(() => null);
    const title = [...node.querySelectorAll('[data-song-title]')].find(el => el.dataset.songTitle === item.song_id);
    const index = state.selection.findIndex(selection => selection.song_id === item.song_id && selection.category_id === item.category_id);
    const actions = node.querySelector(`[data-summary-actions="${index}"]`);
    if (!title || !actions) return;
    if (song) {
      title.outerHTML = `<a class="song-title" data-song-title="${escapeHtml(item.song_id)}" href="#song/${encodeURIComponent(song.id)}">${escapeHtml(song.title)}</a>${songUsageMarkup(song)}`;
      actions.innerHTML = `${resourceLinksMarkup(song, true)}
        <button class="icon-button order-button" type="button" data-move="${index}" data-direction="-1" aria-label="Déplacer vers le haut" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button class="icon-button order-button" type="button" data-move="${index}" data-direction="1" aria-label="Déplacer vers le bas" ${index === state.selection.length - 1 ? 'disabled' : ''}>↓</button>
        <button class="danger" type="button" data-remove="${index}">${icon('trash')} Retirer</button>`;
    } else {
      title.textContent = 'Chant indisponible dans la bibliothèque';
      title.classList.remove('muted');
      actions.innerHTML = `<span class="muted">Ressources indisponibles</span><button class="danger" type="button" data-remove="${index}">${icon('trash')} Retirer</button>`;
    }
  });
  const list = node.querySelector('.summary-list');
  const rows = [...list.children];
  let dragged;
  let marker;
  let target;
  const clearMarker = () => marker?.classList.remove('drop-before', 'drop-after');
  list.addEventListener('dragstart', event => {
    if (event.target.closest('a,button')) return;
    dragged = event.target.closest('.summary-item');
    if (!dragged) return;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', dragged.dataset.index);
    dragged.classList.add('dragging');
  });
  list.addEventListener('dragover', event => {
    if (!dragged) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    clearMarker();
    const next = rows.find(row => {
      const bounds = row.getBoundingClientRect();
      return event.clientY < bounds.top + bounds.height / 2;
    });
    const boundary = next ? Number(next.dataset.index) : rows.length;
    const from = Number(dragged.dataset.index);
    target = boundary - Number(boundary > from);
    marker = next || rows.at(-1);
    if (target !== from) marker.classList.add(next ? 'drop-before' : 'drop-after');
  });
  list.addEventListener('dragleave', event => {
    if (list.contains(event.relatedTarget)) return;
    clearMarker();
    target = undefined;
  });
  list.addEventListener('dragend', () => {
    clearMarker();
    dragged?.classList.remove('dragging');
    dragged = undefined;
    target = undefined;
  });
  list.addEventListener('drop', event => {
    if (!dragged || target === undefined) return;
    event.preventDefault();
    const from = Number(dragged.dataset.index);
    if (from === target) return;
    const [moved] = state.selection.splice(from, 1);
    state.selection.splice(target, 0, moved);
    renderSummary();
  });
}

async function savePreparation() {
  const draft = preparationDraft();
  const snapshot = preparationSnapshot(draft);
  const payload = {
    ...draft,
    celebration_id: state.celebrationId,
    revision: state.revision
  };
  try {
    const result = state.preparationId
      ? await api(`/api/preparations/${state.preparationId}`, { method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload) })
      : await api('/api/preparations', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload) });
    state.preparationId = result.id;
    state.revision = result.revision;
    markPreparationSaved(snapshot);
    history.replaceState(null, '', `#prepare/${result.id}`);
    toast('Préparation enregistrée.');
    return result;
  } catch (error) {
    if (error.status === 409) {
      const notice = document.querySelector('#save-conflict');
      if (notice) {
        notice.innerHTML = `<div class="warning">${escapeHtml(error.data.error)} Vos modifications locales n’ont pas été remplacées. <button id="reload-server-preparation" class="secondary">Recharger la version enregistrée</button></div>`;
        document.querySelector('#reload-server-preparation').addEventListener('click', async () => {
          if (!await confirmAction('Recharger la version du serveur et abandonner les modifications locales ?', { title: 'Recharger la préparation', destructive: true })) return;
          const current = error.data.server_preparation;
          state.preparationId = current.id;
          state.revision = current.revision;
          state.date = current.mass_date;
          state.selection = current.selection;
          state.selectionTitle = current.title;
          state.titleIsCustom = Boolean(current.title && current.title !== preparationTitle(current.mass_date));
          state.celebrationId = current.celebration_id;
          markPreparationSaved();
          await preparePage(`prepare/${current.id}`, true);
        });
      }
    } else toast(error.data?.error || 'Enregistrement impossible.');
    return false;
  }
}

async function exportPreparation() {
  const missingRequired = state.categories.filter(category =>
    category.required && !state.selection.some(item => item.category_id === category.id)
  );
  if (missingRequired.length) {
    const first = missingRequired[0];
    const name = first.id === 'alleluia' && state.context.season === 'lent'
      ? 'Acclamation avant l’Évangile'
      : first.name;
    const message = `${name} n’a pas de chant sélectionné. Exporter quand même ?`;
    if (!await confirmAction(message, {
      title: 'Confirmer l’export',
      confirmLabel: 'Exporter quand même'
    })) return;
  }
  const saved = await savePreparation();
  if (!saved) return;
  const exportButton = document.querySelector('#export-preparation');
  if (exportButton) exportButton.disabled = true;
  try {
    const response = await fetch(`/api/preparations/${saved.id}/export`, { method: 'POST' });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (data.code === 'SITE_AUTH_REQUIRED') showSiteLogin();
      toast([data.error || 'Export impossible.', ...(data.missing_files || [])].join('\n'));
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const disposition = response.headers.get('Content-Disposition') || '';
    const utf8Filename = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
    const filename = utf8Filename ? decodeURIComponent(utf8Filename) : disposition.match(/filename="([^"]+)"/)?.[1];
    link.download = filename || `messe-${state.date}.zip`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    await Promise.allSettled([...new Set(saved.selection.map(item => item.song_id))].map(async id => {
      const song = await api(`/api/songs/${encodeURIComponent(id)}`);
      const listed = state.songsById.get(id);
      if (listed) listed.usage_count = song.usage_count;
      document.querySelectorAll(`[data-usage-song="${CSS.escape(id)}"]`).forEach(badge => {
        badge.outerHTML = songUsageMarkup(song);
      });
    }));
  } catch {
    toast('Le téléchargement du ZIP a été interrompu. Relancez l’export.');
  } finally {
    if (exportButton) exportButton.disabled = false;
  }
}

async function libraryPage(container) {
  const categories = await api('/api/categories');
  let filters = container === app ? libraryFilters : { q: '', category: '', includeLyrics: false };
  container.innerHTML = `
    <div class="page-heading"><h1>Catalogue de chants</h1><p class="page-intro">Recherchez un chant par titre ou auteur.</p></div>
    <section class="card" aria-label="Recherche et filtres">
      <div class="form-row">
        <div class="catalog-search">
          <label>Recherche<input id="search" type="search" value="${escapeHtml(filters.q)}" placeholder="Titre ou auteur" maxlength="200"></label>
          <label class="catalog-lyrics-filter"><input id="include-lyrics" type="checkbox" ${filters.includeLyrics ? 'checked' : ''}> Rechercher aussi dans les paroles</label>
        </div>
        <label>Catégorie<select id="category-filter"><option value="">Toutes les catégories</option>
          <optgroup label="Requis">${categories.filter(c => c.kind === 'principal').map(c => `<option value="${escapeHtml(c.id)}" ${c.id === filters.category ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}</optgroup>
          <optgroup label="Facultatif">${categories.filter(c => c.kind === 'bonus').map(c => `<option value="${escapeHtml(c.id)}" ${c.id === filters.category ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}</optgroup>
        </select></label>
      </div>
    </section>
    <p id="library-count" class="result-count" aria-live="polite"></p>
    <div id="library-results" class="library-list"></div>
  `;
  const search = container.querySelector('#search');
  const categoryFilter = container.querySelector('#category-filter');
  const lyricsFilter = container.querySelector('#include-lyrics');
  const count = container.querySelector('#library-count');
  const node = container.querySelector('#library-results');
  let requestNumber = 0;
  const refresh = async () => {
    filters = {
      q: search.value,
      category: categoryFilter.value,
      includeLyrics: lyricsFilter.checked
    };
    if (container === app) libraryFilters = filters;
    const requestId = ++requestNumber;
    count.textContent = 'Recherche…';
    try {
      const { q, category, includeLyrics } = filters;
      const params = new URLSearchParams({ q, category, include_lyrics: String(includeLyrics) });
      const songs = await api(`/api/songs?${params}`);
      if (requestId !== requestNumber || !container.contains(node)) return;
      count.textContent = `${songs.length} ${songs.length === 1 ? 'chant trouvé' : 'chants trouvés'}`;
      if (!songs.length) {
        node.innerHTML = '<div class="empty">Aucun chant ne correspond à ces critères.</div>';
        return;
      }
      const requiredSongs = songs.filter(song => song.category_kind === 'principal')
        .sort((a, b) => a.category_order - b.category_order || a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' }));
      const optionalSongs = songs.filter(song => song.category_kind !== 'principal')
        .sort((a, b) => a.category_name.localeCompare(b.category_name, 'fr', { sensitivity: 'base' }) ||
          a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' }));
      const categoryName = categories.find(item => item.id === category)?.name;
      const renderGroup = (title, items) => items.length ? `<section class="library-group"><h2>${escapeHtml(categoryName ? `${title} - ${categoryName}` : title)}</h2><div class="song-grid">${items.map(song => `<article class="song-card">
        <div class="song-main">
          <a class="song-title" href="#song/${encodeURIComponent(song.id)}">${escapeHtml(song.title)}</a>
          <div class="song-byline">${escapeHtml(song.category_name)}${song.author ? ` · ${escapeHtml(song.author)}` : ''}${song.psalm_occasion ? ` · ${escapeHtml(song.psalm_occasion)}` : ''}</div>
          ${songLabelsMarkup(song)}
        </div>
        ${resourceLinksMarkup(song, true)}
      </article>`).join('')}</div></section>` : '';
      node.innerHTML = `${renderGroup('Requis', requiredSongs)}${renderGroup('Facultatif', optionalSongs)}`;
    } catch (error) {
      if (requestId !== requestNumber || !container.contains(node)) return;
      count.textContent = '';
      node.innerHTML = `<div class="warning">${escapeHtml(error.data?.error || 'La recherche est momentanément indisponible.')}</div>`;
    }
  };
  search.addEventListener('input', refresh);
  categoryFilter.addEventListener('change', refresh);
  lyricsFilter.addEventListener('change', refresh);
  await refresh();
}

async function songDetail(id, resourceSection = null) {
  const song = await api(`/api/songs/${encodeURIComponent(id)}`);
  app.innerHTML = `
    <a href="#library" class="button secondary">${icon('library')} Retour à la bibliothèque</a>
    <article class="card song-detail-card">
      <div class="song-detail-head">
        <div><h1>${escapeHtml(song.title)}</h1>
          <p class="song-detail-meta">${escapeHtml(song.category_name)} · ${escapeHtml(song.author || 'Auteur non renseigné')}${song.psalm_occasion ? ` · ${escapeHtml(song.psalm_occasion)}` : ''}</p>
          ${songLabelsMarkup(song)}
        </div>
        ${resourceLinksMarkup(song)}
      </div>
    </article>
    <section class="card resource-card" id="song-audio">
      <h2>Audio</h2>
      ${resourceActionMarkup(song, 'audio')}
      ${song.audio_url || song.youtube_url ? '<p class="muted">La lecture s’ouvre dans une fenêtre intégrée ; un lien externe est proposé si le lecteur ne fonctionne pas.</p>' : '<p class="muted">Aucun lien audio renseigné pour ce chant.</p>'}
    </section>
    <section class="card resource-card" id="song-lyrics">
      <h2>Paroles</h2>
      ${songLyricsMarkup(song)}
    </section>
    <section class="card resource-card" id="song-pdf">
      <h2>Partition PDF</h2>
      ${resourceActionMarkup(song, 'pdf')}
    </section>
  `;
  if (resourceSection === 'lyrics') {
    document.querySelector('#song-lyrics').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

async function openResourceModal(songId, type) {
  const dialog = document.querySelector('#resource-dialog');
  const title = document.querySelector('#resource-dialog-title');
  const content = document.querySelector('#resource-dialog-content');
  if (!dialog || !title || !content) {
    toast('La fenêtre de consultation des ressources est indisponible.');
    return;
  }
  title.textContent = 'Chargement de la ressource…';
  content.innerHTML = '<p class="muted">Chargement…</p>';
  if (!dialog.open) dialog.showModal();
  try {
    const song = await api(`/api/songs/${encodeURIComponent(songId)}`);
    title.textContent = `${type === 'audio' ? 'Audio' : type === 'pdf' ? 'Partition PDF' : 'Paroles'} — ${song.title}`;
    if (type === 'lyrics') {
      content.innerHTML = songLyricsMarkup(song);
      return;
    }
    if (type === 'pdf') {
      const url = `/api/songs/${encodeURIComponent(song.id)}/pdf`;
      content.innerHTML = song.has_local_partition
        ? `<iframe class="resource-frame pdf-frame" src="${url}" title="Partition PDF de ${escapeHtml(song.title)}"></iframe>
          <p><a href="${url}" target="_blank" rel="noopener">Ouvrir la partition dans un nouvel onglet</a></p>`
        : `<p>La partition est hébergée sur une source externe.</p>
          <a class="button secondary" href="${url}" target="_blank" rel="noopener">Consulter la source de la partition</a>`;
      return;
    }
    const audioUrl = safeHttpUrl(song.audio_url || song.youtube_url);
    if (!audioUrl) {
      content.innerHTML = '<p class="empty">Aucun lien audio renseigné pour ce chant.</p>';
      return;
    }
    const embedUrl = youtubeEmbed(audioUrl);
    content.innerHTML = embedUrl
      ? `<iframe class="resource-frame youtube" src="${escapeHtml(embedUrl)}" title="Lecteur YouTube de ${escapeHtml(song.title)}" allow="encrypted-media; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
        <p class="muted">Si l’intégration est refusée par YouTube, <a href="${escapeHtml(audioUrl)}" target="_blank" rel="noopener noreferrer">ouvrez le lien YouTube</a>.</p>`
      : `<audio controls preload="none" src="${escapeHtml(audioUrl)}">Votre navigateur ne peut pas lire cet audio.</audio>
        <p class="muted">Si ce lien externe n’est pas un flux audio directement lisible, <a href="${escapeHtml(audioUrl)}" target="_blank" rel="noopener noreferrer">ouvrez la source audio</a>.</p>`;
  } catch (error) {
    content.innerHTML = `<p class="warning">${escapeHtml(error.data?.error || 'Impossible de charger cette ressource.')}</p>`;
  }
}

async function savedPage(container) {
  const rows = await api('/api/preparations');
  let tab = 'current';
  container.innerHTML = `
    <div class="page-heading"><h1>Préparations enregistrées</h1><p class="page-intro">Retrouvez les préparations communes et partagez leur lien.</p></div>
    <div class="tabs" role="tablist" aria-label="Filtrer les préparations">
      <button id="saved-tab-current" data-tab="current" class="active" role="tab" aria-controls="saved-list" aria-selected="true">En cours (${rows.filter(row => row.section === 'current').length})</button>
      <button id="saved-tab-previous" data-tab="previous" role="tab" aria-controls="saved-list" aria-selected="false">Précédentes (${rows.filter(row => row.section === 'previous').length})</button>
    </div>
    <div id="saved-list" class="saved-list" role="tabpanel" aria-labelledby="saved-tab-current" aria-live="polite"></div>
  `;
  function render() {
    const filtered = rows.filter(row => row.section === tab);
    const list = container.querySelector('#saved-list');
    list.setAttribute('aria-labelledby', `saved-tab-${tab}`);
    list.innerHTML = filtered.length ? filtered.map(row => `<article class="saved-row">
      <div class="saved-info"><h2>${escapeHtml(row.title)}</h2><p><span>Date de la messe</span><time datetime="${escapeHtml(row.mass_date)}">${escapeHtml(formatFrenchDate(row.mass_date))}</time></p></div>
      <p class="saved-updated"><span>Dernière modification</span><time datetime="${escapeHtml(row.updated_at)}">${escapeHtml(formatFrenchDateTime(row.updated_at))}</time></p>
      <div class="toolbar saved-actions">
        <a class="button" href="#prepare/${encodeURIComponent(row.id)}">Ouvrir</a>
        <button class="secondary" data-copy="${escapeHtml(row.id)}">Copier le lien</button>
        <button class="danger" data-delete="${escapeHtml(row.id)}">${icon('trash')} Supprimer</button>
      </div>
    </article>`).join('') : '<p class="empty">Aucune préparation dans cette catégorie.</p>';
    list.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
      const url = `${location.origin}/#prepare/${button.dataset.copy}`;
      try {
        await navigator.clipboard.writeText(url);
        toast('Lien de partage copié.');
      } catch {
        toast(`Copie impossible. Vous pouvez partager cette adresse : ${url}`);
      }
    }));
    list.querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', async () => {
      if (!await confirmAction('Supprimer définitivement cette préparation partagée ?', { title: 'Supprimer la préparation', confirmLabel: 'Supprimer', destructive: true })) return;
      try {
        await api(`/api/preparations/${button.dataset.delete}`, { method:'DELETE' });
        toast('Préparation supprimée.');
        await savedPage(container);
      } catch (error) { toast(error.data?.error || 'Suppression impossible.'); }
    }));
  }
  const tabs = container.querySelectorAll('[data-tab]');
  tabs.forEach(button => button.addEventListener('click', () => {
    tab = button.dataset.tab;
    tabs.forEach(b => {
      const active = b === button;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    render();
  }));
  render();
}

function gestePage(container) {
  // Renseigner ici les textes et exemples lorsqu’ils sont prêts.
  const sections = [
    { title: 'Qu’est-ce qu’un geste ?', description: '', items: [['Comment le préparer ?', ''], ['Exemples et gestes précédents', '']] },
    { title: 'Qu’est-ce qu’une prière universelle ?', description: '', items: [['Comment la préparer ?', ''], ['Exemples de prières universelles', '']] }
  ];
  container.innerHTML = `<div class="page-heading"><h1>Geste et Prière Universelle</h1></div>
    ${sections.map((section, index) => `<section class="geste-section" aria-labelledby="geste-section-${index}">
      <header class="geste-intro"><h2 id="geste-section-${index}">${escapeHtml(section.title)}</h2><p class="guide-text">${escapeHtml(section.description || 'Texte à venir.')}</p></header>
      ${section.items.map(([label, content]) => `<details class="card info-disclosure">
        <summary>${escapeHtml(label)}</summary><p class="guide-text">${escapeHtml(content || 'Contenu à venir.')}</p>
      </details>`).join('')}
    </section>`).join('')}`;
}

const adminPage = createAdminPage(app, api, showSiteLogin);

async function initWithLoginFallback() {
  try {
    await init();
  } catch (error) {
    showSiteLogin();
    document.querySelector('#site-login-error').textContent = error.data?.error || 'Le serveur est momentanément indisponible.';
  }
}

await initWithLoginFallback();
