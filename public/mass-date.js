function calendarDate(year, month, day) {
  const date = new Date(Date.UTC(2000, 0, 1));
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

export function parseMassDate(value) {
  const text = value.trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const french = text.match(/^(\d{1,2})[ .\/-]+(\d{1,2})[ .\/-]+(\d{4})$/) ||
    text.match(/^(\d{2})(\d{2})(\d{4})$/);
  if (!iso && !french) return '';
  const parts = iso ? iso.slice(1) : [french[3], french[2], french[1]];
  const [year, month, day] = parts.map(Number);
  const date = calendarDate(year, month, day);
  return year > 0 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.toISOString().slice(0, 10) : '';
}

const monthFormat = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' });
const displayDate = date => date.split('-').reverse().join('/');

export function massDateMarkup(date) {
  return `<form id="mass-date-form">
    <label for="mass-date">Date de messe</label>
    <div class="mass-date-controls">
      <input id="mass-date" inputmode="numeric" autocomplete="off" maxlength="10"
        value="${displayDate(parseMassDate(date))}" placeholder="JJ/MM/AAAA" aria-describedby="mass-date-error">
      <button type="button" class="secondary" id="open-mass-calendar" aria-haspopup="dialog">Calendrier</button>
      <button type="submit" class="secondary">Appliquer</button>
    </div>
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
  const input = form.querySelector('#mass-date');
  const error = form.querySelector('#mass-date-error');
  const dialog = form.querySelector('#mass-calendar');
  const days = dialog.querySelector('#calendar-dates');
  let month;

  form.addEventListener('submit', event => {
    event.preventDefault();
    const date = parseMassDate(input.value);
    if (!date && input.value.trim()) {
      input.setAttribute('aria-invalid', 'true');
      error.textContent = 'Saisissez une date valide, par exemple 25/12/2026.';
      input.focus();
      return;
    }
    input.value = displayDate(date);
    onDate(date);
  });
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    error.textContent = '';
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
      return `<button type="button" class="secondary" data-calendar-date="${iso}" aria-label="${dayFormat.format(date)}" aria-pressed="${selected === iso}">${day}</button>`;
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
      input.value = displayDate(day.dataset.calendarDate);
      input.removeAttribute('aria-invalid');
      error.textContent = '';
      onDate(day.dataset.calendarDate);
    }
  });
}
