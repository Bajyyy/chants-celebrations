import { aelfReadingsUrl } from './aelf.js';

import { gloriaRuleNotice, summarizeIncompatibilities } from './liturgical-notices.js';

const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
const navScrim = document.querySelector('#nav-scrim');
let timezone = 'Europe/Paris';
let adminSection = 'library';
let libraryFilters = { q: '', category: '' };
let sessionRequests = new AbortController();
const liturgicalTagOptions = [
  { id: 'advent', label: 'Avent', color: 'advent' },
  { id: 'lent', label: 'Carême', color: 'lent' },
  { id: 'christmas', label: 'Noël et Épiphanie', color: 'christmas' },
  { id: 'easter', label: 'Temps pascal', color: 'easter' },
  { id: 'passion-pentecost', label: 'Passion, Semaine sainte et Pentecôte', color: 'passion' },
  { id: 'ordinary', label: 'Ordinaire', color: 'ordinary' },
  { id: 'marian', label: 'Fêtes mariales', color: 'marian' }
];

function dateInTimezone(zone = timezone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date()).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

let state = {
  date: dateInTimezone(),
  context: null,
  categories: [],
  categoryEvaluation: [],
  celebrations: [],
  celebrationId: null,
  songs: [],
  selection: [],
  preparationId: null,
  revision: 1,
  selectionTitle: '',
  titleIsCustom: false
};

async function api(url, options = {}) {
  const signal = sessionRequests.signal;
  const response = await fetch(url, { signal, ...options });
  const data = await response.json().catch(() => ({ error: 'Réponse invalide du serveur.' }));
  signal.throwIfAborted();
  if (data.code === 'SITE_AUTH_REQUIRED' && siteAuthenticated) showSiteLogin();
  if (!response.ok) throw { status: response.status, data };
  return data;
}

function toast(message) {
  const node = document.querySelector('#toast');
  node.textContent = message;
  node.classList.add('show');
  setTimeout(() => node.classList.remove('show'), 5000);
}

function showDialog({ title, message, value = '', inputLabel = '', inputRequired = true, confirmLabel = 'Confirmer', destructive = false }) {
  const dialog = document.querySelector('#app-dialog');
  const form = document.querySelector('#app-dialog-form');
  const inputLabelNode = document.querySelector('#app-dialog-input-label');
  const input = document.querySelector('#app-dialog-input');
  const confirmButton = document.querySelector('#app-dialog-confirm');
  document.querySelector('#app-dialog-title').textContent = title;
  document.querySelector('#app-dialog-message').textContent = message;
  document.querySelector('#app-dialog-input-caption').textContent = inputLabel;
  inputLabelNode.hidden = !inputLabel;
  input.value = value;
  input.required = Boolean(inputLabel && inputRequired);
  confirmButton.textContent = confirmLabel;
  confirmButton.classList.toggle('danger', destructive);
  return new Promise(resolve => {
    form.onsubmit = event => {
      event.preventDefault();
      dialog.close('confirm');
    };
    document.querySelector('#app-dialog-cancel').onclick = () => dialog.close('cancel');
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'confirm' ? (inputLabel ? input.value : true) : null);
    }, { once: true });
    dialog.showModal();
    if (inputLabel) input.focus();
    else confirmButton.focus();
  });
}

async function confirmAction(message, options = {}) {
  return (await showDialog({
    title: options.title || 'Confirmer cette action',
    message,
    confirmLabel: options.confirmLabel || 'Confirmer',
    destructive: Boolean(options.destructive)
  })) === true;
}

function promptAction(message, value, options = {}) {
  return showDialog({
    title: options.title || 'Modifier',
    message,
    value,
    inputLabel: options.inputLabel || 'Nouvelle valeur',
    inputRequired: options.required !== false,
    confirmLabel: options.confirmLabel || 'Enregistrer'
  });
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]));
}

function getLiturgicalTagIds(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function liturgicalTagCheckboxes() {
  return liturgicalTagOptions.map(tag => `<label class="tag-choice"><input type="checkbox" data-liturgical-tag="${tag.id}"><span class="liturgical-tag" data-season="${tag.color}">${tag.label}</span></label>`).join('');
}

function sourceUrl(value) {
  const match = String(value || '').match(/https:\/\/\S+/u);
  return match && safeHttpUrl(match[0].replace(/[),.;]+$/u, '')) || '';
}

function formatFrenchDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return 'Date non renseignée';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC'
  }).format(new Date(`${value}T12:00:00.000Z`));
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
  siteAuthenticated = false;
  sessionRequests.abort();
  sessionRequests = new AbortController();
  state.selection = [];
  state.categoryEvaluation = [];
  state.songs = [];
  state.preparationId = null;
  state.celebrationId = null;
  state.selectionTitle = '';
  state.titleIsCustom = false;
  libraryFilters = { q: '', category: '' };
  document.body.classList.add('site-locked');
  nav.classList.remove('open');
  navScrim.classList.remove('show');
  document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  app.innerHTML = `
    <section class="site-login card" aria-labelledby="site-login-title">
      <div class="site-login-cover">
        <img src="/assets/sgdf/logo-sgdf-blanc-horizontal.png" alt="Scouts et Guides de France">
        <h1 id="site-login-title">Chants &amp;<br>Célébrations</h1>
      </div>
      <form id="site-login-form" class="login-panel">
        <h2>Accès au site</h2>
        <label for="site-password">Mot de passe du site</label>
        <div class="password-field">
          <input type="password" id="site-password" autocomplete="current-password" aria-describedby="site-login-error" required>
          <button type="button" class="icon-button" data-password-toggle="site-password" aria-label="Afficher le mot de passe" aria-pressed="false">${icon('eye')}</button>
        </div>
        <p id="site-login-error" role="alert"></p>
        <button type="submit">${icon('lock')} Se connecter</button>
      </form>
    </section>`;
  const form = document.querySelector('#site-login-form');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    try {
      await api('/api/site/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: form.querySelector('input').value })
      });
      try {
  await init();
} catch (error) {
  showSiteLogin();
  document.querySelector('#site-login-error').textContent = error.data?.error || 'Le serveur est momentanément indisponible.';
}
    } catch (error) {
      form.querySelector('[role=alert]').textContent = error.data?.error || 'Connexion indisponible.';
    } finally {
      button.disabled = false;
    }
  });
  form.querySelector('input').focus();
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
  state.date = dateInTimezone();
  state.categories = await api('/api/categories');
  const savedSidebarState = localStorage.getItem('sidebar-collapsed');
  const collapseSidebarByDefault = window.matchMedia('(max-width: 1100px)').matches;
  setNavCollapsed(savedSidebarState === null ? collapseSidebarByDefault : savedSidebarState === 'true');
  siteAuthenticated = true;
  document.body.classList.remove('site-locked');
  await route(location.hash.slice(1) || 'prepare');
}

function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
}

function setNavCollapsed(collapsed) {
  document.body.classList.toggle('sidebar-collapsed', collapsed);
  localStorage.setItem('sidebar-collapsed', String(collapsed));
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
  const [routeName, resourceId, resourceSection] = name.split('/');
  setActive(routeName);
  app.dataset.page = routeName;
  window.scrollTo(0, 0);
  try {
    if (routeName === 'prepare') await preparePage(name);
    else if (routeName === 'library') await libraryPage();
    else if (routeName === 'song' && resourceId) await songDetail(resourceId, resourceSection);
    else if (routeName === 'saved') await savedPage();
    else if (routeName === 'guide') await guidePage();
    else if (routeName === 'pedagogy') await pedagogyPage();
    else if (routeName === 'geste') gestePage();
    else if (routeName === 'admin') await adminPage();
    else await preparePage('prepare');
  } catch (error) {
    if (!siteAuthenticated) return;
    app.innerHTML = `<div class="warning">Une erreur est survenue : ${escapeHtml(error.data?.error || error.message || 'Erreur inconnue')}</div>`;
  }
}

window.addEventListener('hashchange', () => route(location.hash.slice(1) || 'prepare'));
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
    state.date = row.mass_date || state.date;
    state.selection = row.selection;
    state.selectionTitle = row.title || '';
    state.titleIsCustom = Boolean(row.title && row.title !== preparationTitle(row.mass_date));
    state.celebrationId = row.celebration_id || null;
  } else if (!id && !preserveState) {
    state.preparationId = null;
    state.revision = 1;
    state.selection = [];
    state.selectionTitle = '';
    state.titleIsCustom = false;
    state.celebrationId = null;
  }
  const query = new URLSearchParams({ date: state.date });
  if (state.celebrationId) query.set('celebration_id', state.celebrationId);
  const evaluation = await api(`/api/liturgy/selection?${query}`);
  state.context = evaluation.context;
  state.categories = evaluation.categories;
  state.categoryEvaluation = evaluation.categories;
  state.celebrations = await api(`/api/celebrations?date=${encodeURIComponent(state.date)}`);
  if (state.celebrationId && !state.celebrations.some(item => item.id === state.celebrationId)) {
    state.celebrationId = null;
    state.selectionTitle = state.selectionTitle || '';
    return preparePage(name, true);
  }
  const principal = state.categories.filter(c => c.kind === 'principal');
  const bonus = state.categories.filter(c => c.kind === 'bonus')
    .sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
  const readingsUrl = aelfReadingsUrl(state.date);
  const incompatibilities = summarizeIncompatibilities(state.categoryEvaluation, state.context);
  app.innerHTML = `
    <div class="page-heading"><h1>Préparer une messe</h1><p class="page-intro">Choisissez une date, puis composez la célébration avec les chants disponibles.</p></div>
    <div class="form-row prep-fields">
      <label>Date de messe<input id="mass-date"  type="date" value="${escapeHtml(state.date)}"></label>
      <label>Titre de la préparation<input id="mass-title" value="${escapeHtml(state.selectionTitle || preparationTitle(state.date))}" maxlength="200"></label>
    </div>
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
      <div id="principal-sections" class="category-stack">${principal.map(categoryCard).join('')}</div>
    </section>
    <section aria-labelledby="bonus-heading"><div class="section-heading"><h2 id="bonus-heading">Chants facultatifs</h2></div>
      <div id="bonus-sections" class="category-stack">${bonus.map(categoryCard).join('')}</div>
    </section>
    <section aria-labelledby="summary-heading"><div class="section-heading"><h2 id="summary-heading">Récapitulatif</h2><span class="muted">Réorganisez les chants si nécessaire</span></div>
      <div id="summary"></div>
    </section>
    <div class="toolbar prepare-actions" aria-label="Actions de la préparation">
      <button id="save-preparation">${icon('save')} Enregistrer</button>
      <button id="export-preparation" class="secondary">${icon('download')} Exporter en ZIP</button>
    </div>
  `;
  document.querySelector('#mass-date').addEventListener('change', async event => {
    const titleInput = document.querySelector('#mass-title');
    const currentTitle = titleInput.value.trim();
    if (!currentTitle) {
      state.titleIsCustom = false;
      state.selectionTitle = '';
    } else if (!state.titleIsCustom) {
      state.selectionTitle = preparationTitle(event.target.value);
    } else {
      state.selectionTitle = currentTitle;
    }
    state.date = event.target.value;
    state.celebrationId = null;
    await preparePage(state.preparationId ? `prepare/${state.preparationId}` : 'prepare', true);
  });
  document.querySelector('#save-preparation').addEventListener('click', savePreparation);
  document.querySelector('#export-preparation').addEventListener('click', exportPreparation);
  renderCategorySections();
  renderSummary();
  const titleInput = document.querySelector('#mass-title');
  titleInput.addEventListener('input', () => {
    state.selectionTitle = titleInput.value;
    state.titleIsCustom = Boolean(titleInput.value.trim());
  });
}

function categoryCard(category) {
  const songs = category.decision?.incompatible ? [] : category.songs.filter(song => !song.decision.incompatible);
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
  const songCards = songs.length ? songs.map(song => {
    const entryId = state.selection.find(item => item.category_id === 'chant-entree')?.song_id;
    const entrySong = state.categoryEvaluation.flatMap(item => item.songs).find(item => item.id === entryId);
    const alreadyEntry = category.id === 'envoi' && entrySong &&
      (song.id === entrySong.id || (entrySong.source_identity && song.source_identity === entrySong.source_identity));
    const selectedHere = selected.some(item => item.song_id === song.id);
    const discouraged = song.decision.status === 'discouraged';
    const buttonText = alreadyEntry ? 'Déjà sélectionné' : selectedHere ? 'Sélectionné' : multiple ? 'Ajouter' : 'Choisir';
    return `<article class="song-card preparation-song ${alreadyEntry ? 'selected-entry' : ''} ${discouraged ? 'discouraged' : ''}">
      <div class="song-main">
        <a class="song-title" href="#song/${encodeURIComponent(song.id)}">${escapeHtml(song.title)}</a>
        <div class="song-byline">${escapeHtml(song.author || 'Auteur non renseigné')}</div>
        ${discouraged ? `<p class="muted">${escapeHtml(song.decision.lyricsWarning || song.decision.reason || 'Déconseillé — le choix reste possible.')}</p>` : ''}
        ${liturgicalTagsMarkup(song.liturgical_tags)}
      </div>
      <div class="toolbar">
        ${resourceLinksMarkup(song, true)}
        <button type="button" class="${selectedHere ? 'secondary' : ''}" data-song="${escapeHtml(song.id)}" data-category="${escapeHtml(category.id)}" ${alreadyEntry || (selectedHere && !multiple) ? 'disabled' : ''}>${buttonText}</button>
      </div>
    </article>`;
  }).join('') : '<p class="empty">Pas de chants disponibles.</p>';
  if (omitted) {
    return `<section class="card category-card category-omitted" data-category="${escapeHtml(category.id)}" aria-disabled="true">
      <div class="category-header"><span class="category-name">${escapeHtml(displayName)}</span><span class="category-status incompatible">${statusText}</span></div>
    </section>`;
  }
  return `<section class="card category-card" data-category="${escapeHtml(category.id)}">
    <details>
      <summary><span class="category-name">${escapeHtml(displayName)}</span><span class="category-status ${categoryStatus}">${statusText}</span></summary>
      <div class="category-content${songs.length ? ' song-grid' : ''}">${songCards}</div>
    </details>
    ${ruleNotice}
    ${selected.length ? `<div class="category-selected">
      <div>${selected.map((item, index) => {
        const selectedSong = category.songs.find(song => song.id === item.song_id);
        return selectedSong
          ? `<div><a class="song-title selected-song-title" href="#song/${encodeURIComponent(item.song_id)}">${escapeHtml(selectedSong.title)}</a>${resourceLinksMarkup(selectedSong, true)}</div>`
          : '<span class="muted">Le chant choisi n’est plus disponible dans la bibliothèque.</span>';
      }).join('')}</div>
      <div class="toolbar">${multiple ? '' : `<button class="secondary" type="button" data-edit-selection="${escapeHtml(category.id)}">${icon('edit')} Modifier</button>`}<button class="danger" type="button" data-remove-category="${escapeHtml(category.id)}">${icon('trash')} Retirer</button></div>
    </div>` : ''}
  </section>`;
}

function renderCategorySections() {
  for (const kind of ['principal', 'bonus']) {
    const section = document.querySelector(kind === 'principal' ? '#principal-sections' : '#bonus-sections');
    const categories = state.categories.filter(category => category.kind === kind);
    section.innerHTML = categories.map(categoryCard).join('') || '<p class="empty">Aucune catégorie disponible.</p>';
  }
  document.querySelectorAll('[data-song][data-category]').forEach(button => button.addEventListener('click', () => {
    const songId = button.dataset.song;
    const categoryId = button.dataset.category;
    const allSongs = state.categoryEvaluation.flatMap(category => category.songs);
    const selectedSong = allSongs.find(song => song.id === songId);
    const entryId = state.selection.find(item => item.category_id === 'chant-entree')?.song_id;
    const entrySong = allSongs.find(song => song.id === entryId);
    if (categoryId === 'envoi' && entrySong && selectedSong &&
        (entrySong.id === selectedSong.id ||
          (entrySong.source_identity && entrySong.source_identity === selectedSong.source_identity))) return;
    if (categoryId === 'chants-scouts') {
      const existing = state.selection.findIndex(item => item.category_id === categoryId && item.song_id === songId);
      if (existing >= 0) state.selection.splice(existing, 1);
      else state.selection.push({ song_id: songId, category_id: categoryId });
      renderCategorySections();
      renderSummary();
      return;
    }
    const existing = state.selection.findIndex(item => item.category_id === categoryId);
    const item = { song_id: songId, category_id: categoryId };
    if (existing >= 0) state.selection[existing] = item;
    else state.selection.push(item);
    renderCategorySections();
    renderSummary();
  }));
  document.querySelectorAll('[data-edit-selection]').forEach(button => button.addEventListener('click', () => {
    const details = button.closest('.category-card').querySelector('details');
    details.open = true;
    details.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
  document.querySelectorAll('[data-remove-category]').forEach(button => button.addEventListener('click', () => {
    state.selection = state.selection.filter(item => item.category_id !== button.dataset.removeCategory);
    renderCategorySections();
    renderSummary();
  }));
}

function renderSummary() {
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
      title.outerHTML = `<a class="song-title" data-song-title="${escapeHtml(item.song_id)}" href="#song/${encodeURIComponent(song.id)}">${escapeHtml(song.title)}</a>`;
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
  let dragged = null;
  node.querySelectorAll('.summary-item').forEach(item => {
    item.addEventListener('dragstart', () => { dragged = Number(item.dataset.index); item.classList.add('dragging'); });
    item.addEventListener('dragend', () => item.classList.remove('dragging'));
    item.addEventListener('dragover', event => event.preventDefault());
    item.addEventListener('drop', event => {
      event.preventDefault();
      const target = Number(item.dataset.index);
      if (dragged === null || dragged === target) return;
      const [moved] = state.selection.splice(dragged, 1);
      state.selection.splice(target, 0, moved);
      renderSummary();
    });
  });
}

async function savePreparation() {
  const payload = {
    title: document.querySelector('#mass-title')?.value.trim() || preparationTitle(state.date),
    mass_date: state.date,
    celebration_id: state.celebrationId,
    selection: state.selection,
    revision: state.revision
  };
  try {
    const result = state.preparationId
      ? await api(`/api/preparations/${state.preparationId}`, { method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload) })
      : await api('/api/preparations', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload) });
    state.preparationId = result.id;
    state.revision = result.revision;
    history.replaceState(null, '', `#prepare/${result.id}`);
    toast('Préparation enregistrée.');
    return true;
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
    const response = await fetch(`/api/preparations/${state.preparationId}/export`, { method: 'POST' });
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
    const filename = response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1];
    link.download = filename || `messe-${state.date}.zip`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    toast('Le téléchargement du ZIP a été interrompu. Relancez l’export.');
  } finally {
    if (exportButton) exportButton.disabled = false;
  }
}

async function libraryPage() {
  const categories = await api('/api/categories');
  app.innerHTML = `
    <div class="page-heading"><h1>Bibliothèque de chants</h1><p class="page-intro">Recherchez un chant par titre ou auteur. Les ressources absentes sont indiquées.</p></div>
    <section class="card" aria-label="Recherche et filtres">
      <div class="form-row">
        <label>Recherche<input id="search" type="search" value="${escapeHtml(libraryFilters.q)}" placeholder="Titre ou auteur"></label>
        <label>Catégorie<select id="category-filter"><option value="">Toutes les catégories</option>
          <optgroup label="Requis">${categories.filter(c => c.kind === 'principal').map(c => `<option value="${escapeHtml(c.id)}" ${c.id === libraryFilters.category ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}</optgroup>
          <optgroup label="Facultatif">${categories.filter(c => c.kind === 'bonus').map(c => `<option value="${escapeHtml(c.id)}" ${c.id === libraryFilters.category ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}</optgroup>
        </select></label>
      </div>
    </section>
    <p id="library-count" class="result-count" aria-live="polite"></p>
    <div id="library-results" class="library-list"></div>
  `;
  let requestNumber = 0;
  const refresh = async () => {
    libraryFilters = {
      q: document.querySelector('#search').value,
      category: document.querySelector('#category-filter').value
    };
    const requestId = ++requestNumber;
    document.querySelector('#library-count').textContent = 'Recherche…';
    try {
      const songs = await api(`/api/songs?q=${encodeURIComponent(libraryFilters.q)}&category=${encodeURIComponent(libraryFilters.category)}`);
      if (requestId !== requestNumber || !document.querySelector('#library-results')) return;
      const node = document.querySelector('#library-results');
      document.querySelector('#library-count').textContent = `${songs.length} ${songs.length === 1 ? 'chant trouvé' : 'chants trouvés'}`;
      if (!songs.length) {
        node.innerHTML = '<div class="empty">Aucun chant ne correspond à ces critères.</div>';
        return;
      }
      const requiredSongs = songs.filter(song => song.category_kind === 'principal')
        .sort((a, b) => a.category_order - b.category_order || a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' }));
      const optionalSongs = songs.filter(song => song.category_kind !== 'principal')
        .sort((a, b) => a.category_name.localeCompare(b.category_name, 'fr', { sensitivity: 'base' }) ||
          a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' }));
      const renderGroup = (title, items) => items.length ? `<section class="library-group"><h2>${title}</h2><div class="song-grid">${items.map(song => `<article class="song-card">
        <div class="song-main">
          <a class="song-title" href="#song/${encodeURIComponent(song.id)}">${escapeHtml(song.title)}</a>
          <div class="song-byline">${escapeHtml(song.category_name)}${song.author ? ` · ${escapeHtml(song.author)}` : ''}</div>
          ${liturgicalTagsMarkup(song.liturgical_tags)}
        </div>
        ${resourceLinksMarkup(song, true)}
      </article>`).join('')}</div></section>` : '';
      node.innerHTML = `${renderGroup('Requis', requiredSongs)}${renderGroup('Facultatif', optionalSongs)}`;
    } catch (error) {
      if (requestId !== requestNumber || !document.querySelector('#library-results')) return;
      document.querySelector('#library-count').textContent = '';
      document.querySelector('#library-results').innerHTML = `<div class="warning">${escapeHtml(error.data?.error || 'La recherche est momentanément indisponible.')}</div>`;
    }
  };
  document.querySelector('#search').addEventListener('input', refresh);
  document.querySelector('#category-filter').addEventListener('change', refresh);
  await refresh();
}

async function songDetail(id, resourceSection = null) {
  const song = await api(`/api/songs/${encodeURIComponent(id)}`);
  app.innerHTML = `
    <a href="#library" class="button secondary">${icon('library')} Retour à la bibliothèque</a>
    <article class="card song-detail-card">
      <div class="song-detail-head">
        <div><h1>${escapeHtml(song.title)}</h1>
          <p class="song-detail-meta">${escapeHtml(song.category_name)} · ${escapeHtml(song.author || 'Auteur non renseigné')}</p>
          ${liturgicalTagsMarkup(song.liturgical_tags)}
          <small class="song-usage">${song.usage_count} ${song.usage_count === 1 ? 'utilisation' : 'utilisations'}</small>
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

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch {
    return '';
  }
}

function youtubeEmbed(url) {
  try {
    const parsed = new URL(safeHttpUrl(url));
    const host = parsed.hostname.toLowerCase();
    if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be'].includes(host)) return '';
    let videoId = parsed.searchParams.get('v');
    if (!videoId && ['youtu.be', 'www.youtu.be'].includes(host)) videoId = parsed.pathname.slice(1);
    if (!videoId) videoId = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1] || '';
    return /^[A-Za-z0-9_-]{11}$/.test(videoId) ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}` : '';
  } catch { return ''; }
}

function resourceLinksMarkup(song, compact = false) {
  const audio = resourceActionMarkup(song, 'audio');
  const pdf = resourceActionMarkup(song, 'pdf');
  const lyrics = resourceActionMarkup(song, 'lyrics');
  return `<div class="resource-links ${compact ? 'compact' : ''}">${audio}${pdf}${lyrics}</div>`;
}

function resourceActionMarkup(song, type) {
  const resources = {
    audio: { icon: 'audio', label: 'Audio', available: Boolean(safeHttpUrl(song.audio_url || song.youtube_url)) },
    pdf: { icon: 'pdf', label: 'Partition PDF', available: Boolean(song.pdf_filename || song.partition_url) && song.has_partition !== false },
    lyrics: { icon: 'lyrics', label: 'Paroles', available: Boolean(song.lyrics?.trim()) }
  };
  const resource = resources[type];
  if (!resource) return '';
  if (!resource.available) {
    const unavailable = type === 'lyrics' ? 'Paroles absentes' : type === 'pdf' ? 'Partition PDF absente' : 'Audio non renseigné';
    return `<span class="resource-unavailable" aria-label="${escapeHtml(resource.label)} indisponible" title="${unavailable}">${icon(resource.icon)}<span>${type === 'audio' ? 'Audio absent' : type === 'pdf' ? 'PDF absent' : 'Paroles absentes'}</span></span>`;
  }
  return `<button type="button" class="resource-link" data-open-resource="${type}" data-song-id="${escapeHtml(song.id)}" aria-label="${escapeHtml(resource.label)} : ${escapeHtml(song.title)}" title="Ouvrir ${escapeHtml(resource.label)}">${icon(resource.icon)}<span>${escapeHtml(resource.label)}</span></button>`;
}

function songLyricsMarkup(song) {
  if (!song.lyrics?.trim()) return '<p class="empty">Paroles absentes pour ce chant.</p>';
  const source = safeHttpUrl(song.lyrics_source_url);
  return `<div class="lyrics-content">${escapeHtml(song.lyrics)}</div>
    ${source ? `<p class="resource-source"><a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">Source des paroles</a></p>` : ''}`;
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

function liturgicalTagsMarkup(value) {
  const seasonLabels = new Map(liturgicalTagOptions.map(option => [option.id, option]));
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

async function savedPage() {
  const rows = await api('/api/preparations');
  let tab = 'current';
  app.innerHTML = `
    <div class="page-heading"><h1>Préparations enregistrées</h1><p class="page-intro">Retrouvez les préparations communes et partagez leur lien.</p></div>
    <div class="tabs" role="tablist" aria-label="Filtrer les préparations">
      <button id="saved-tab-current" data-tab="current" class="active" role="tab" aria-controls="saved-list" aria-selected="true">En cours (${rows.filter(row => row.section === 'current').length})</button>
      <button id="saved-tab-previous" data-tab="previous" role="tab" aria-controls="saved-list" aria-selected="false">Précédentes (${rows.filter(row => row.section === 'previous').length})</button>
    </div>
    <div id="saved-list" class="saved-list" role="tabpanel" aria-labelledby="saved-tab-current" aria-live="polite"></div>
  `;
  function render() {
    const filtered = rows.filter(row => row.section === tab);
    const list = document.querySelector('#saved-list');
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
    document.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
      const url = `${location.origin}/#prepare/${button.dataset.copy}`;
      try {
        await navigator.clipboard.writeText(url);
        toast('Lien de partage copié.');
      } catch {
        toast(`Copie impossible. Vous pouvez partager cette adresse : ${url}`);
      }
    }));
    document.querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', async () => {
      if (!await confirmAction('Supprimer définitivement cette préparation partagée ?', { title: 'Supprimer la préparation', confirmLabel: 'Supprimer', destructive: true })) return;
      try {
        await api(`/api/preparations/${button.dataset.delete}`, { method:'DELETE' });
        toast('Préparation supprimée.');
        await savedPage();
      } catch (error) { toast(error.data?.error || 'Suppression impossible.'); }
    }));
  }
  document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => {
    tab = button.dataset.tab;
    document.querySelectorAll('[data-tab]').forEach(b => {
      const active = b === button;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    render();
  }));
  render();
}

async function guidePage() {
  const content = await api('/api/liturgy/content');
  const cards = Object.entries(content.seasons).map(([key, item]) => {
    const omitted = item.omittedCategories.length
      ? `<p><strong>Catégories omises :</strong> ${item.omittedCategories.map(name => escapeHtml(name === 'gloria' ? 'Gloria' : name === 'alleluia' ? 'Alléluia' : name)).join(', ')}</p>`
      : '<p><strong>Catégories omises :</strong> aucune.</p>';
    return `<article class="card guide-card"><span class="liturgical-tag" data-season="${escapeHtml(key)}">${escapeHtml(liturgicalTagOptions.find(tag => tag.id === key)?.label || item.title)}</span><h2>${escapeHtml(item.title)}</h2><p>${escapeHtml(item.description)}</p>${omitted}<p><strong>Privilégier :</strong> ${item.prefer.map(escapeHtml).join(', ')}.</p>${item.avoid.length ? `<p><strong>Éviter :</strong> ${item.avoid.map(escapeHtml).join(', ')}.</p>` : ''}</article>`;
  }).join('');
  const celebrations = Object.entries(content.celebrations).map(([, item]) => `<article class="card guide-card"><h2>${escapeHtml(item.title)}</h2><p>${escapeHtml(item.description)}</p>${item.omittedCategories.length ? `<p><strong>Catégories omises :</strong> ${item.omittedCategories.map(name => escapeHtml(name === 'gloria' ? 'Gloria' : 'Alléluia')).join(', ')}</p>` : ''}<p><strong>Privilégier :</strong> ${item.prefer.map(escapeHtml).join(', ')}.</p>${item.avoid?.length ? `<p><strong>Éviter :</strong> ${item.avoid.map(escapeHtml).join(', ')}.</p>` : ''}</article>`).join('');
  app.innerHTML = `
    <div class="page-heading"><h1>Guide liturgique</h1><p class="page-intro">Les temps liturgiques, leurs particularités et les orientations pour choisir les chants.</p></div>
    <div class="grid guide-grid">${cards}</div>
    <div class="section-heading"><h2>Fêtes et célébrations particulières</h2></div>
    <div class="grid guide-grid">${celebrations}</div>
  `;
}

async function pedagogyPage() {
  const content = await api('/api/liturgy/content');
  const cards = Object.entries(content.seasons).map(([key, item]) => `<article class="card guide-card"><span class="liturgical-tag" data-season="${escapeHtml(key)}">${escapeHtml(liturgicalTagOptions.find(tag => tag.id === key)?.label || item.title)}</span><h2>${escapeHtml(item.title)}</h2><p>${escapeHtml(item.description)}</p><p><strong>Privilégier :</strong> ${item.prefer.map(escapeHtml).join(', ')}.</p>${item.avoid.length ? `<p><strong>Éviter :</strong> ${item.avoid.map(escapeHtml).join(', ')}.</p>` : ''}</article>`).join('');
  app.innerHTML = `<div class="page-heading"><h1>Comment préparer une messe</h1><p class="page-intro">Une méthode simple pour choisir les chants à partir de la date et du contexte liturgique.</p></div>
    <article class="card page-note"><ol class="steps-list"><li>Choisir la date de la messe.</li><li>Lire le temps liturgique et la fête affichés automatiquement.</li><li>Choisir les chants requis, puis les chants facultatifs utiles.</li><li>Vérifier les catégories omises et conserver les sélections avant l’enregistrement ou l’export.</li></ol></article>
    <div class="section-heading"><h2>Les temps liturgiques</h2></div>
    <div class="grid guide-grid">${cards}</div>
    <section class="card empty-content"><h2>Déroulé détaillé d’une messe</h2></section>`;
}

function gestePage() {
  app.innerHTML = `<div class="page-heading"><h1>Geste</h1></div>
    <div class="grid guide-grid">
      <section class="card empty-content"><h2>Qu’est-ce qu’un geste ?</h2></section>
      <section class="card empty-content"><h2>Comment le préparer ?</h2></section>
      <section class="card empty-content"><h2>Exemples et gestes précédents</h2></section>
    </div>`;
}

function resourceStatus(available, presentLabel, missingLabel) {
  const label = available ? presentLabel : missingLabel;
  return `<span class="resource-status ${available ? 'available' : 'missing'}" title="${escapeHtml(label)}">
    <span aria-hidden="true">${available ? '✓' : '×'}</span>
    <span class="visually-hidden">${escapeHtml(label)}</span>
  </span>`;
}

async function adminPage() {
  let session = await api('/api/admin/session');
  if (!session.authenticated) {
    app.innerHTML = `<section class="admin-login-page">
      <div class="page-heading"><h1>Administration</h1><p class="page-intro">Gestion réservée à l’administrateur.</p></div>
      <div class="admin-login-wrap">
        ${session.configured
          ? '<p class="notice login-notice" role="note">Accès réservé à l’administrateur.</p>'
          : '<p class="warning login-notice" role="alert">Aucun compte administrateur n’est configuré. Définissez ADMIN_PASSWORD (12 caractères minimum) dans le fichier .env avant le premier démarrage, puis redémarrez l’application.</p>'}
        <form id="login-form" class="card login-panel">
          <h2>Connexion administrateur</h2>
          <label>Mot de passe<div class="password-field"><input type="password" id="admin-password" autocomplete="current-password" aria-describedby="login-error" required><button type="button" class="icon-button" data-password-toggle="admin-password" aria-label="Afficher le mot de passe" aria-pressed="false" title="Afficher le mot de passe">${icon('eye')}</button></div></label>
          <p id="login-error" class="muted" role="alert"></p>
          <div class="toolbar"><button type="submit">${icon('admin')} Se connecter</button></div>
        </form>
      </div>
    </section>`;
    document.querySelector('#login-form').addEventListener('submit', async event => {
      event.preventDefault();
      try {
        await api('/api/admin/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ password: document.querySelector('#admin-password').value }) });
        await adminPage();
      } catch (error) {
        const message = error.data?.error || 'Connexion refusée.';
        document.querySelector('#login-error').textContent = message;
        toast(message);
      }
    });
    return;
  }
  const categories = await api('/api/admin/categories');
  const [adminRules, songs, celebrations] = await Promise.all([
    api('/api/admin/rules'),
    api('/api/admin/songs'),
    api('/api/admin/celebrations')
  ]);
  const activeCategories = categories.filter(category => category.active);
  app.innerHTML = `
    <div class="page-heading"><h1>Administration</h1><p class="page-intro">Gestion de la bibliothèque, des règles et des contenus du groupe.</p></div>
    <nav class="admin-subnav" aria-label="Sections d’administration">
      <button type="button" data-admin-section="library">Bibliothèque de chants</button>
      <button type="button" data-admin-section="categories">Catégories</button>
      <button type="button" data-admin-section="rules">Règles liturgiques</button>
      <button type="button" data-admin-section="security">Sécurité et sauvegardes</button>
    </nav>
    <section class="card admin-section" id="admin-library">
      <div class="section-heading"><h2>Bibliothèque de chants</h2></div>
      <p class="muted">Les chants sans partition restent conservés et peuvent être complétés ici ; ils restent visibles dans la bibliothèque et la sélection avec un accès PDF indisponible.</p>
      <form id="song-form" class="admin-form" novalidate>
        <h3 id="song-form-title">Ajouter un chant</h3><input type="hidden" name="editing_id">
        <div class="form-row"><label>Titre (obligatoire)<input name="title" maxlength="200" required autocomplete="off"></label><label>Catégorie (obligatoire)<select name="category_id" required><option value="">Sélectionner une catégorie</option>${activeCategories.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}</select></label></div>
        <div class="toolbar"><button type="button" class="secondary" id="search-song-reference">${icon('search')} Rechercher auteur, vidéo et paroles</button></div>
        <div id="song-reference-results" aria-live="polite"></div>
        <input type="hidden" name="secli_reference">
        <div class="form-row">
          <label>Auteur<input name="author" maxlength="200"></label>
          <label>Lien audio ou YouTube<input name="audio_url" type="url"></label>
        </div>
        <div class="partition-field">
          <p id="current-pdf" hidden></p>
          <label><span id="pdf-label">Partition PDF (obligatoire)</span><input name="pdf" type="file" accept="application/pdf,.pdf" required></label>
        </div>
        <label>Paroles<textarea name="lyrics"></textarea></label>
        <label>Source des paroles<input name="lyrics_source_url" type="url" maxlength="2048"></label>
        <fieldset class="liturgical-tag-fieldset"><legend>Temps liturgiques associés <span class="muted">(facultatif, selon les données vérifiées)</span></legend><div class="tag-choice-list">${liturgicalTagCheckboxes()}</div></fieldset>
        <p id="song-form-errors" class="warning" role="alert" hidden></p>
        <div class="toolbar"><button id="save-song" type="submit">Ajouter le chant à la bibliothèque</button><button id="cancel-song-edit" class="secondary" type="button" hidden>Annuler la modification</button></div>
      </form>
      <label class="admin-song-search">Rechercher un chant administrable<input id="admin-song-search" type="search" placeholder="Titre, auteur ou catégorie"></label>
      <p id="song-admin-count" class="result-count" aria-live="polite"></p>
      <div id="song-admin-list"></div>
    </section>
    <section class="card admin-section" id="admin-categories" hidden>
      <h2>Catégories</h2>
      <p class="muted">Renommer une catégorie conserve ses références dans les préparations existantes. Désactiver ne supprime aucune donnée.</p>
      <form id="category-form" class="admin-form"><label>Ajouter une catégorie bonus<input name="name" required></label><div class="toolbar"><button type="submit">Ajouter</button></div></form>
      <div id="category-admin-list"></div>
    </section>
    <section class="card admin-section" id="admin-rules" hidden>
      <h2>Règles liturgiques</h2>
      <p class="muted">Seules les règles publiées sont appliquées. Les règles locales et les recommandations exigent une validation pastorale. Une règle de célébration remplace les règles saisonnières générales.</p>
      <form id="rule-form" class="admin-form">
        <input type="hidden" name="rule_id">
        <div class="form-row">
          <label>Titre<input name="title" maxlength="200" required></label>
          <label>Nature<select name="nature"><option value="official">Officielle</option><option value="local">Locale</option></select></label>
          <label>Type de règle<select name="rule_kind"><option value="liturgical">Règle de célébration</option><option value="recommendation">Recommandation de répertoire</option></select></label>
          <label>Statut<select name="status"><option value="recommended">Recommandé</option><option value="discouraged">Déconseillé</option><option value="incompatible">Incompatible</option></select></label>
          <label>Temps ou célébration<select name="scope">
            <option value="all">Tous les contextes</option><option value="season:advent">Avent</option><option value="season:christmas">Noël</option><option value="season:ordinary">Temps ordinaire</option><option value="season:lent">Carême</option><option value="season:triduum">Triduum pascal</option><option value="season:easter">Temps pascal</option>
            <option value="celebration:nativite-du-seigneur">Noël</option><option value="celebration:rameaux">Rameaux</option><option value="celebration:jeudi-saint">Jeudi saint</option><option value="celebration:vendredi-saint">Vendredi saint</option><option value="celebration:samedi-saint">Veillée pascale</option><option value="celebration:paques">Pâques</option><option value="celebration:ascension">Ascension</option><option value="celebration:pentecote">Pentecôte</option><option value="celebration:tous-les-saints">Toussaint</option>
          </select></label>
        </div>
        <div class="form-row">
          <label>Célébration dédiée<select name="celebration_id"><option value="">Aucune</option>${celebrations.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.title)} · ${escapeHtml(formatFrenchDate(item.celebration_date))}</option>`).join('')}</select></label>
          <label>Catégorie ciblée<select name="category_id"><option value="">Toutes</option>${categories.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}</select></label>
          <label>Chant ciblé<select name="song_id"><option value="">Tous</option>${songs.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.title)}</option>`).join('')}</select></label>
          <label>Valide à partir du<input name="applies_from" type="date"></label>
          <label>Valide jusqu’au<input name="applies_to" type="date"></label>
        </div>
        <label>Motif<textarea name="reason" maxlength="2000" required></textarea></label>
        <label>Référence ou source officielle<input name="source_reference" maxlength="500"></label>
        <label class="checkbox-label"><input type="checkbox" name="pastoral_validated"> Validation pastorale obtenue</label>
        <div class="toolbar"><button id="save-rule" type="submit">Enregistrer en brouillon</button><button id="cancel-rule-edit" class="secondary" type="button" hidden>Annuler la modification</button></div>
      </form>
      <div id="rule-admin-list"></div>
    </section>
    <section class="card admin-section" id="admin-security" hidden>
      <h2>Sécurité et sauvegardes</h2>
      <p class="muted">La sauvegarde télécharge la base de données et les fichiers persistants dans une archive contrôlée.</p>
      <div class="toolbar"><button id="backup">${icon('download')} Télécharger une sauvegarde</button><button id="logout" class="secondary">${icon('admin')} Se déconnecter</button></div>
      <hr>
      <h3>Modifier le mot de passe administrateur</h3>
      <form id="password-form" class="admin-form" data-password-route="/api/admin/password">
        <label>Mot de passe administrateur actuel<input type="password" name="current_password" autocomplete="current-password" required></label>
        <label>Nouveau mot de passe (12 caractères minimum)<div class="password-field"><input type="password" id="new-admin-password" name="password" minlength="12" autocomplete="new-password" required><button type="button" class="icon-button" data-password-toggle="new-admin-password" aria-label="Afficher le mot de passe" aria-pressed="false" title="Afficher le mot de passe">${icon('eye')}</button></div></label><div class="toolbar"><button type="submit">Modifier le mot de passe administrateur</button></div></form>
      <h3>Modifier le mot de passe du site</h3>
      <form id="site-password-form" class="admin-form" data-password-route="/api/admin/site-password">
        <label>Mot de passe administrateur actuel<input type="password" name="current_password" autocomplete="current-password" required></label>
        <label>Nouveau mot de passe du site<input type="password" name="password" minlength="8" autocomplete="new-password" required></label>
        <div class="toolbar"><button type="submit">Modifier le mot de passe du site</button></div>
      </form>
    </section>
  `;
  const adminSections = {
    library: '#admin-library',
    categories: '#admin-categories',
    rules: '#admin-rules',
    security: '#admin-security'
  };
  if (!Object.hasOwn(adminSections, adminSection)) adminSection = 'library';
  const showAdminSection = section => {
    adminSection = section;
    document.querySelectorAll('.admin-section').forEach(node => {
      node.hidden = node.id !== adminSections[section].slice(1);
    });
    document.querySelectorAll('[data-admin-section]').forEach(button => {
      button.classList.toggle('active', button.dataset.adminSection === section);
      button.setAttribute('aria-current', button.dataset.adminSection === section ? 'page' : 'false');
    });
  };
  document.querySelectorAll('[data-admin-section]').forEach(button => button.addEventListener('click', () => {
    showAdminSection(button.dataset.adminSection);
    document.querySelector(adminSections[adminSection]).scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  showAdminSection(adminSection);
  document.querySelector('#song-admin-list').innerHTML = songs.length
    ? `<div class="table-wrap"><table class="table"><thead><tr><th>Chant</th><th>Catégorie</th><th>Partition</th><th>Lien YouTube</th><th>Paroles</th><th>Statut</th><th>Actions</th></tr></thead><tbody>${songs.map(song => `<tr data-song-search="${escapeHtml([song.title, song.author, song.category_name].filter(Boolean).join(' '))}">
      <td>${escapeHtml(song.title)}<br><span class="muted">${escapeHtml(song.author || 'Auteur non renseigné')}</span></td>
      <td>${escapeHtml(song.category_name)}</td>
      <td>${resourceStatus(song.has_partition, song.has_local_partition ? 'PDF local disponible' : 'Lien de partition externe renseigné', 'Partition absente ou illisible')}</td>
      <td>${resourceStatus(youtubeEmbed(song.youtube_url) || youtubeEmbed(song.audio_url), 'Lien YouTube renseigné', 'Lien YouTube absent')}</td>
      <td>${resourceStatus(song.lyrics?.trim(), 'Paroles présentes', 'Paroles absentes')}</td>
      <td>${song.active ? 'Actif' : 'Désactivé'} — ${escapeHtml(song.validation_status || 'draft')}</td>
      <td><div class="toolbar"><button class="secondary" data-edit-song="${escapeHtml(song.id)}">Modifier</button> <button class="secondary" data-toggle-song="${escapeHtml(song.id)}">${song.active ? 'Désactiver' : 'Réactiver'}</button> <button class="danger" data-delete-song="${escapeHtml(song.id)}">Supprimer</button></div></td>
    </tr>`).join('')}</tbody></table></div>`
    : '<p class="empty">Aucun chant enregistré.</p>';
  const filterAdminSongs = () => {
    const query = document.querySelector('#admin-song-search').value.trim().toLocaleLowerCase('fr')
      .normalize('NFD').replace(/\p{Diacritic}/gu, '');
    const rows = [...document.querySelectorAll('[data-song-search]')];
    let visible = 0;
    rows.forEach(row => {
      const text = row.dataset.songSearch.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{Diacritic}/gu, '');
      row.hidden = !text.includes(query);
      if (!row.hidden) visible++;
    });
    document.querySelector('#song-admin-count').textContent = `${visible} ${visible === 1 ? 'chant affiché' : 'chants affichés'}`;
  };
  document.querySelector('#admin-song-search').addEventListener('input', filterAdminSongs);
  filterAdminSongs();
  document.querySelector('#category-admin-list').innerHTML = categories.length
    ? `<div class="table-wrap"><table class="table"><thead><tr><th>Catégorie</th><th>Type</th><th>État</th><th>Actions</th></tr></thead><tbody>${categories.map(category => `<tr>
      <td>${escapeHtml(category.name)}</td><td>${category.kind === 'principal' ? 'Principale' : 'Bonus'}</td><td>${category.active ? 'Active' : 'Désactivée'}</td>
      <td><button class="secondary" data-edit-category="${escapeHtml(category.id)}">Renommer</button> ${category.kind === 'bonus' ? `<button class="secondary" data-toggle-category="${escapeHtml(category.id)}">${category.active ? 'Désactiver' : 'Réactiver'}</button>` : ''}</td>
    </tr>`).join('')}</tbody></table></div>`
    : '<p class="empty">Aucune catégorie.</p>';
  document.querySelector('#logout').addEventListener('click', async () => {
    try { await api('/api/admin/logout', {method:'POST'}); await adminPage(); }
    catch (error) { toast(error.data?.error || 'Déconnexion impossible.'); }
  });
  document.querySelector('#backup').addEventListener('click', () => { location.href = '/api/maintenance/backup'; });
  document.querySelectorAll('[data-password-route]').forEach(form => form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    try {
      await api(form.dataset.passwordRoute, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form)))
      });
      if (form.id === 'site-password-form') showSiteLogin();
      else await adminPage();
      toast('Mot de passe modifié. Reconnectez-vous.');
    } catch (error) { toast(error.data?.error || 'Modification impossible.'); }
    finally { button.disabled = false; }
  }));
  const songForm = document.querySelector('#song-form');
  const songErrors = document.querySelector('#song-form-errors');
  const songFields = [
    [songForm.elements.title, 'Saisissez un titre.'],
    [songForm.elements.category_id, 'Choisissez une catégorie.'],
    [songForm.elements.pdf, 'Ajoutez une partition PDF.'],
    [songForm.elements.audio_url, 'Saisissez une adresse complète pour le lien audio ou YouTube.'],
    [songForm.elements.lyrics_source_url, 'Saisissez une adresse complète pour la source des paroles.']
  ];
  const validSongField = field => field.validity.valid && (field.name !== 'title' || Boolean(field.value.trim()));
  const showSongErrors = fields => {
    songErrors.textContent = fields.map(([, message]) => message).join(' ');
    songErrors.hidden = fields.length === 0;
  };
  songForm.addEventListener('input', event => {
    if (event.target.name === 'lyrics' && !event.target.value.trim()) {
      songForm.elements.lyrics_source_url.value = '';
      delete songForm.dataset.lyricsFromSearch;
    }
  });
  const clearSongError = ({ target }) => {
    if (!target.matches('[aria-invalid]') || !validSongField(target)) return;
    target.removeAttribute('aria-invalid');
    target.removeAttribute('aria-describedby');
    showSongErrors(songFields.filter(([field]) => field.hasAttribute('aria-invalid')));
  };
  songForm.addEventListener('input', clearSongError);
  songForm.addEventListener('change', clearSongError);
  songForm.addEventListener('submit', async event => {
    event.preventDefault();
    const songId = songForm.elements.editing_id.value;
    const invalid = songFields.filter(([field]) => !validSongField(field));
    for (const [field] of songFields) {
      if (validSongField(field)) {
        field.removeAttribute('aria-invalid');
        field.removeAttribute('aria-describedby');
      } else {
        field.setAttribute('aria-invalid', 'true');
        field.setAttribute('aria-describedby', 'song-form-errors');
      }
    }
    showSongErrors(invalid);
    if (invalid.length) {
      invalid[0][0].focus();
      return;
    }

    const data = new FormData(songForm);
    data.delete('secli_reference');
    const original = songs.find(item => item.id === songId);
    if (original && songForm.elements.lyrics.value === (original.lyrics || '')) {
      data.delete('lyrics');
      if (songForm.elements.lyrics_source_url.value === (original.lyrics_source_url || '')) data.delete('lyrics_source_url');
    } else if (songForm.dataset.lyricsFromSearch) {
      data.set('lyrics_from_search', 'true');
    }
    data.set('liturgical_tags', JSON.stringify([...songForm.querySelectorAll('[data-liturgical-tag]:checked')].map(input => input.dataset.liturgicalTag)));
    if (!songForm.elements.pdf.files.length) data.delete('pdf');
    const submit = document.querySelector('#save-song');
    submit.disabled = true;
    try {
      await api(songId ? `/api/songs/${songId}` : '/api/songs', {
        method: songId ? 'PATCH' : 'POST',
        body: data
      });
      toast(songId ? 'Chant modifié.' : 'Chant ajouté.');
      await adminPage();
    } catch (error) {
      toast(error.data?.error || 'Enregistrement du chant impossible.');
    } finally {
      submit.disabled = false;
    }
  });
  document.querySelector('#cancel-song-edit').addEventListener('click', () => adminPage());
  document.querySelector('#search-song-reference').addEventListener('click', async event => {
    const searchButton = event.currentTarget;
    const form = document.querySelector('#song-form');
    const title = form.elements.title.value.trim();
    const author = form.elements.author.value.trim();
    const secliReference = form.elements.secli_reference.value.trim();
    const editingId = form.elements.editing_id.value;
    const results = document.querySelector('#song-reference-results');
    if (title.length < 2) {
      results.innerHTML = '<p class="warning">Saisissez un titre avant de lancer la recherche.</p>';
      form.elements.title.focus();
      return;
    }
    searchButton.disabled = true;
    results.innerHTML = '<p class="muted">Recherche des informations et des paroles…</p>';
    try {
      const params = new URLSearchParams({ title, author, secli_reference: secliReference, song_id: editingId });
      const payload = await api(`/api/admin/song-reference-search?${params}`);
      if (form.elements.editing_id.value !== editingId) return;
      const criteriaChanged = () => form.elements.title.value.trim() !== title || form.elements.author.value.trim() !== author ||
        form.elements.secli_reference.value.trim() !== secliReference;
      if (criteriaChanged()) {
        results.textContent = 'Les critères ont changé. Relancez la recherche.';
        return;
      }

      const proposal = payload.proposal;
      const video = safeHttpUrl(proposal.video?.url);
      const searchUrl = safeHttpUrl(payload.youtubeSearchUrl);
      const lyricsSource = safeHttpUrl(proposal.lyricsSourceUrl);
      const authorSource = safeHttpUrl(proposal.authorSourceUrl);
      const authorAvailable = Boolean(proposal.author && proposal.author !== form.elements.author.value.trim());
      const videoAvailable = Boolean(video && video !== form.elements.audio_url.value.trim());
      const lyricsAvailable = Boolean(proposal.lyrics && !form.elements.lyrics.value.trim());
      const sourceAvailable = Boolean(lyricsSource && !form.elements.lyrics_source_url.value.trim() &&
        proposal.lyrics?.trim() === form.elements.lyrics.value.trim());
      const unavailable = payload.providerErrors.map(error => escapeHtml(error.provider)).join(', ');
      results.innerHTML = `
        <section class="reference-proposal" aria-label="Informations trouvées">
          ${payload.versionConflict ? '<p class="notice">Plusieurs versions ont des auteurs différents. Vérifiez la source ou précisez l’auteur et relancez la recherche.</p>' : ''}
          <dl>
            <dt>Auteur</dt>
            <dd>${escapeHtml(proposal.author || 'Aucun auteur correspondant trouvé.')}
              ${authorSource ? ` · <a href="${escapeHtml(authorSource)}" target="_blank" rel="noopener noreferrer">Voir la fiche source</a>` : ''}
            </dd>
            <dt>Vidéo YouTube</dt>
            <dd>${video ? `<a href="${escapeHtml(video)}" target="_blank" rel="noopener noreferrer">${escapeHtml(proposal.video.title || 'Ouvrir la vidéo')}</a>
              <small class="muted">${proposal.video.source === 'youtube-search' ? 'Premier résultat YouTube' : proposal.video.source === 'library' ? 'Lien de la bibliothèque' : 'Lien du catalogue'}</small>`
              : payload.youtubeConfigured ? 'Aucune vidéo proposée.' : 'La recherche automatique YouTube nécessite une clé API.'}
              ${searchUrl ? ` · <a href="${escapeHtml(searchUrl)}" target="_blank" rel="noopener noreferrer">Rechercher sur YouTube</a>` : ''}
            </dd>
            <dt>Paroles</dt>
            <dd>${proposal.lyrics
              ? `${form.elements.lyrics.value.trim() ? '<p>Les paroles déjà saisies seront conservées.</p>' : ''}
                <details><summary>Lire les paroles proposées</summary><pre>${escapeHtml(proposal.lyrics)}</pre></details>`
              : payload.lyricsProvidersConfigured ? 'Aucun texte correspondant trouvé.' : 'Aucun texte dans la bibliothèque. Activez un catalogue de paroles autorisé pour étendre la recherche.'}
              ${lyricsSource ? `<a href="${escapeHtml(lyricsSource)}" target="_blank" rel="noopener noreferrer">Ouvrir la source des paroles</a>` : ''}
            </dd>
          </dl>
          ${unavailable ? `<p class="muted">Sources momentanément indisponibles · ${unavailable}.</p>` : ''}
          ${authorAvailable || videoAvailable || lyricsAvailable || sourceAvailable
            ? '<button type="button" class="secondary" data-apply-reference>Ajouter ces informations</button>' : ''}
          <p id="reference-feedback" role="status"></p>
        </section>`;
      results.querySelector('[data-apply-reference]')?.addEventListener('click', event => {
        const feedback = results.querySelector('#reference-feedback');
        if (form.elements.editing_id.value !== editingId || criteriaChanged()) {
          feedback.textContent = 'Les critères ont changé. Relancez la recherche.';
          return;
        }
        if (proposal.author) form.elements.author.value = proposal.author;
        if (video) form.elements.audio_url.value = video;
        if (proposal.lyrics && !form.elements.lyrics.value.trim()) {
          form.elements.lyrics.value = proposal.lyrics;
          form.elements.lyrics_source_url.value = lyricsSource;
          form.dataset.lyricsFromSearch = 'true';
        } else if (lyricsSource && !form.elements.lyrics_source_url.value.trim() &&
          proposal.lyrics?.trim() === form.elements.lyrics.value.trim()) {
          form.elements.lyrics_source_url.value = lyricsSource;
        }
        event.currentTarget.disabled = true;
        feedback.textContent = 'Formulaire mis à jour. Enregistrez le chant pour appliquer la modification.';
      });
    } catch (error) {
      if (form.elements.editing_id.value === editingId) {
        results.innerHTML = `<p class="warning">${escapeHtml(error.data?.error || 'Recherche indisponible. Vous pouvez saisir les informations manuellement.')}</p>`;
      }
    } finally {
      searchButton.disabled = false;
    }
  });
  document.querySelectorAll('[data-edit-song]').forEach(button => button.addEventListener('click', () => {
    const song = songs.find(item => item.id === button.dataset.editSong);
    if (!song) return;
    const form = document.querySelector('#song-form');
    form.elements.editing_id.value = song.id;
    form.elements.title.value = song.title;
    form.elements.category_id.querySelectorAll('[data-inactive]').forEach(option => option.remove());
    if (!activeCategories.some(category => category.id === song.category_id)) {
      const old = categories.find(category => category.id === song.category_id);
      const option = new Option(`${old?.name || song.category_name} (inactive)`, song.category_id);
      option.dataset.inactive = 'true';
      form.elements.category_id.add(option);
    }
    form.elements.category_id.value = song.category_id;
    form.elements.author.value = song.author || '';
    form.elements.secli_reference.value = song.secli_reference || '';
    form.elements.audio_url.value = song.audio_url || song.youtube_url || '';
    form.elements.lyrics.value = song.lyrics || '';
    delete form.dataset.lyricsFromSearch;
    form.elements.lyrics_source_url.value = song.lyrics_source_url || '';
    form.elements.pdf.value = '';
    document.querySelector('#song-reference-results').replaceChildren();
    const selectedTags = new Set(getLiturgicalTagIds(song.liturgical_tags));
    form.querySelectorAll('[data-liturgical-tag]').forEach(input => {
      input.checked = selectedTags.has(input.dataset.liturgicalTag);
    });
    form.elements.pdf.required = false;
    document.querySelector('#pdf-label').textContent = song.has_partition ? 'Remplacer la partition PDF (facultatif)' : 'Ajouter une partition PDF';
    const currentPdf = document.querySelector('#current-pdf');
    currentPdf.hidden = false;
    const pdfLink = `/api/songs/${encodeURIComponent(song.id)}/pdf`;
    currentPdf.innerHTML = song.has_local_partition
      ? `Partition associée · <a href="${pdfLink}" target="_blank" rel="noopener">Ouvrir la partition actuelle</a>`
      : song.has_partition
        ? `Aucun PDF local · <a href="${pdfLink}" target="_blank" rel="noopener">Consulter la source externe</a>`
        : 'Aucune partition disponible pour ce chant.';
    document.querySelector('#song-form-title').textContent = `Modifier : ${song.title}`;
    document.querySelector('#save-song').textContent = 'Enregistrer les modifications';
    document.querySelector('#cancel-song-edit').hidden = false;
    for (const [field] of songFields) {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
    showSongErrors([]);
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  document.querySelectorAll('[data-toggle-song]').forEach(button => button.addEventListener('click', async () => {
    const song = songs.find(item => item.id === button.dataset.toggleSong);
    if (!song) return;
    const active = song.active !== 1;
    if (!active && !await confirmAction(`Désactiver « ${song.title} » ?`, { title: 'Désactiver le chant', destructive: true })) return;
    try {
      await api(`/api/songs/${song.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active })
      });
      await adminPage();
    } catch (error) { toast(error.data?.error || 'Modification impossible.'); }
  }));
  document.querySelectorAll('[data-delete-song]').forEach(button => button.addEventListener('click', async () => {
    const song = songs.find(item => item.id === button.dataset.deleteSong);
    if (!song) return;
    if (!await confirmAction(`Supprimer définitivement « ${song.title} » ?`, { title: 'Supprimer le chant', destructive: true })) return;
    try {
      await api(`/api/songs/${song.id}`, { method: 'DELETE' });
      toast('Chant supprimé.');
      await adminPage();
    } catch (error) {
      if (error.status === 409 && await confirmAction(`Ce chant est utilisé dans ${error.data.preparationCount} préparation(s). Supprimer ses références tout en conservant les préparations ?`, { title: 'Confirmer la suppression liée', destructive: true })) {
        try {
          await api(`/api/songs/${song.id}?force=1`, { method: 'DELETE' });
          toast('Chant supprimé; les préparations ont été conservées.');
          await adminPage();
        } catch (secondError) { toast(secondError.data?.error || 'Suppression impossible.'); }
      } else {
        toast(error.data?.error || 'Suppression impossible.');
      }
    }
  }));
  document.querySelector('#category-form').addEventListener('submit', async event => {
    event.preventDefault();
    const name = event.currentTarget.elements.name.value.trim();
    try {
      await api('/api/categories', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name, kind:'bonus'})});
      toast('Catégorie ajoutée.');
      await adminPage();
    } catch (error) { toast(error.data?.error || 'Ajout impossible.'); }
  });
  document.querySelectorAll('[data-edit-category]').forEach(button => button.addEventListener('click', async () => {
    const category = categories.find(item => item.id === button.dataset.editCategory);
    const name = await promptAction(`Nom de la catégorie « ${category.name} » :`, category.name, { title: 'Renommer la catégorie', inputLabel: 'Nom de la catégorie' });
    if (name == null || name.trim() === category.name) return;
    try {
      await api(`/api/categories/${category.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() })
      });
      toast('Catégorie renommée. Les préparations existantes conservent leurs références.');
      await adminPage();
    } catch (error) { toast(error.data?.error || 'Modification impossible.'); }
  }));
  document.querySelectorAll('[data-toggle-category]').forEach(button => button.addEventListener('click', async () => {
    const category = categories.find(item => item.id === button.dataset.toggleCategory);
    const active = category.active !== 1;
    if (!active && !await confirmAction(`Désactiver « ${category.name} » ? Les références existantes sont conservées.`, { title: 'Désactiver la catégorie', destructive: true })) return;
    try {
      await api(`/api/categories/${category.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active })
      });
      await adminPage();
    } catch (error) { toast(error.data?.error || 'Modification impossible.'); }
  }));
  document.querySelector('#rule-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form).entries());
    const ruleId = payload.rule_id;
    delete payload.rule_id;
    payload.pastoral_validated = form.elements.pastoral_validated.checked;
    for (const key of ['category_id', 'song_id', 'celebration_id', 'applies_from', 'applies_to']) {
      payload[key] = payload[key] || null;
    }
    try {
      await api(ruleId ? `/api/rules/${ruleId}` : '/api/rules', {
        method: ruleId ? 'PATCH' : 'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(ruleId ? payload : Object.fromEntries(Object.entries(payload).filter(([, value]) => value !== null)))
      });
      toast(ruleId ? 'Règle modifiée.' : 'Règle enregistrée en brouillon ; elle n’est pas encore appliquée.');
      await adminPage();
    } catch (error) { toast(error.data?.error || 'Enregistrement impossible.'); }
  });
  document.querySelector('#cancel-rule-edit').addEventListener('click', () => adminPage());
  document.querySelector('#rule-admin-list').innerHTML = adminRules.length
    ? `<div class="table-wrap"><table class="table"><thead><tr><th>Règle</th><th>Portée</th><th>État</th><th>Action</th></tr></thead><tbody>${adminRules.map(rule => `<tr><td>${escapeHtml(rule.title)}<br><span class="muted">${rule.nature === 'local' ? 'Locale' : 'Officielle'} · ${rule.rule_kind === 'recommendation' ? 'Recommandation de répertoire' : 'Règle de célébration'} · ${escapeHtml(rule.status)}${rule.reason ? ` — ${escapeHtml(rule.reason)}` : ''}</span></td><td>${escapeHtml(rule.scope || '')}${rule.celebration_id ? '<br>célébration dédiée' : ''}</td><td>${rule.published ? 'Publiée' : 'Brouillon'}</td><td><div class="toolbar"><button class="secondary" data-edit-rule="${escapeHtml(rule.id)}">Modifier</button> <button class="secondary" data-validate-rule="${escapeHtml(rule.id)}" data-published="${rule.published}" data-pastoral-validated="${rule.pastoral_validated}">${rule.published ? 'Désactiver' : 'Publier'}</button></div></td></tr>`).join('')}</tbody></table></div>`
    : '<p class="empty">Aucune règle enregistrée.</p>';
  document.querySelectorAll('[data-edit-rule]').forEach(button => button.addEventListener('click', () => {
    const rule = adminRules.find(item => item.id === button.dataset.editRule);
    const form = document.querySelector('#rule-form');
    form.elements.scope.querySelectorAll('[data-existing]').forEach(option => option.remove());
    const scope = rule.scope || 'all';
    if (![...form.elements.scope.options].some(option => option.value === scope)) {
      const option = new Option(scope, scope);
      option.dataset.existing = 'true';
      form.elements.scope.add(option);
    }
    for (const field of ['title', 'nature', 'rule_kind', 'status', 'reason', 'source_reference',
      'category_id', 'song_id', 'celebration_id', 'applies_from', 'applies_to']) {
      form.elements[field].value = rule[field] || '';
    }
    form.elements.scope.value = scope;
    form.elements.pastoral_validated.checked = Boolean(rule.pastoral_validated);
    form.elements.rule_id.value = rule.id;
    document.querySelector('#save-rule').textContent = 'Enregistrer les modifications';
    document.querySelector('#cancel-rule-edit').hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
  document.querySelectorAll('[data-validate-rule]').forEach(button => button.addEventListener('click', async () => {
    const published = button.dataset.published !== '1';
    try {
      await api(`/api/rules/${button.dataset.validateRule}`, {
        method:'PATCH',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({ published })
      });
      await adminPage();
    } catch (error) { toast(error.data?.error || 'Validation impossible.'); }
  }));
}

try {
  await init();
} catch (error) {
  showSiteLogin();
  document.querySelector('#site-login-error').textContent = error.data?.error || 'Le serveur est momentanément indisponible.';
}
