'use strict';
// Rental request form.
//  - the lists of cars and places come from the database (AJAX);
//  - the price is counted at once when you choose dates;
//  - sending: POST /api/rental-requests; the server checks the dates again and counts the price itself.

const form = document.querySelector('#booking-form');
const carSelect = form.querySelector('#car');
const start = form.querySelector('#start-date');
const end = form.querySelector('#end-date');
const errorBox = document.querySelector('#booking-error');
let cars = [];
let busy = [];
let lastTotal = '';

const isoDate = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const todayIso = () => isoDate(new Date());
const dateLabel = value => value.split('-').reverse().join('.');
// Days between two dates. We use UTC, so time zone changes do not break it.
const daysBetween = (a, b) => (Date.parse(b + 'T00:00Z') - Date.parse(a + 'T00:00Z')) / 86400000;
function addDays(value, n) {
    const d = new Date(value + 'T00:00');
    d.setDate(d.getDate() + n);
    return isoDate(d);
}

function calculate() {
    const car = cars.find(c => c.id === Number(carSelect.value));
    start.min = todayIso();
    end.min = start.value ? addDays(start.value, 1) : addDays(todayIso(), 1);
    renderWeather(start.value, end.value);  // mark the trip days in the weather forecast

    let error = '';
    const days = start.value && end.value ? daysBetween(start.value, end.value) : 0;
    if (start.value && start.value < todayIso()) error = 'The start date cannot be in the past.';
    else if (start.value && end.value && days < 1) error = 'The return date must be after the start date.';
    else if (days > 90) error = 'You can rent a car for 90 days or less.';
    else if (start.value && end.value && busy.some(b => b.start_date < end.value && b.end_date > start.value)) {
        error = 'This car is busy on these dates. Choose other dates or another car.';
    }
    errorBox.textContent = error;

    const ok = car && days >= 1 && !error;
    document.querySelector('#calculation').textContent = ok
        ? `${car.brand} ${car.model}: ${days} day(s) × ${money(car.price_per_day)}`
        : 'Choose a car and correct dates (1 to 90 days).';
    const totalText = ok ? `Total: ${money(days * car.price_per_day)}` : 'Total: -';
    const total = document.querySelector('#total-price');
    if (totalText !== lastTotal) {   // small "pop" animation when the price changes
        total.textContent = totalText;
        total.classList.remove('total-pop');
        void total.offsetWidth;
        total.classList.add('total-pop');
        lastTotal = totalText;
    }
    return ok;
}

// Busy dates of the chosen car (the client sees them before sending).
async function loadBusy() {
    const info = document.querySelector('#busy-dates');
    busy = [];
    info.textContent = '';
    if (!carSelect.value) return calculate();
    try {
        ({ busy } = await api(`/api/cars/${carSelect.value}/busy`));
        info.innerHTML = busy.length
            ? '<i class="bi bi-exclamation-circle"></i> Busy: ' + busy.map(b => `${dateLabel(b.start_date)}-${dateLabel(b.end_date)}`).join(', ')
            : '<i class="bi bi-check-circle text-success"></i> Free on the next dates.';
    } catch { /* without this info the form still works: the server checks the dates */ }
    calculate();
}

function showConfirmation(result, data) {
    const car = cars.find(c => c.id === data.car_id);
    const pick = form.querySelector('#pickup option:checked').textContent;
    const ret = form.querySelector('#return option:checked').textContent;
    const rows = [
        ['Car', `${car.brand} ${car.model}`],
        ['Pick-up', `${dateLabel(data.start_date)} at 10:00, ${pick}`],
        ['Return', `${dateLabel(data.end_date)} at 10:00, ${ret}`],
        ['Days', `${result.days} × ${money(car.price_per_day)}`],
        ['Total', money(result.total)],
        ['Status', 'New, waiting for an answer'],
    ];
    document.querySelector('#request-id').textContent = result.id;
    document.querySelector('#receipt').innerHTML = rows.map(([k, v]) =>
        `<dt class="col-sm-4">${k}</dt><dd class="col-sm-8">${escapeHtml(v)}</dd>`).join('');
    form.hidden = true;
    const box = document.querySelector('#confirmation');
    box.hidden = false;
    box.querySelectorAll('circle, path').forEach(el => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; });
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

form.addEventListener('input', calculate);
carSelect.addEventListener('change', loadBusy);

form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.checkValidity() || !calculate()) {
        if (!errorBox.textContent) errorBox.textContent = 'Please fill in all fields.';
        return;
    }
    const data = {
        car_id: Number(carSelect.value),
        start_date: start.value,
        end_date: end.value,
        pickup_location_id: Number(form.querySelector('#pickup').value),
        return_location_id: Number(form.querySelector('#return').value),
        comment: form.querySelector('#comment').value.trim(),
    };
    const button = document.querySelector('#submit-button');
    button.disabled = true;
    try {
        const result = await api('/api/rental-requests', { method: 'POST', body: data });
        showConfirmation(result, data);
    } catch (error) {
        errorBox.textContent = error.message;
        if (error.status === 409) loadBusy();
    } finally {
        button.disabled = false;
    }
});

document.querySelector('#new-request').addEventListener('click', () => {
    form.reset();
    form.hidden = false;
    document.querySelector('#confirmation').hidden = true;
    loadBusy();
});

async function init() {
    const user = await window.currentUser;
    if (!user) {
        const next = encodeURIComponent('booking.html' + location.search);
        document.querySelector('#login-alert').innerHTML = `
            <div class="alert alert-warning reveal in"><i class="bi bi-info-circle"></i> To send a request, please
            <a class="alert-link" href="login.html?next=${next}">log in</a> or
            <a class="alert-link" href="register.html?next=${next}">sign up</a>.
            You can count the price without an account.</div>`;
        document.querySelector('#submit-button').disabled = true;
    }
    try {
        const [carsData, locationsData] = await Promise.all([api('/api/cars?sort=price_asc'), api('/api/locations')]);
        cars = carsData.cars;
        carSelect.innerHTML = '<option value="">Choose a car</option>' + cars.map(c =>
            `<option value="${c.id}">${escapeHtml(c.brand + ' ' + c.model)} - ${money(c.price_per_day)}/day</option>`).join('');
        const options = locationsData.locations.map(l =>
            `<option value="${l.id}">${escapeHtml(l.name)} (${escapeHtml(l.address)})</option>`).join('');
        form.querySelector('#pickup').innerHTML = options;
        form.querySelector('#return').innerHTML = options;

        const preselected = new URLSearchParams(location.search).get('car');
        if (cars.some(c => String(c.id) === preselected)) carSelect.value = preselected;
    } catch (error) {
        errorBox.textContent = error.message;
    }
    loadBusy();
}

init();
