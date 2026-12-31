export function toast(message) {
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

export async function confirmAction(message, options = {}) {
  return (await showDialog({
    title: options.title || 'Confirmer cette action',
    message,
    confirmLabel: options.confirmLabel || 'Confirmer',
    destructive: Boolean(options.destructive)
  })) === true;
}

export function promptAction(message, value, options = {}) {
  return showDialog({
    title: options.title || 'Modifier',
    message,
    value,
    inputLabel: options.inputLabel || 'Nouvelle valeur',
    inputRequired: options.required !== false,
    confirmLabel: options.confirmLabel || 'Enregistrer'
  });
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]));
}

export function readPreference(key) {
  try { return localStorage.getItem(key); } catch { return undefined; }
}

export function writePreference(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function formatFrenchDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return 'Date non renseignée';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC'
  }).format(new Date(`${value}T12:00:00.000Z`));
}

const pictograms = {
  library: 'chant', pedagogy: 'destination2', churches: 'temple', admin: 'engrenage', search: 'loupe'
};

export function icon(name) {
  const pictogram = pictograms[name];
  if (pictogram) return `<img class="icon sgdf-icon" alt="" src="/assets/sgdf/${pictogram}.svg">`;
  if (name === 'eye') return '<img class="icon sgdf-icon" alt="" src="/assets/access/oeil.svg">';
  return `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
}
