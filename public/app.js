const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
let timezone = 'Europe/Paris';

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
  selectionTitle: ''
};

async function api(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({ error: 'Réponse invalide du serveur.' }));
  if (!response.ok) throw { status: response.status, data };
  return data;
}

function toast(message) {
  const node = document.querySelector('#toast');
  node.textContent = message;
  node.classList.add('show');
  setTimeout(() => node.classList.remove('show'), 5000);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]));
}

async function init() {
  const config = await api('/api/config');
  timezone = config.timezone || timezone;
  state.date = dateInTimezone();
  state.categories = await api('/api/categories');
  const hash = location.hash.slice(1);
  await route(hash || 'prepare');
}

function setActive(routeName) {
  document.querySelectorAll('.nav a').forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${routeName}`));
  document.querySelector('#menu-toggle').setAttribute('aria-expanded', nav.classList.contains('open'));
}

async function route(name) {
  nav.classList.remove('open');
  const routeName = name.split('/')[0];
  setActive(routeName);
  app.scrollTop = 0;
  try {
    if (routeName === 'prepare') await preparePage(name);
    else if (routeName === 'library') await libraryPage();
    else if (routeName === 'saved') await savedPage();
    else if (routeName === 'guide') await guidePage();
    else if (routeName === 'pedagogy') await pedagogyPage();
    else if (routeName === 'admin') await adminPage();
  } catch (error) {
    app.innerHTML = `<div class="warning">Une erreur est survenue : ${escapeHtml(error.data?.error || error.message || 'Erreur inconnue')}</div>`;
  }
}

window.addEventListener('hashchange', () => route(location.hash.slice(1) || 'prepare'));
document.querySelector('#menu-toggle').addEventListener('click', () => nav.classList.toggle('open'));

async function preparePage(name, preserveState = false) {
  const id = name.split('/')[1];
  if (id && id !== state.preparationId) {
    const row = await api(`/api/preparations/${id}`);
    state.preparationId = row.id;
    state.revision = row.revision;
    state.date = row.mass_date || state.date;
    state.selection = row.selection;
    state.selectionTitle = row.title || '';
    state.celebrationId = row.celebration_id || null;
  } else if (!id && !preserveState) {
    state.preparationId = null;
    state.revision = 1;
    state.selection = [];
    state.selectionTitle = '';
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
  const bonus = state.categories.filter(c => c.kind === 'bonus');
  const incompatibilities = state.categoryEvaluation.flatMap(category => {
    const categoryNotice = category.decision.incompatible
      ? [`${category.name} — ${category.decision.reason || 'règle validée'}`]
      : [];
    const songNotices = category.songs
      .filter(song => song.decision.incompatible)
      .map(song => `${category.name} / ${song.title} — ${song.decision.reason || 'règle validée'}`);
    return [...categoryNotice, ...songNotices];
  });
  app.innerHTML = `
    <h1>Préparer une messe</h1>
    <p class="notice">Les préparations sont communes : toute personne ayant accès au site peut les consulter, modifier ou supprimer. Elles ne contiennent pas de données personnelles.</p>
    <div class="form-row">
      <label>Date de messe<input id="mass-date" type="date" value="${escapeHtml(state.date)}"></label>
      <div><strong>Titre</strong><input id="mass-title" value="${escapeHtml(state.selectionTitle || '')}" placeholder="Ex. Messe du 10 décembre"></div>
      <label>Célébration particulière validée (facultative)
        <select id="celebration-choice"><option value="">Calendrier général</option>${state.celebrations.map(item => `<option value="${escapeHtml(item.id)}" ${item.id === state.celebrationId ? 'selected' : ''}>${escapeHtml(item.title)} — ${escapeHtml(item.kind)}</option>`).join('')}</select>
      </label>
    </div>
    <div class="card">
      <h2>${escapeHtml(state.context.time || 'Contexte indéterminé')}</h2>
      <p><strong>${escapeHtml(state.context.dateType || 'Célébration à confirmer')}</strong> — Année liturgique ${escapeHtml(state.context.liturgicalYear || 'indéterminée')}</p>
      <p>${escapeHtml(state.context.summary)}</p>
      ${state.context.uncertain ? `<div class="warning">${state.context.uncertaintyReasons.map(escapeHtml).join('<br>')}</div>` : ''}
      ${state.context.rulesNote ? `<p class="muted">${escapeHtml(state.context.rulesNote)}</p>` : ''}
      ${incompatibilities.length ? `<div class="warning"><strong>Incompatibilités écartées :</strong><ul>${incompatibilities.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div>` : ''}
    </div>
    <div class="toolbar">
      <button id="save-preparation">Enregistrer</button>
      <button id="export-preparation" class="secondary">Exporter en ZIP</button>
    </div>
    <div id="save-conflict"></div>
    <h2>Catégories principales</h2>
    <div id="principal-sections">${principal.map(categoryCard).join('')}</div>
    <h2>Catégories bonus</h2>
    <div id="bonus-sections">${bonus.map(categoryCard).join('')}</div>
    <h2>Récapitulatif</h2>
    <div id="summary"></div>
  `;
  document.querySelector('#mass-date').addEventListener('change', async event => {
    state.date = event.target.value;
    state.celebrationId = null;
    await preparePage(state.preparationId ? `prepare/${state.preparationId}` : 'prepare', true);
  });
  document.querySelector('#celebration-choice').addEventListener('change', async event => {
    state.celebrationId = event.target.value || null;
    await preparePage(state.preparationId ? `prepare/${state.preparationId}` : 'prepare', true);
  });
  document.querySelector('#save-preparation').addEventListener('click', savePreparation);
  document.querySelector('#export-preparation').addEventListener('click', exportPreparation);
  await loadCategorySongs();
  renderSummary();
  const titleInput = document.querySelector('#mass-title');
  titleInput.addEventListener('input', () => state.selectionTitle = titleInput.value);
}

function categoryCard(category) {
  if (category.decision?.incompatible) return '';
  return `<section class="card category-card" data-category="${escapeHtml(category.id)}">
    <h3>${escapeHtml(category.name)}${category.kind === 'principal' ? ' <span class="muted">(obligatoire)</span>' : ' <span class="muted">(bonus)</span>'}</h3>
    ${category.decision?.status === 'discouraged' ? `<p class="warning">${escapeHtml(category.decision.reason || 'Déconseillé dans ce contexte.')} Le choix reste possible.</p>` : ''}
    ${category.decision?.status === 'recommended' && category.decision.rules.length ? `<p class="notice">${escapeHtml(category.decision.reason || 'Recommandé dans ce contexte.')}</p>` : ''}
    <div class="song-list">Chargement…</div>
  </section>`;
}

async function loadCategorySongs() {
  for (const card of document.querySelectorAll('.category-card')) {
    const categoryId = card.dataset.category;
    const category = state.categoryEvaluation.find(item => item.id === categoryId);
    const songs = (category?.songs || []).filter(song => !song.decision.incompatible);
    if (!songs.length) {
      card.querySelector('.song-list').innerHTML = '<p class="muted">Pas de chants disponibles</p>';
      continue;
    }
    card.querySelector('.song-list').innerHTML = songs.map(song => {
      const entryId = state.selection.find(item => item.category_id === 'chant-entree')?.song_id;
      const entrySong = state.categoryEvaluation.flatMap(item => item.songs)
        .find(item => item.id === entryId);
      const alreadyEntry = categoryId === 'envoi' && entrySong &&
        (song.id === entrySong.id || (entrySong.source_identity && song.source_identity === entrySong.source_identity));
      const discouraged = song.decision.status === 'discouraged';
      return `<div class="song-row ${alreadyEntry ? 'selected-entry' : ''} ${discouraged ? 'discouraged' : ''}">
        <div><strong>${escapeHtml(song.title)}</strong>${discouraged ? `<br><span class="muted">${escapeHtml(song.decision.reason || 'Déconseillé — choix possible.')}</span>` : ''}<br><span class="muted">${escapeHtml(song.author || 'Auteur inconnu')}</span></div>
        <div class="toolbar"><button class="secondary" data-song-detail="${escapeHtml(song.id)}">Fiche, audio et partition</button><button ${alreadyEntry ? 'disabled' : ''} data-song="${escapeHtml(song.id)}" data-category="${escapeHtml(categoryId)}">${alreadyEntry ? 'Déjà sélectionné' : 'Choisir'}</button></div>
      </div>`;
    }).join('');
  }
  document.querySelectorAll('[data-song][data-category]').forEach(button => button.addEventListener('click', () => {
    const songId = button.dataset.song;
    const categoryId = button.dataset.category;
    const entryId = state.selection.find(item => item.category_id === 'chant-entree')?.song_id;
    const selectedSong = state.categoryEvaluation.flatMap(item => item.songs)
      .find(item => item.id === songId);
    const entrySong = state.categoryEvaluation.flatMap(item => item.songs)
      .find(item => item.id === entryId);
    if (categoryId === 'envoi' && entrySong && selectedSong &&
        (entrySong.id === selectedSong.id ||
          (entrySong.source_identity && entrySong.source_identity === selectedSong.source_identity))) return;
    const existing = state.selection.findIndex(item => item.category_id === categoryId);
    const item = { song_id: songId, category_id: categoryId };
    if (existing >= 0) state.selection[existing] = item;
    else state.selection.push(item);
    renderSummary();
    loadCategorySongs();
  }));
  document.querySelectorAll('[data-song-detail]').forEach(button =>
    button.addEventListener('click', () => songDetail(button.dataset.songDetail)));
}

function renderSummary() {
  const node = document.querySelector('#summary');
  if (!node) return;
  const missingRequired = state.categories
    .filter(category => category.kind === 'principal' && !category.decision?.incompatible)
    .filter(category => !state.selection.some(item => item.category_id === category.id))
    .map(category => category.name);
  const warnings = missingRequired.length
    ? `<div class="warning"><strong>Catégories obligatoires sans chant (export autorisé) :</strong> ${missingRequired.map(escapeHtml).join(', ')}</div>`
    : '';
  if (!state.selection.length) {
    node.innerHTML = `${warnings}<p class="empty">Aucun chant sélectionné.</p>`;
    return;
  }
  node.innerHTML = `${warnings}<ul class="summary-list">${state.selection.map((item, index) => {
    const category = state.categories.find(c => c.id === item.category_id);
    return `<li class="summary-item" draggable="true" data-index="${index}">
      <span>≡</span><div><strong>${escapeHtml(category?.name || item.category_id)}</strong><br><span class="muted" data-song-title="${escapeHtml(item.song_id)}">Chargement…</span></div>
      <button class="danger" data-remove="${index}" aria-label="Supprimer">Supprimer</button>
    </li>`;
  }).join('')}</ul>`;
  state.selection.forEach(async item => {
    const song = await api(`/api/songs/${item.song_id}`).catch(() => null);
    if (song) document.querySelectorAll(`[data-song-title="${CSS.escape(item.song_id)}"]`).forEach(el => el.textContent = song.title);
  });
  node.querySelectorAll('[data-remove]').forEach(button => button.addEventListener('click', () => {
    state.selection.splice(Number(button.dataset.remove), 1);
    renderSummary();
  }));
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
    title: document.querySelector('#mass-title')?.value || 'Préparation sans titre',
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
          if (!confirm('Recharger la version du serveur et abandonner les modifications locales ?')) return;
          const current = error.data.server_preparation;
          state.preparationId = current.id;
          state.revision = current.revision;
          state.date = current.mass_date;
          state.selection = current.selection;
          state.selectionTitle = current.title;
          state.celebrationId = current.celebration_id;
          await preparePage(`prepare/${current.id}`, true);
        });
      }
    } else toast(error.data?.error || 'Enregistrement impossible.');
    return false;
  }
}

async function exportPreparation() {
  const saved = await savePreparation();
  if (!saved) return;
  const response = await fetch(`/api/preparations/${state.preparationId}/export`, { method:'POST' });
  if (!response.ok) {
    const data = await response.json();
    toast(data.error || 'Export impossible.');
    if (data.missing_files) toast(`${data.error}\n${data.missing_files.join('\n')}`);
    return;
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `messe-${state.date}.zip`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function libraryPage() {
  const categories = await api('/api/categories');
  app.innerHTML = `
    <h1>Bibliothèque</h1>
    <div class="form-row">
      <label>Recherche<input id="search" type="search" placeholder="Titre, auteur ou compositeur"></label>
      <label>Catégorie<select id="category-filter"><option value="">Toutes les catégories</option>${categories.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}</select></label>
    </div>
    <div id="library-results" class="grid"></div>
  `;
  const refresh = async () => {
    const q = document.querySelector('#search').value;
    const category = document.querySelector('#category-filter').value;
    const songs = await api(`/api/songs?q=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}`);
    const node = document.querySelector('#library-results');
    if (!songs.length) {
      node.innerHTML = '<div class="empty">Aucun chant ne correspond à cette recherche.</div>';
      return;
    }
    node.innerHTML = songs.map(song => `<article class="card">
      <h2>${escapeHtml(song.title)}</h2>
      <p class="muted">${escapeHtml(song.category_name)}<br>${escapeHtml(song.author || 'Auteur inconnu')} — ${escapeHtml(song.composer || 'Compositeur inconnu')}</p>
      <button class="secondary" data-view="${escapeHtml(song.id)}">Voir la partition</button>
    </article>`).join('');
    node.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => songDetail(button.dataset.view)));
  };
  document.querySelector('#search').addEventListener('input', refresh);
  document.querySelector('#category-filter').addEventListener('change', refresh);
  await refresh();
}

async function songDetail(id) {
  const song = await api(`/api/songs/${id}`);
  const audioUrl = safeHttpUrl(song.audio_url || song.youtube_url);
  const embedUrl = audioUrl ? youtubeEmbed(audioUrl) : '';
  app.innerHTML = `
    <a href="#library" class="button secondary">← Bibliothèque</a>
    <h1>${escapeHtml(song.title)}</h1>
    <p>${escapeHtml(song.category_name)} — ${escapeHtml(song.author || 'Auteur inconnu')} — ${escapeHtml(song.composer || 'Compositeur inconnu')}</p>
    ${embedUrl ? `<iframe class="youtube" src="${escapeHtml(embedUrl)}" title="Lecture YouTube" allowfullscreen></iframe>` : ''}
    ${audioUrl ? `<p><a href="${escapeHtml(audioUrl)}" target="_blank" rel="noopener">${embedUrl ? 'Ouvrir sur YouTube' : 'Ouvrir le lien audio'}</a></p>` : '<p class="muted">Aucun lien audio.</p>'}
    ${song.lyrics ? `<h2>Paroles</h2><p>${escapeHtml(song.lyrics).replace(/\n/g, '<br>')}</p>` : '<p class="muted">Paroles absentes.</p>'}
    <h2>Partition PDF</h2>
    <iframe src="/api/songs/${encodeURIComponent(id)}/pdf" title="Partition PDF"></iframe>
  `;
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
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be'].includes(host)) return '';
    let videoId = parsed.searchParams.get('v');
    if (!videoId && ['youtu.be', 'www.youtu.be'].includes(host)) videoId = parsed.pathname.slice(1);
    if (!videoId) videoId = parsed.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1] || null;
    return videoId ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}` : '';
  } catch { return ''; }
}

async function savedPage() {
  const rows = await api('/api/preparations');
  let tab = 'current';
  app.innerHTML = `
    <h1>Préparations enregistrées</h1>
    <p class="notice">Toute personne peut modifier ou supprimer une préparation. Copiez son lien pour la partager.</p>
    <div class="tabs"><button data-tab="current" class="active">En cours</button><button data-tab="previous">Précédentes</button></div>
    <div id="saved-list"></div>
  `;
  function render() {
    const filtered = rows.filter(row => row.section === tab);
    document.querySelector('#saved-list').innerHTML = filtered.length ? `<table class="table"><thead><tr><th>Titre</th><th>Date</th><th>Actions</th></tr></thead><tbody>${filtered.map(row => `<tr>
      <td>${escapeHtml(row.title)}</td><td>${escapeHtml(row.mass_date || 'Non renseignée')}</td>
      <td><a class="button" href="#prepare/${escapeHtml(row.id)}">Ouvrir</a> <button class="secondary" data-copy="${escapeHtml(row.id)}">Copier le lien</button> <button class="danger" data-delete="${escapeHtml(row.id)}">Supprimer</button></td>
    </tr>`).join('')}</tbody></table>` : '<p class="empty">Aucune préparation dans cette catégorie.</p>';
    document.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
      await navigator.clipboard.writeText(`${location.origin}/#prepare/${button.dataset.copy}`);
      toast('Lien copié.');
    }));
    document.querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', async () => {
      if (!confirm('Supprimer définitivement cette préparation ?')) return;
      await api(`/api/preparations/${button.dataset.delete}`, { method:'DELETE' });
      await savedPage();
    }));
  }
  document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => {
    tab = button.dataset.tab;
    document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b === button));
    render();
  }));
  render();
}

async function guidePage() {
  const content = await api('/api/content/guide');
  const rules = await api('/api/rules');
  app.innerHTML = `
    <h1>${escapeHtml(content.title || 'Guide liturgique')}</h1>
    <p>${escapeHtml(content.body)}</p>
    <div class="grid">${rules.filter(r => r.published).map(rule => `<article class="card">
      <h2>${escapeHtml(rule.title)}</h2>
      <p><strong>${rule.nature === 'official' ? 'Règle officielle' : 'Règle locale'}</strong></p>
      <p>Statut : ${rule.status === 'recommended' ? 'Recommandé' : rule.status === 'discouraged' ? 'Déconseillé' : 'Incompatible'}</p>
      <p>${escapeHtml(rule.reason || 'Aucun motif indiqué.')}</p>
    </article>`).join('') || '<p class="empty">Aucune règle publiée.</p>'}</div>
  `;
}

async function pedagogyPage() {
  const content = await api('/api/content/pedagogie');
  app.innerHTML = `<h1>${escapeHtml(content.title)}</h1><p>${escapeHtml(content.body).replace(/\n/g,'<br>')}</p>
    <div class="grid">
      <article class="card"><h2>Avent</h2><p>Temps d’attente de Noël. Le Gloria peut être omis selon les règles validées.</p></article>
      <article class="card"><h2>Carême</h2><p>Temps de pénitence précédant Pâques. Gloria et Alléluia sont normalement absents.</p></article>
      <article class="card"><h2>Temps pascal</h2><p>Temps de joie qui va du dimanche de Pâques à la Pentecôte.</p></article>
      <article class="card"><h2>Temps ordinaire</h2><p>Période du calendrier liturgique hors temps forts et Noël.</p></article>
    </div>`;
}

async function adminPage() {
  let session = await api('/api/admin/session');
  if (!session.authenticated) {
    app.innerHTML = `<h1>Administration</h1>${session.configured
      ? '<p class="notice">Accès réservé à l’administrateur.</p>'
      : '<div class="warning">Aucun compte administrateur n’est configuré. Définissez ADMIN_PASSWORD (12 caractères minimum) dans le fichier .env avant le premier démarrage, puis redémarrez l’application.</div>'}
      <form id="login-form" class="card" style="max-width:420px">
      <label>Mot de passe<input type="password" id="admin-password" required></label>
      <div class="toolbar"><button type="submit">Se connecter</button></div>
    </form>`;
    document.querySelector('#login-form').addEventListener('submit', async event => {
      event.preventDefault();
      try {
        await api('/api/admin/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ password: document.querySelector('#admin-password').value }) });
        await adminPage();
      } catch (error) { toast(error.data.error || 'Connexion refusée.'); }
    });
    return;
  }
  const categories = await api('/api/admin/categories');
  const [adminRules, adminCelebrations, songs] = await Promise.all([
    api('/api/admin/rules'),
    api('/api/admin/celebrations'),
    api('/api/admin/songs')
  ]);
  const activeCategories = categories.filter(category => category.active);
  app.innerHTML = `
    <h1>Administration</h1><div class="toolbar"><button id="logout" class="secondary">Se déconnecter</button><button id="backup">Télécharger une sauvegarde</button></div>
    <div class="grid">
      <section class="card"><h2>Modifier le mot de passe administrateur</h2><form id="password-form"><label>Nouveau mot de passe (12 caractères minimum)<input type="password" name="password" minlength="12" required></label><div class="toolbar"><button type="submit">Modifier</button></div></form></section>
      <section class="card"><h2 id="song-form-title">Ajouter un chant</h2><form id="song-form">
        <input type="hidden" name="editing_id">
        <div class="form-row"><label>Titre*<input name="title" required></label><label>Catégorie*<select name="category_id">${activeCategories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('')}</select></label></div>
        <div class="form-row"><label>Auteur<input name="author"></label><label>Compositeur<input name="composer"></label></div>
        <div class="form-row"><label>Lien audio ou YouTube<input name="audio_url" type="url"></label><label>Partition PDF<input name="pdf" type="file" accept="application/pdf" required><span id="pdf-required-hint" class="muted">Requise pour créer ; facultative si une partition existe déjà.</span></label></div>
        <label>Paroles<textarea name="lyrics"></textarea></label>
        <div class="toolbar"><button id="save-song" type="submit">Ajouter</button><button id="cancel-song-edit" class="secondary" type="button" hidden>Annuler la modification</button></div>
      </form></section>
      <section class="card"><h2>Ajouter une catégorie bonus</h2><form id="category-form"><label>Nom<input name="name" required></label><div class="toolbar"><button type="submit">Ajouter</button></div></form></section>
    </div>
    <section class="card"><h2>Bibliothèque administrable</h2><p class="muted">Les chants sans partition restent dans la base et peuvent être complétés ici ; ils ne sont pas publiés dans la bibliothèque publique.</p><div id="song-admin-list"></div></section>
    <section class="card"><h2>Catégories</h2><p class="muted">Renommer une catégorie conserve ses références dans les préparations existantes. Désactiver ne supprime aucune donnée.</p><div id="category-admin-list"></div></section>
    <section class="card">
      <h2>Célébrations particulières</h2>
      <p class="muted">Une célébration créée reste inactive jusqu’à sa validation explicite. Elle est traitée séparément du temps liturgique général.</p>
      <form id="celebration-form">
        <div class="form-row">
          <label>Date<input name="celebration_date" type="date" required></label>
          <label>Intitulé<input name="title" maxlength="200" required></label>
          <label>Type<select name="kind"><option value="exception">Célébration exceptionnelle</option><option value="feast">Fête</option><option value="solemnity">Solennité</option></select></label>
          <label>Nature<select name="nature"><option value="local">Locale</option><option value="official">Officielle</option></select></label>
        </div>
        <label>Notes / référence<textarea name="notes"></textarea></label>
        <div class="toolbar"><button type="submit">Enregistrer en brouillon</button></div>
      </form>
      <div id="celebration-admin-list"></div>
    </section>
    <section class="card">
      <h2>Règles liturgiques</h2>
      <p class="muted">Seules les règles publiées sont appliquées. La publication vaut validation par l’administrateur. Une règle de célébration remplace les règles saisonnières générales.</p>
      <form id="rule-form">
        <input type="hidden" name="rule_id">
        <div class="form-row">
          <label>Titre<input name="title" maxlength="200" required></label>
          <label>Nature<select name="nature"><option value="official">Officielle</option><option value="local">Locale</option></select></label>
          <label>Statut<select name="status"><option value="recommended">Recommandé</option><option value="discouraged">Déconseillé</option><option value="incompatible">Incompatible</option></select></label>
          <label>Temps général<select name="scope"><option value="all">Tous les contextes</option><option value="season:advent">Avent</option><option value="season:christmas">Noël</option><option value="season:ordinary">Temps ordinaire</option><option value="season:lent">Carême</option><option value="season:triduum">Triduum</option><option value="season:easter">Temps pascal</select></label>
        </div>
        <div class="form-row">
          <label>Catégorie ciblée<select name="category_id"><option value="">Toutes</option>${activeCategories.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}</select></label>
          <label>Chant ciblé<select name="song_id"><option value="">Tous</option>${songs.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.title)}</option>`).join('')}</select></label>
          <label>Célébration particulière<select name="celebration_id"><option value="">Aucune</option>${adminCelebrations.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.celebration_date)} — ${escapeHtml(c.title)}</option>`).join('')}</select></label>
          <label>Valide à partir du<input name="applies_from" type="date"></label>
          <label>Valide jusqu’au<input name="applies_to" type="date"></label>
        </div>
        <label>Motif<textarea name="reason" maxlength="2000" required></textarea></label>
        <label>Référence / source<input name="source_reference" maxlength="500"></label>
        <div class="toolbar"><button id="save-rule" type="submit">Enregistrer en brouillon</button><button id="cancel-rule-edit" class="secondary" type="button" hidden>Annuler la modification</button></div>
      </form>
      <div id="rule-admin-list"></div>
    </section>
    <section class="card"><h2>Contenus éditoriaux</h2>
      <div class="form-row"><label>Titre du guide<input id="guide-title"></label></div><label>Texte du guide<textarea id="guide-body"></textarea></label>
      <div class="toolbar"><button id="save-guide">Enregistrer le guide</button></div>
      <div class="form-row"><label>Titre pédagogique<input id="pedagogy-title"></label></div><label>Contenu pédagogique<textarea id="pedagogy-body"></textarea></label>
      <div class="toolbar"><button id="save-pedagogy">Enregistrer la page pédagogique</button></div>
    </section>
  `;
  document.querySelector('#song-admin-list').innerHTML = songs.length
    ? `<table class="table"><thead><tr><th>Chant</th><th>Catégorie</th><th>Partition</th><th>Statut</th><th>Actions</th></tr></thead><tbody>${songs.map(song => `<tr>
      <td>${escapeHtml(song.title)}<br><span class="muted">${escapeHtml(song.author || 'Auteur inconnu')} — ${escapeHtml(song.composer || 'Compositeur inconnu')}</span></td>
      <td>${escapeHtml(song.category_name)}</td><td>${song.has_partition ? 'Présente' : 'Absente ou illisible — à compléter'}</td>
      <td>${song.active ? 'Actif' : 'Désactivé'} — ${escapeHtml(song.validation_status || 'draft')}</td>
      <td><button class="secondary" data-edit-song="${escapeHtml(song.id)}">Modifier</button> <button class="secondary" data-toggle-song="${escapeHtml(song.id)}">${song.active ? 'Désactiver' : 'Réactiver'}</button></td>
    </tr>`).join('')}</tbody></table>`
    : '<p class="empty">Aucun chant enregistré.</p>';
  document.querySelector('#category-admin-list').innerHTML = categories.length
    ? `<table class="table"><thead><tr><th>Catégorie</th><th>Type</th><th>État</th><th>Actions</th></tr></thead><tbody>${categories.map(category => `<tr>
      <td>${escapeHtml(category.name)}</td><td>${category.kind === 'principal' ? 'Principale' : 'Bonus'}</td><td>${category.active ? 'Active' : 'Désactivée'}</td>
      <td><button class="secondary" data-edit-category="${escapeHtml(category.id)}">Renommer</button> ${category.kind === 'bonus' ? `<button class="secondary" data-toggle-category="${escapeHtml(category.id)}">${category.active ? 'Désactiver' : 'Réactiver'}</button>` : ''}</td>
    </tr>`).join('')}</tbody></table>`
    : '<p class="empty">Aucune catégorie.</p>';
  document.querySelector('#logout').addEventListener('click', async () => {
    try { await api('/api/admin/logout', {method:'POST'}); await adminPage(); }
    catch (error) { toast(error.data?.error || 'Déconnexion impossible.'); }
  });
  document.querySelector('#backup').addEventListener('click', () => { location.href = '/api/maintenance/backup'; });
  document.querySelector('#password-form').addEventListener('submit', async event => {
    event.preventDefault();
    try {
      await api('/api/admin/password', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({password:event.currentTarget.elements.password.value}) });
      event.currentTarget.reset();
      toast('Mot de passe modifié. Reconnectez-vous avec le nouveau mot de passe.');
      await adminPage();
    } catch (error) { toast(error.data.error || 'Modification impossible.'); }
  });
  document.querySelector('#song-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const songId = form.elements.editing_id.value;
    const data = new FormData(form);
    if (!form.elements.pdf.files.length) data.delete('pdf');
    try {
      await api(songId ? `/api/songs/${songId}` : '/api/songs', {
        method: songId ? 'PATCH' : 'POST',
        body: data
      });
      toast(songId ? 'Chant modifié.' : 'Chant ajouté.');
      await adminPage();
    } catch (error) { toast(error.data?.error || 'Enregistrement du chant impossible.'); }
  });
  document.querySelector('#cancel-song-edit').addEventListener('click', () => adminPage());
  document.querySelectorAll('[data-edit-song]').forEach(button => button.addEventListener('click', () => {
    const song = songs.find(item => item.id === button.dataset.editSong);
    if (!song) return;
    const form = document.querySelector('#song-form');
    form.elements.editing_id.value = song.id;
    form.elements.title.value = song.title;
    form.elements.category_id.value = song.category_id;
    form.elements.author.value = song.author || '';
    form.elements.composer.value = song.composer || '';
    form.elements.audio_url.value = song.audio_url || song.youtube_url || '';
    form.elements.lyrics.value = song.lyrics || '';
    form.elements.pdf.required = false;
    document.querySelector('#song-form-title').textContent = `Modifier : ${song.title}`;
    document.querySelector('#save-song').textContent = 'Enregistrer les modifications';
    document.querySelector('#cancel-song-edit').hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
  document.querySelectorAll('[data-toggle-song]').forEach(button => button.addEventListener('click', async () => {
    const song = songs.find(item => item.id === button.dataset.toggleSong);
    if (!song) return;
    const active = song.active !== 1;
    if (!active && !confirm(`Désactiver « ${song.title} » ?`)) return;
    try {
      await api(`/api/songs/${song.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active })
      });
      await adminPage();
    } catch (error) { toast(error.data?.error || 'Modification impossible.'); }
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
    const name = prompt(`Nom de la catégorie « ${category.name} » :`, category.name);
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
    if (!active && !confirm(`Désactiver « ${category.name} » ? Les références existantes sont conservées.`)) return;
    try {
      await api(`/api/categories/${category.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active })
      });
      await adminPage();
    } catch (error) { toast(error.data?.error || 'Modification impossible.'); }
  }));
  document.querySelector('#celebration-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form).entries());
    try {
      await api('/api/celebrations', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload) });
      toast('Célébration enregistrée en brouillon ; elle n’est pas encore proposée aux utilisateurs.');
      await adminPage();
    } catch (error) { toast(error.data?.error || 'Enregistrement impossible.'); }
  });
  document.querySelector('#rule-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form).entries());
    const ruleId = payload.rule_id;
    delete payload.rule_id;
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
  document.querySelector('#celebration-admin-list').innerHTML = adminCelebrations.length
    ? `<table class="table"><thead><tr><th>Date</th><th>Célébration</th><th>État</th><th>Action</th></tr></thead><tbody>${adminCelebrations.map(item => `<tr><td>${escapeHtml(item.celebration_date)}</td><td>${escapeHtml(item.title)}<br><span class="muted">${escapeHtml(item.kind)} — ${escapeHtml(item.nature)}</span></td><td>${item.published ? 'Validée / publiée' : 'Brouillon'}</td><td><button class="secondary" data-edit-celebration="${escapeHtml(item.id)}">Modifier</button> <button class="secondary" data-validate-celebration="${escapeHtml(item.id)}" data-published="${item.published}">${item.published ? 'Retirer' : 'Valider et publier'}</button></td></tr>`).join('')}</tbody></table>`
    : '<p class="empty">Aucune célébration particulière enregistrée.</p>';
  document.querySelectorAll('[data-edit-celebration]').forEach(button => button.addEventListener('click', async () => {
    const item = adminCelebrations.find(celebration => celebration.id === button.dataset.editCelebration);
    const title = prompt('Intitulé de la célébration :', item.title);
    if (title == null) return;
    const notes = prompt('Notes ou référence (laisser vide pour effacer) :', item.notes || '');
    if (notes == null) return;
    try {
      await api(`/api/celebrations/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, notes })
      });
      await adminPage();
    } catch (error) { toast(error.data?.error || 'Modification impossible.'); }
  }));
  document.querySelectorAll('[data-validate-celebration]').forEach(button => button.addEventListener('click', async () => {
    const published = button.dataset.published !== '1';
    try {
      await api(`/api/celebrations/${button.dataset.validateCelebration}`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify({published}) });
      await adminPage();
    } catch (error) { toast(error.data?.error || 'Modification impossible.'); }
  }));
  document.querySelector('#rule-admin-list').innerHTML = adminRules.length
    ? `<table class="table"><thead><tr><th>Règle</th><th>Portée</th><th>État</th><th>Action</th></tr></thead><tbody>${adminRules.map(rule => `<tr><td>${escapeHtml(rule.title)}<br><span class="muted">${escapeHtml(rule.nature)} — ${escapeHtml(rule.status)}${rule.reason ? ` — ${escapeHtml(rule.reason)}` : ''}${rule.source_reference ? `<br>Source : ${escapeHtml(rule.source_reference)}` : ''}</span></td><td>${escapeHtml(rule.scope || '')}${rule.celebration_id ? '<br>célébration dédiée' : ''}</td><td>${rule.published ? 'Validée / publiée' : 'Brouillon'}</td><td><button class="secondary" data-edit-rule="${escapeHtml(rule.id)}">Modifier</button> <button class="secondary" data-validate-rule="${escapeHtml(rule.id)}" data-published="${rule.published}">${rule.published ? 'Désactiver' : 'Valider et publier'}</button></td></tr>`).join('')}</tbody></table>`
    : '<p class="empty">Aucune règle enregistrée.</p>';
  document.querySelectorAll('[data-edit-rule]').forEach(button => button.addEventListener('click', () => {
    const rule = adminRules.find(item => item.id === button.dataset.editRule);
    const form = document.querySelector('#rule-form');
    for (const field of ['title', 'nature', 'status', 'scope', 'reason', 'source_reference',
      'category_id', 'song_id', 'celebration_id', 'applies_from', 'applies_to']) {
      form.elements[field].value = rule[field] || '';
    }
    form.elements.rule_id.value = rule.id;
    document.querySelector('#save-rule').textContent = 'Enregistrer les modifications';
    document.querySelector('#cancel-rule-edit').hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
  document.querySelectorAll('[data-validate-rule]').forEach(button => button.addEventListener('click', async () => {
    const published = button.dataset.published !== '1';
    try {
      await api(`/api/rules/${button.dataset.validateRule}`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify({published}) });
      await adminPage();
    } catch (error) { toast(error.data?.error || 'Validation impossible.'); }
  }));
  const guide = await api('/api/content/guide');
  document.querySelector('#guide-title').value = guide.title || '';
  document.querySelector('#guide-body').value = guide.body || '';
  document.querySelector('#save-guide').addEventListener('click', async () => {
    try {
      await api('/api/content/guide', {method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify({title:document.querySelector('#guide-title').value, body:document.querySelector('#guide-body').value})});
      toast('Guide enregistré.');
    } catch (error) { toast(error.data?.error || 'Enregistrement impossible.'); }
  });
  const pedagogy = await api('/api/content/pedagogie');
  document.querySelector('#pedagogy-title').value = pedagogy.title || '';
  document.querySelector('#pedagogy-body').value = pedagogy.body || '';
  document.querySelector('#save-pedagogy').addEventListener('click', async () => {
    try {
      await api('/api/content/pedagogie', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: document.querySelector('#pedagogy-title').value,
          body: document.querySelector('#pedagogy-body').value
        })
      });
      toast('Page pédagogique enregistrée.');
    } catch (error) { toast(error.data?.error || 'Enregistrement impossible.'); }
  });
}

await init();
