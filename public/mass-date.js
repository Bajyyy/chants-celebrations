function calendarDate(year, month, day) {
  const date = new Date(Date.UTC(2000, 0, 1));
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

function dateParts(value) {
  const text = value.trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return [iso[3], iso[2], iso[1]];
  const french = text.match(/^(\d{1,2})[ .\/-]+(\d{1,2})[ .\/-]+(\d{4})$/) ||
    text.match(/^(\d{2})(\d{2})(\d{4})$/);
  return french?.slice(1);
}

export function parseMassDate(value) {
  const parts = dateParts(value);
  if (!parts) return '';
  const [day, month, year] = parts.map(Number);
  const date = calendarDate(year, month, day);
  return year > 0 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.toISOString().slice(0, 10) : '';
}

const monthFormat = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' });
const displayDate = date => dateParts(date)?.join('/') || '';

export function formatMassDateEntry(digits) {
  return digits.replace(/^(\d{2})(\d{2})?/, (_, day, month) => `${day}/${month ? `${month}/` : ''}`);
}

export function massDateMarkup(date) {
  return `<form id="mass-date-form">
    <div class="mass-date-controls">
      <label for="mass-date">Date de messe</label>
      <div class="mass-date-field">
        <input id="mass-date" inputmode="numeric" autocomplete="off" placeholder="JJ/MM/AAAA"
          value="${displayDate(parseMassDate(date))}" aria-describedby="mass-date-format mass-date-error">
        <button type="button" class="icon-button" id="open-mass-calendar" aria-label="Ouvrir le calendrier"
          title="Ouvrir le calendrier" aria-haspopup="dialog" aria-controls="mass-calendar">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/>
            <path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/></svg>
        </button>
      </div>
      <span class="visually-hidden" id="mass-date-format">Jour, mois, année. Huit chiffres.</span>
    </div>
    <p id="mass-date-error" class="mass-date-error" role="alert"></p>
    <dialog id="mass-calendar" class="app-dialog mass-calendar" aria-labelledby="mass-calendar-title">
      <div class="calendar-header">
        <h2 id="mass-calendar-title">Choisir une date</h2>
        <button type="button" class="icon-button" id="close-mass-calendar" aria-label="Fermer le calendrier">
          <svg class="icon" aria-hidden="true"><use href="#icon-close"></use></svg>
        </button>
      </div>
      <div class="calendar-navigation">
        <button type="button" class="icon-button" data-month="-1" aria-label="Mois précédent">‹</button>
        <span id="calendar-month" aria-live="polite"></span>
        <button type="button" class="icon-button" data-month="1" aria-label="Mois suivant">›</button>
      </div>
      <div class="calendar-days">
        ${['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].map(day => `<span aria-hidden="true">${day}</span>`).join('')}
        <div id="calendar-dates"></div>
      </div>
    </dialog>
  </form>`;
}

export function bindMassDate(onDate) {
  const form = document.querySelector('#mass-date-form');
  const input = form.querySelector('#mass-date');
  const error = form.querySelector('#mass-date-error');
  const dialog = form.querySelector('#mass-calendar');
  const days = dialog.querySelector('#calendar-dates');
  let month;
  let pending;
  let previousValue = input.value;

  function clearError() {
    input.removeAttribute('aria-invalid');
    error.textContent = '';
  }

  function applyDate(date) {
    clearTimeout(pending);
    input.value = previousValue = displayDate(date);
    clearError();
    onDate(date);
  }

  function validateDate(allowEmpty = false) {
    clearTimeout(pending);
    const date = parseMassDate(input.value);
    if (date || (allowEmpty && !input.value)) applyDate(date);
    else {
      input.setAttribute('aria-invalid', 'true');
      error.textContent = 'Saisissez une date valide, par exemple 25/12/2026.';
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    validateDate(true);
  });
  input.addEventListener('input', event => {
    clearTimeout(pending);
    clearError();
    const raw = input.value;
    const digits = raw.replace(/\D/g, '');
    if (digits.length > 8) {
      const position = Math.max(0, input.selectionStart - 1);
      input.value = previousValue;
      input.setSelectionRange(position, position);
      return;
    }

    const left = raw.slice(0, input.selectionStart).replace(/\D/g, '').length;
    const formatted = formatMassDateEntry(digits);
    if (raw !== formatted) {
      const separator = left === 2 || left === 4;
      const deletingSeparator = event.inputType === 'deleteContentBackward' &&
        digits === previousValue.replace(/\D/g, '');
      const position = left + Number(left > 2) + Number(left > 4) + Number(separator && !deletingSeparator);
      input.value = formatted;
      input.setSelectionRange(position, position);
    }
    previousValue = formatted;
    if (digits.length === 8) pending = setTimeout(() => {
      if (input.isConnected && !dialog.open) validateDate();
    }, 250);
  });
  input.addEventListener('paste', event => {
    const parts = dateParts(event.clipboardData.getData('text'));
    if (!parts) return;
    event.preventDefault();
    input.value = parts.map((part, index) => part.padStart(index === 2 ? 4 : 2, '0')).join('/');
    validateDate();
  });
  input.addEventListener('blur', event => {
    if (form.contains(event.relatedTarget)) return;
    if (!input.value) validateDate(true);
  });

  function renderMonth() {
    const year = month.getUTCFullYear();
    const number = month.getUTCMonth() + 1;
    const offset = (month.getUTCDay() + 6) % 7;
    const count = calendarDate(year, number + 1, 0).getUTCDate();
    const selected = parseMassDate(input.value);
    dialog.querySelector('#calendar-month').textContent = monthFormat.format(month);
    dialog.querySelector('[data-month="-1"]').disabled = year === 1 && number === 1;
    dialog.querySelector('[data-month="1"]').disabled = year === 9999 && number === 12;
    days.innerHTML = '<span aria-hidden="true"></span>'.repeat(offset) + Array.from({ length: count }, (_, index) => {
      const day = index + 1;
      const date = calendarDate(year, number, day);
      const iso = date.toISOString().slice(0, 10);
      return `<button type="button" data-calendar-date="${iso}" aria-label="${dayFormat.format(date)}" aria-pressed="${selected === iso}">${day}</button>`;
    }).join('');
  }

  form.querySelector('#open-mass-calendar').addEventListener('click', () => {
    const selected = parseMassDate(input.value);
    const now = new Date();
    const [year, number] = selected ? selected.split('-').map(Number) : [now.getFullYear(), now.getMonth() + 1];
    month = calendarDate(year, number, 1);
    renderMonth();
    dialog.showModal();
  });
  dialog.querySelector('#close-mass-calendar').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    const navigation = event.target.closest('[data-month]');
    if (navigation) {
      month.setUTCMonth(month.getUTCMonth() + Number(navigation.dataset.month));
      renderMonth();
    }
    const day = event.target.closest('[data-calendar-date]');
    if (day) {
      dialog.close();
      applyDate(day.dataset.calendarDate);
    }
  });
}
