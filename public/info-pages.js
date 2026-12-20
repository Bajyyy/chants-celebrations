import { liturgicalTagOptions } from './song-tags.js';
import { escapeHtml, icon } from './ui.js';

function seasonCard(key, item) {
  const label = liturgicalTagOptions.find(tag => tag.id === key)?.label || item.title;
  const omitted = item.omittedCategories.map(name => ({ gloria: 'Gloria', alleluia: 'Alléluia' })[name] || name);
  return `<article class="card guide-card">
    <span class="liturgical-tag" data-season="${escapeHtml(key)}">${escapeHtml(label)}</span>
    <h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description)}</p>
    ${omitted.length ? `<p><strong>Catégories omises</strong> · ${omitted.map(escapeHtml).join(', ')}</p>` : ''}
    <p><strong>À privilégier</strong> · ${item.prefer.map(escapeHtml).join(', ')}</p>
    ${item.avoid?.length ? `<p><strong>À éviter</strong> · ${item.avoid.map(escapeHtml).join(', ')}</p>` : ''}
  </article>`;
}

export async function showPreparationGuide(app, api) {
  const content = await api('/api/liturgy/content');
  const seasons = Object.entries(content.seasons).map(([key, item]) => seasonCard(key, item)).join('');
  const celebrations = Object.entries(content.celebrations).map(([key, item]) => seasonCard(key, item)).join('');
  app.innerHTML = `<div class="page-heading"><h1>Comment préparer une messe</h1></div>
    <article class="card page-note"><ol class="steps-list"><li>Choisir la date de la messe.</li><li>Lire le temps liturgique et la fête affichés.</li><li>Choisir les chants requis et les chants facultatifs.</li><li>Vérifier la sélection avant d’enregistrer ou d’exporter.</li></ol></article>
    <details class="card info-disclosure">
      <summary>Temps liturgiques</summary>
      <img class="liturgical-map" src="/assets/guide/temps-liturgiques.png" alt="Carte des temps liturgiques au fil de l’année" loading="lazy">
      <div class="grid guide-grid">${seasons}</div>
    </details>
    <details class="card info-disclosure"><summary>Fêtes et célébrations particulières</summary><div class="grid guide-grid">${celebrations}</div></details>
    <details class="card info-disclosure">
      <summary>Déroulé détaillé de la messe</summary>
      <div class="toolbar">
        <button type="button" data-mass-order>${icon('pdf')} Ouvrir le déroulé</button>
        <a class="button secondary" href="/api/guide/mass-order?download=1">${icon('download')} Télécharger le PDF</a>
        <a class="button secondary" href="/api/guide/mass-order?format=docx">Télécharger le Word</a>
      </div>
    </details>`;
  app.querySelector('[data-mass-order]').addEventListener('click', () => {
    const dialog = document.querySelector('#resource-dialog');
    document.querySelector('#resource-dialog-title').textContent = 'Déroulé détaillé de la messe';
    document.querySelector('#resource-dialog-content').innerHTML = '<iframe class="resource-frame pdf-frame" src="/api/guide/mass-order" title="Déroulé de messe type"></iframe><p><a href="/api/guide/mass-order?download=1">Télécharger le PDF</a></p>';
    dialog.showModal();
  });
}

export async function showChurches(app, api, toast) {
  const data = await api('/api/churches');
  app.innerHTML = `<div class="page-heading"><h1>Églises de Noisy et Gournay</h1><p class="page-intro">Horaires habituels du dimanche. Consultez la paroisse pour les horaires exceptionnels.</p></div>
    <div class="grid guide-grid churches-grid">${data.churches.map(church => `
      <article class="card church-card">
        <h2>${icon('churches')} ${escapeHtml(church.name)}</h2>
        <dl>
          <dt>Adresse</dt><dd>${escapeHtml(church.street)}<br>${escapeHtml(church.city)}</dd>
          <dt>Messe le dimanche</dt><dd>${church.sunday.map(escapeHtml).join(' · ')}</dd>
          <dt>Contact paroissial</dt><dd>${escapeHtml(church.contact.name)}<br>
            <a href="tel:${church.contact.phone.replaceAll(' ', '')}">${escapeHtml(church.contact.phone)}</a><br>
            <a href="mailto:${escapeHtml(church.contact.email)}">${escapeHtml(church.contact.email)}</a></dd>
          <dt>Sono</dt><dd>${data.canEdit ? `<form data-sound-church="${escapeHtml(church.id)}">
            <textarea name="sound" aria-label="Sono pour ${escapeHtml(church.name)}" maxlength="2000" rows="3">${escapeHtml(church.sound)}</textarea>
            <button type="submit" class="secondary">Enregistrer</button>
          </form>` : `<span class="church-sound">${escapeHtml(church.sound || 'À renseigner')}</span>`}</dd>
        </dl>
      </article>`).join('')}</div>
    <p class="muted"><a href="https://eglisenoisylegrandetgournay.catho93.fr/horaires/" target="_blank" rel="noopener">Voir les horaires sur le site de la paroisse</a></p>`;
  app.querySelectorAll('[data-sound-church]').forEach(form => form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      const { sound } = await api(`/api/admin/churches/${encodeURIComponent(form.dataset.soundChurch)}/sound`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sound: form.elements.sound.value })
      });
      form.elements.sound.value = sound;
      toast('Note de sonorisation enregistrée.');
    } catch (error) {
      toast(error.data?.error || 'Enregistrement indisponible.');
    } finally {
      button.disabled = false;
    }
  }));
}
