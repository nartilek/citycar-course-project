'use strict';
// Catalog: when a filter changes, we send an AJAX request /api/cars?... and draw the cards again.

const filters = document.querySelector('#filters');
const carsBox = document.querySelector('#cars');
const countLabel = document.querySelector('#results-count');
const priceInput = document.querySelector('#max_price');
const priceLabel = document.querySelector('#price-label');
let searchTimer = null;
let requestNumber = 0;  // if an old answer comes after a new one, we ignore it

function updatePriceLabel() {
    priceLabel.textContent = priceInput.value === priceInput.max ? 'any' : money(priceInput.value);
}

async function loadCars() {
    const params = new URLSearchParams();
    for (const [name, value] of new FormData(filters)) {
        if (value === '' || (name === 'max_price' && value === priceInput.max)) continue;
        params.set(name, value);
    }
    history.replaceState(null, '', params.toString() ? '?' + params : location.pathname);

    const current = ++requestNumber;
    carsBox.setAttribute('aria-busy', 'true');
    carsBox.style.opacity = '.4';
    try {
        const { cars } = await api('/api/cars?' + params);
        if (current !== requestNumber) return;
        countLabel.textContent = `Found: ${cars.length} ${cars.length === 1 ? 'car' : 'cars'}`;
        carsBox.innerHTML = cars.length
            ? cars.map(carCard).join('')
            : '<div class="col-12"><div class="alert alert-secondary"><i class="bi bi-search"></i> No cars found. Try other filters.</div></div>';
        watchReveal(carsBox);
    } catch (error) {
        countLabel.textContent = '';
        carsBox.innerHTML = `<div class="col-12"><div class="alert alert-danger">${escapeHtml(error.message)}</div></div>`;
    } finally {
        carsBox.removeAttribute('aria-busy');
        carsBox.style.opacity = '';
    }
}

async function init() {
    carsBox.style.transition = 'opacity .25s';
    carsBox.innerHTML = [0, 1, 2].map(() => '<div class="col-12 col-sm-6 col-lg-4"><div class="skeleton" style="height:380px"></div></div>').join('');
    // The categories for the filter also come from the database.
    try {
        const { categories } = await api('/api/categories');
        filters.category.insertAdjacentHTML('beforeend', categories.map(c =>
            `<option value="${c.id}">${escapeHtml(c.name)} (${c.cars_count})</option>`).join(''));
    } catch { /* the class filter will just be empty */ }

    // Take the filters from the address (for example cars.html?category=3 from the home page).
    const params = new URLSearchParams(location.search);
    for (const [name, value] of params) {
        if (filters.elements[name]) filters.elements[name].value = value;
    }
    updatePriceLabel();
    loadCars();
}

filters.addEventListener('input', event => {
    updatePriceLabel();
    clearTimeout(searchTimer);
    // Text search waits 300 ms, so we do not send a request for every letter.
    searchTimer = setTimeout(loadCars, event.target.id === 'q' ? 300 : 0);
});
filters.addEventListener('reset', () => setTimeout(() => { updatePriceLabel(); loadCars(); }));
filters.addEventListener('submit', event => event.preventDefault());

init();
