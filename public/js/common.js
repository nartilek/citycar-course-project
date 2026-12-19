'use strict';
// Common code for all Bootstrap pages:
//  - adds the header and the footer (one template instead of a copy on every page);
//  - shows "Log in" or the user name (AJAX request to /api/me);
//  - small animations: blocks appear on scroll, numbers count up, the header changes on scroll;
//  - helpers: API requests, price format, car card, toast message.

const NAV_LINKS = [
    ['index.html', 'Home'],
    ['cars.html', 'Cars'],
    ['booking.html', 'Rent a car'],
    ['about.html', 'About us'],
    ['terms.html', 'Terms'],
    ['contacts.html', 'Contacts'],
];

const money = value => Number(value).toLocaleString('en-US').replace(/,/g, ' ') + ' ₸';
const stars = rating => '★'.repeat(Math.round(rating)) + '☆'.repeat(5 - Math.round(rating));
const STATUS_LABELS = {
    new: 'New', approved: 'Approved', rejected: 'Rejected', completed: 'Completed', cancelled: 'Cancelled'
};
const CATEGORY_ICONS = { Economy: 'bi-piggy-bank', Comfort: 'bi-briefcase', SUV: 'bi-signpost-split', Minivan: 'bi-people' };

// Make text safe before we put it into HTML (protection from XSS).
function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
}

// AJAX request to our server. Returns JSON; on an error it throws an Error with the server message.
async function api(url, options = {}) {
    const settings = { headers: {}, ...options };
    if (settings.body && typeof settings.body !== 'string') {
        settings.headers['Content-Type'] = 'application/json';
        settings.body = JSON.stringify(settings.body);
    }
    const response = await fetch(url, settings);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(data.error || 'Server error. Please try again later.');
        error.status = response.status;
        error.data = data;
        throw error;
    }
    return data;
}

// HTML of one car card. We use it on the home page and in the catalog.
function carCard(car, index = 0) {
    const rating = car.reviews_count
        ? `<span class="rating">${stars(car.rating)}</span> <span class="small text-muted-cc">${car.rating} (${car.reviews_count})</span>`
        : '<span class="small text-muted-cc">No reviews yet</span>';
    return `
        <div class="col-12 col-sm-6 col-lg-4 reveal" style="--i:${index % 3}">
            <article class="card car-card h-100">
                <a class="car-photo" href="car.html?id=${car.id}" tabindex="-1">
                    <img src="${escapeHtml(car.image)}" alt="${escapeHtml(car.brand + ' ' + car.model)}" loading="lazy">
                    <span class="badge badge-cc">${escapeHtml(car.category)}</span>
                </a>
                <div class="card-body d-flex flex-column">
                    <h3 class="h5 card-title mb-1">${escapeHtml(car.brand)} ${escapeHtml(car.model)}</h3>
                    <p class="mb-2">${rating}</p>
                    <div class="car-meta mb-3">
                        <span><i class="bi bi-calendar3"></i> ${car.year}</span>
                        <span><i class="bi bi-gear"></i> ${escapeHtml(car.gearbox)}</span>
                        <span><i class="bi bi-people"></i> ${car.seats} seats</span>
                        <span><i class="bi bi-fuel-pump"></i> ${escapeHtml(car.fuel)}</span>
                    </div>
                    <p class="car-price mt-auto mb-3">${money(car.price_per_day)} <small>/ day</small></p>
                    <div class="d-flex gap-2">
                        <a class="btn btn-cc flex-fill" href="car.html?id=${car.id}">Details</a>
                        <a class="btn btn-outline-secondary" href="booking.html?car=${car.id}">Rent</a>
                    </div>
                </div>
            </article>
        </div>`;
}

function renderHeader(user) {
    const page = location.pathname.split('/').pop() || 'index.html';
    const links = NAV_LINKS.map(([href, title]) => `
        <li class="nav-item">
            <a class="nav-link ${page === href ? 'active' : ''}" ${page === href ? 'aria-current="page"' : ''} href="${href}">${title}</a>
        </li>`).join('');
    let account = `
        <a class="btn btn-sm btn-ghost" href="login.html">Log in</a>
        <a class="btn btn-sm btn-light" href="register.html">Sign up</a>`;
    if (user) {
        account = `
            ${user.role === 'admin' ? '<a class="btn btn-sm btn-warning" href="/admin"><i class="bi bi-speedometer2"></i> Admin</a>' : ''}
            <a class="btn btn-sm btn-ghost" href="profile.html"><i class="bi bi-person-circle"></i> ${escapeHtml(user.full_name.split(' ')[0])}</a>
            <button class="btn btn-sm btn-light" type="button" id="logout-button">Log out</button>`;
    }
    document.querySelector('#site-header').innerHTML = `
        <nav class="navbar navbar-expand-lg navbar-dark site-nav fixed-top" aria-label="Main menu">
            <div class="container">
                <a class="navbar-brand" href="index.html">CityCar<span class="brand-dot">.</span></a>
                <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#main-navbar"
                        aria-controls="main-navbar" aria-expanded="false" aria-label="Open menu">
                    <span class="navbar-toggler-icon"></span>
                </button>
                <div class="collapse navbar-collapse" id="main-navbar">
                    <ul class="navbar-nav mx-auto">${links}</ul>
                    <div class="d-flex flex-wrap gap-2 mt-2 mt-lg-0">${account}</div>
                </div>
            </div>
        </nav>`;
    const logout = document.querySelector('#logout-button');
    if (logout) {
        logout.addEventListener('click', async () => {
            await api('/api/logout', { method: 'POST' });
            location.href = 'index.html';
        });
    }
}

function renderFooter() {
    const footer = document.querySelector('#site-footer');
    if (!footer) return;
    footer.className = 'site-footer pt-5 pb-4 mt-5';
    footer.innerHTML = `
        <div class="container">
            <div class="row g-4">
                <div class="col-lg-4">
                    <p class="brand mb-2">CityCar<span style="color:var(--cc-accent)">.</span></p>
                    <p class="small mb-0">Car rental in Almaty. Choose a car online, send a request and get an answer in one hour.</p>
                </div>
                <div class="col-6 col-lg-2">
                    <h3>Pages</h3>
                    <ul class="list-unstyled small d-grid gap-2 mb-0">
                        <li><a href="cars.html">Cars</a></li><li><a href="booking.html">Rent a car</a></li>
                        <li><a href="about.html">About us</a></li><li><a href="terms.html">Terms</a></li>
                    </ul>
                </div>
                <div class="col-6 col-lg-3">
                    <h3>Contacts</h3>
                    <ul class="list-unstyled small d-grid gap-2 mb-0">
                        <li><i class="bi bi-telephone"></i> +7 (727) 000-00-00</li>
                        <li><i class="bi bi-envelope"></i> hello@citycar.kz</li>
                        <li><i class="bi bi-clock"></i> Every day, 09:00-21:00</li>
                    </ul>
                </div>
                <div class="col-lg-3">
                    <h3>Course project</h3>
                    <p class="small mb-0">Fundamentals of Web Technologies, 2026.<br>Team: Ali &amp; Nartilek.</p>
                </div>
            </div>
            <hr class="my-4">
            <p class="small mb-0">Car photos: Wikimedia Commons (authors and licences are on each car page).</p>
        </div>`;
}

// Short message at the bottom of the screen.
function toast(message) {
    let box = document.querySelector('.cc-toast');
    if (!box) {
        box = document.createElement('div');
        box.className = 'cc-toast';
        box.setAttribute('role', 'status');
        document.body.append(box);
    }
    box.textContent = message;
    box.classList.add('show');
    clearTimeout(box.timer);
    box.timer = setTimeout(() => box.classList.remove('show'), 3000);
}

// Blocks with class .reveal appear when they come into view.
const revealObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('in');
                revealObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 })
    : null;

function watchReveal(root = document) {
    root.querySelectorAll('.reveal:not(.in)').forEach(el => {
        if (revealObserver) revealObserver.observe(el);
        else el.classList.add('in');
    });
}

// A number goes up from 0 to its value (for example, "11 cars").
function countUp(el, target) {
    const isFloat = !Number.isInteger(target);
    const start = performance.now();
    const duration = 1200;
    function frame(now) {
        const p = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = isFloat ? (target * eased).toFixed(1) : Math.round(target * eased);
        if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
}

// The header gets a shadow when you scroll; the "to top" button appears.
function initScrollEffects() {
    const button = document.createElement('button');
    button.className = 'to-top';
    button.type = 'button';
    button.setAttribute('aria-label', 'Back to top');
    button.innerHTML = '<i class="bi bi-arrow-up"></i>';
    button.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    document.body.append(button);
    const onScroll = () => {
        document.querySelector('.site-nav')?.classList.toggle('scrolled', window.scrollY > 30);
        button.classList.toggle('show', window.scrollY > 500);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
}

// Other scripts can get the user with: await window.currentUser
window.currentUser = api('/api/me').then(data => data.user).catch(() => null);
window.currentUser.then(user => {
    renderHeader(user);
    initScrollEffects();
});
renderFooter();
watchReveal();
