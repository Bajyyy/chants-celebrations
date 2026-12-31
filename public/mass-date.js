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

export function massDateMarkup(date) {
  const [day, month, year] = dateParts(parseMassDate(date)) || ['', '', ''];
  const segment = (id, label, placeholder, value) =>
    `<input id="${id}" aria-label="${label}" placeholder="${placeholder}" value="${value}" inputmode="numeric"
      autocomplete="off" maxlength="${placeholder.length}">`;
  return `<form id="mass-date-form">
    <fieldset class="mass-date-controls" aria-describedby="mass-date-error">
      <legend>Date de messe</legend>
      <div class="mass-date-field">
        ${segment('mass-date', 'Jour', 'JJ', day)}<span aria-hidden="true">/</span>
        ${segment('mass-date-month', 'Mois', 'MM', month)}<span aria-hidden="true">/</span>
        ${segment('mass-date-year', 'Année', 'AAAA', year)}
        <button type="button" class="icon-button" id="open-mass-calendar" aria-label="Ouvrir le calendrier"
          title="Ouvrir le calendrier" aria-haspopup="dialog" aria-controls="mass-calendar">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/>
            <path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/></svg>
        </button>
      </div>
      <button type="submit" class="secondary mass-date-apply">Appliquer</button>
    </fieldset>
    <p id="mass-date-error" class="mass-date-error" role="alert"></p>
    <dialog id="mass-calendar" class="app-dialog mass-calendar" aria-labelledby="mass-calendar-title">
      <h2 id="mass-calendar-title">Choisir une date</h2>
      <div class="calendar-navigation">
        <button type="button" class="secondary" data-month="-1" aria-label="Mois précédent">‹</button>
        <span id="calendar-month" aria-live="polite"></span>
        <button type="button" class="secondary" data-month="1" aria-label="Mois suivant">›</button>
      </div>
      <div class="calendar-days">
        ${['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].map(day => `<span aria-hidden="true">${day}</span>`).join('')}
        <div id="calendar-dates"></div>
      </div>
      <button type="button" class="secondary" id="close-mass-calendar">Fermer</button>
    </dialog>
  </form>`;
}

export function bindMassDate(onDate) {
  const form = document.querySelector('#mass-date-form');
  const inputs = [...form.querySelectorAll('.mass-date-field input')];
  const error = form.querySelector('#mass-date-error');
  const dialog = form.querySelector('#mass-calendar');
  const days = dialog.querySelector('#calendar-dates');
  let month;

  const readDate = () => parseMassDate(inputs.map(input => input.value).join('/'));
  function showDate(parts = []) {
    inputs.forEach((input, index) => {
      input.value = parts[index] || '';
      input.removeAttribute('aria-invalid');
    });
    error.textContent = '';
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const date = readDate();
    if (!date && inputs.some(input => input.value)) {
      inputs.forEach(input => input.setAttribute('aria-invalid', 'true'));
      error.textContent = 'Saisissez une date valide, par exemple 25/12/2026.';
      (inputs.find(input => !input.value) || inputs[0]).focus();
      return;
    }
    showDate(dateParts(date));
    onDate(date);
  });
  inputs.forEach((input, index) => {
    input.addEventListener('focus', () => input.select());
    input.addEventListener('input', event => {
      const digits = input.value.replace(/\D/g, '');
      if (digits !== input.value) input.value = digits;
      inputs.forEach(field => field.removeAttribute('aria-invalid'));
      error.textContent = '';
      if (!event.inputType?.startsWith('delete') && input.value.length === input.maxLength) inputs[index + 1]?.focus();
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Backspace' && !input.value && inputs[index - 1]) {
        event.preventDefault();
        const previous = inputs[index - 1];
        previous.focus();
        previous.setSelectionRange(previous.value.length, previous.value.length);
      }
      if ((event.key === '/' || event.key === ' ') && input.value && inputs[index + 1]) {
        event.preventDefault();
        inputs[index + 1].focus();
      }
    });
    input.addEventListener('paste', event => {
      const parts = dateParts(event.clipboardData.getData('text'));
      if (!parts) return;
      event.preventDefault();
      showDate(parts);
      inputs[2].focus();
      inputs[2].setSelectionRange(4, 4);
    });
  });

  function renderMonth() {
    const year = month.getUTCFullYear();
    const number = month.getUTCMonth() + 1;
    const offset = (month.getUTCDay() + 6) % 7;
    const count = calendarDate(year, number + 1, 0).getUTCDate();
    const selected = readDate();
    dialog.querySelector('#calendar-month').textContent = monthFormat.format(month);
    dialog.querySelector('[data-month="-1"]').disabled = year === 1 && number === 1;
    dialog.querySelector('[data-month="1"]').disabled = year === 9999 && number === 12;
    days.innerHTML = '<span aria-hidden="true"></span>'.repeat(offset) + Array.from({ length: count }, (_, index) => {
      const day = index + 1;
      const date = calendarDate(year, number, day);
      const iso = date.toISOString().slice(0, 10);
      return `<button type="button" class="secondary" data-calendar-date="${iso}" aria-label="${dayFormat.format(date)}" aria-pressed="${selected === iso}">${day}</button>`;
    }).join('');
  }

  form.querySelector('#open-mass-calendar').addEventListener('click', () => {
    const selected = readDate();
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
      showDate(dateParts(day.dataset.calendarDate));
      onDate(day.dataset.calendarDate);
    }
  });
}
