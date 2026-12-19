'use strict';
// Car page: car.html?id=5
//  - car data and reviews come from our database (AJAX);
//  - a new review is sent with POST /api/reviews (only for logged in users);
//  - the list of models of this brand comes from the public NHTSA vPIC API.

const carId = Number(new URLSearchParams(location.search).get('id'));

async function loadCar() {
    try {
        const { car } = await api(`/api/cars/${carId}`);
        const name = `${car.brand} ${car.model}`;
        document.title = `${name} - CityCar`;
        document.querySelector('#crumb').textContent = name;
        document.querySelector('#car-title').textContent = name;
        document.querySelector('#car-category').textContent = car.category;
        document.querySelector('#car-description').textContent = car.description;
        document.querySelector('#car-credit').textContent = car.image_credit;
        const image = document.querySelector('#car-image');
        image.src = car.image;
        image.alt = name;
        document.querySelector('#car-rating').innerHTML = car.reviews_count
            ? `<span class="rating">${stars(car.rating)}</span> ${car.rating} of 5 · ${car.reviews_count} review(s)`
            : 'No reviews yet';
        document.querySelector('#car-price').innerHTML = `${money(car.price_per_day)} <small>/ day</small>`;
        document.querySelector('#rent-link').href = `booking.html?car=${car.id}`;

        const specs = [['bi-calendar3', 'Year', car.year], ['bi-speedometer', 'Engine', car.engine],
                       ['bi-gear', 'Gearbox', car.gearbox], ['bi-fuel-pump', 'Fuel', car.fuel],
                       ['bi-people', 'Seats', car.seats]];
        document.querySelector('#car-specs').innerHTML = specs.map(([icon, label, value]) =>
            `<div class="spec"><i class="bi ${icon}"></i><small>${label}</small><strong>${escapeHtml(value)}</strong></div>`).join('');
        document.querySelector('#car').hidden = false;
        watchReveal();
        loadModels(car.brand, car.model);
    } catch (error) {
        document.querySelector('#crumb').textContent = 'Not found';
        document.querySelector('#car-title').textContent = 'Car not found';
        document.querySelector('#car-error').innerHTML = `
            <div class="alert alert-warning">${escapeHtml(error.message)} <a href="cars.html">Back to all cars</a></div>`;
    }
}

async function loadReviews() {
    const box = document.querySelector('#reviews');
    try {
        const { reviews } = await api(`/api/cars/${carId}/reviews`);
        box.innerHTML = reviews.length ? reviews.map((r, i) => `
            <div class="review-card mb-3 reveal" style="--i:${i}">
                <div class="d-flex justify-content-between flex-wrap gap-2 align-items-center">
                    <span class="d-flex align-items-center gap-2"><span class="avatar">${escapeHtml(r.author.charAt(0))}</span><strong>${escapeHtml(r.author)}</strong></span>
                    <span class="rating" aria-label="Rating ${r.rating} of 5">${stars(r.rating)}</span>
                </div>
                <p class="mb-1 mt-3">${escapeHtml(r.text)}</p>
                <small class="text-muted-cc">${escapeHtml(r.created_at.slice(0, 10).split('-').reverse().join('.'))}</small>
            </div>`).join('') : '<p class="text-muted-cc">No reviews yet. Be the first!</p>';
        watchReveal(box);
    } catch (error) {
        box.innerHTML = `<p class="text-danger">${escapeHtml(error.message)}</p>`;
    }
}

async function initReviewForm() {
    const box = document.querySelector('#review-form-box');
    const user = await window.currentUser;
    if (!user) {
        box.innerHTML = `<div class="alert alert-secondary mb-0">
            To write a review, please <a href="login.html?next=${encodeURIComponent(location.pathname.slice(1) + location.search)}">log in</a>
            or <a href="register.html">sign up</a>.</div>`;
        return;
    }
    box.innerHTML = `
        <form id="review-form" class="card card-body form-card" novalidate>
            <label class="form-label" for="rating">Your rating</label>
            <select class="form-select mb-3" id="rating" required>
                <option value="5">★★★★★ - excellent</option>
                <option value="4">★★★★☆ - good</option>
                <option value="3">★★★☆☆ - OK</option>
                <option value="2">★★☆☆☆ - bad</option>
                <option value="1">★☆☆☆☆ - very bad</option>
            </select>
            <label class="form-label" for="review-text">Your review</label>
            <textarea class="form-control" id="review-text" rows="3" maxlength="500" required></textarea>
            <div class="d-flex justify-content-between">
                <div class="field-error" id="review-error"></div>
                <small class="text-muted-cc" id="review-count">0 / 500</small>
            </div>
            <button class="btn btn-cc mt-2 align-self-start"><i class="bi bi-chat-heart"></i> Send review</button>
        </form>`;
    const form = box.querySelector('form');
    const text = form.querySelector('#review-text');
    const error = form.querySelector('#review-error');
    text.addEventListener('input', () => {
        form.querySelector('#review-count').textContent = `${text.value.length} / 500`;
        error.textContent = '';
    });
    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (text.value.trim().length < 5) {
            error.textContent = 'Please write 5 or more characters.';
            text.classList.add('is-invalid');
            setTimeout(() => text.classList.remove('is-invalid'), 600);
            return;
        }
        try {
            await api('/api/reviews', {
                method: 'POST',
                body: { car_id: carId, rating: Number(form.querySelector('#rating').value), text: text.value.trim() },
            });
            form.reset();
            form.querySelector('#review-count').textContent = '0 / 500';
            toast('Thank you! Your review is saved.');
            loadReviews();
            loadCar();  // update the average rating
        } catch (err) {
            error.textContent = err.message;
        }
    });
}

// Public API NHTSA vPIC: the list of models of this brand.
async function loadModels(brand, model) {
    const box = document.querySelector('#models');
    box.innerHTML = '<div class="spinner-border spinner-border-sm" role="status"></div> Loading...';
    const url = `https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMake/${encodeURIComponent(brand)}?format=json`;
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);  // we wait 8 seconds or less
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const data = await response.json();
        const names = [...new Set(data.Results.map(item => item.Model_Name))].sort();
        const shown = names.slice(0, 24);
        const hasModel = names.some(n => n.toLowerCase() === model.toLowerCase());
        box.innerHTML = `
            <p class="mb-2"><strong>${escapeHtml(brand)}</strong> has <strong>${names.length}</strong> models in this list.
            ${hasModel ? `<strong>${escapeHtml(model)}</strong> is in the list.` : ''}</p>
            <div>${shown.map((n, i) => `<span class="model-chip ${n.toLowerCase() === model.toLowerCase() ? 'fw-bold' : ''}" style="animation-delay:${i * 30}ms">${escapeHtml(n)}</span>`).join('')}</div>
            ${names.length > shown.length ? `<p class="small text-muted-cc mt-2 mb-0">We show the first ${shown.length}.</p>` : ''}`;
    } catch {
        box.innerHTML = '<p class="text-muted-cc mb-0">We could not load data from the API. Please check your internet.</p>';
    }
}

if (Number.isInteger(carId) && carId > 0) {
    loadCar();
    loadReviews();
    initReviewForm();
} else {
    document.querySelector('#crumb').textContent = 'Not found';
    document.querySelector('#car-title').textContent = 'No car selected';
    document.querySelector('#car-error').innerHTML = '<div class="alert alert-warning">Please choose a car. <a href="cars.html">Open the catalog</a></div>';
}
