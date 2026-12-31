import { confirmAction, escapeHtml, formatFrenchDate, icon, promptAction, toast } from './ui.js';
import { getLiturgicalTagIds, liturgicalTagCheckboxes } from './song-tags.js';
import { safeHttpUrl, youtubeEmbed } from './song-resources.js';

function resourceStatus(available, presentLabel, missingLabel) {
  const label = available ? presentLabel : missingLabel;
  return `<span class="resource-status ${available ? 'available' : 'missing'}" title="${escapeHtml(label)}">
    <span aria-hidden="true">${available ? '✓' : '×'}</span>
    <span class="visually-hidden">${escapeHtml(label)}</span>
  </span>`;
}

export function createAdminPage(app, api, showSiteLogin) {
  let adminSection = 'library';

  return async function adminPage() {
    const session = await api('/api/admin/session');
    if (!session.authenticated) {
      app.innerHTML = `<section class="admin-login-page">
        <div class="page-heading"><h1>Administration</h1><p class="page-intro">Gestion du site</p></div>
        <div class="admin-login-wrap">
          ${session.configured
            ? '<p class="notice login-notice" role="note">Accès réservé à l’administrateur.</p>'
            : '<p class="warning login-notice" role="alert">Aucun compte administrateur n’est configuré. Définissez ADMIN_PASSWORD (12 caractères minimum) dans le fichier .env avant le premier démarrage, puis redémarrez l’application.</p>'}
          <form id="login-form" class="card login-panel">
            <h2>Connexion administrateur</h2>
            <label>Mot de passe<div class="password-field"><input type="password" id="admin-password" autocomplete="current-password" aria-describedby="login-error" required><button type="button" class="icon-button" data-password-toggle="admin-password" aria-label="Afficher le mot de passe" aria-pressed="false" title="Afficher le mot de passe">${icon('eye')}</button></div></label>
            <p id="login-error" class="muted" role="alert"></p>
            <div class="toolbar"><button type="submit"><img class="icon login-key" src="/assets/access/cle.svg" alt=""> Se connecter</button></div>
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
    const [categories, adminRules, songs, celebrations] = await Promise.all([
      api('/api/admin/categories'),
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
            <label><span id="pdf-label">Partition PDF (obligatoire)</span><input class="partition-upload" name="pdf" type="file" accept="application/pdf,.pdf" required></label>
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
  };
}
