'use strict';
// Home page: all the content comes from the database with AJAX.

// Featured cars. The query depends on the theme (see theme.js).
async function loadFeatured(query) {
    const box = document.querySelector('#featured-cars');
    box.innerHTML = [0, 1, 2].map(() => '<div class="col-12 col-sm-6 col-lg-4"><div class="skeleton" style="height:380px"></div></div>').join('');
    try {
        const data = await api('/api/cars?' + query);
        box.innerHTML = data.cars.map(carCard).join('') || '<p class="text-muted-cc">No cars.</p>';
        watchReveal(box);
    } catch (error) {
        box.innerHTML = `<div class="col-12"><div class="alert alert-danger">${escapeHtml(error.message)}</div></div>`;
    }
}

async function loadHero() {
    const title = document.querySelector('#hero-title');
    const text = document.querySelector('#hero-text');
    try {
        const { content } = await api('/api/content/home-hero');
        title.textContent = content.title;
        text.textContent = content.body;
    } catch {
        text.textContent = 'Rent a car in Almaty online.';
    }
    text.dataset.original = text.textContent;  // the "City" theme uses this text from the database
}

async function loadStats() {
    try {
        const stats = await api('/api/stats');
        // The numbers count up when the block comes into view.
        const band = document.querySelector('#stats');
        const run = () => document.querySelectorAll('[data-stat]').forEach(el => countUp(el, Number(stats[el.dataset.stat])));
        if ('IntersectionObserver' in window) {
            const observer = new IntersectionObserver(entries => {
                if (entries[0].isIntersecting) { run(); observer.disconnect(); }
            }, { threshold: 0.4 });
            observer.observe(band);
        } else {
            run();
        }
    } catch {
        /* the numbers stay 0 */
    }
}

async function loadCategories() {
    const box = document.querySelector('#categories');
    try {
        const { categories } = await api('/api/categories');
        box.innerHTML = categories.map((c, i) => `
            <div class="col-sm-6 col-lg-3 reveal" style="--i:${i}">
                <a class="category-card" href="cars.html?category=${c.id}">
                    <span class="icon-bubble"><i class="bi ${CATEGORY_ICONS[c.name] || 'bi-car-front'}"></i></span>
                    <h3 class="h5 mb-1">${escapeHtml(c.name)}</h3>
                    <p class="small text-muted-cc mb-3">${escapeHtml(c.description)}</p>
                    <span class="small fw-bold">${c.cars_count} cars <i class="bi bi-arrow-right"></i></span>
                </a>
            </div>`).join('');
        watchReveal(box);
    } catch (error) {
        box.innerHTML = `<div class="col-12 text-danger">${escapeHtml(error.message)}</div>`;
    }
}

async function loadReviews() {
    const box = document.querySelector('#latest-reviews');
    try {
        const { reviews } = await api('/api/reviews/latest');
        box.innerHTML = reviews.map((r, i) => `
            <div class="col-md-4 reveal" style="--i:${i}">
                <figure class="review-card mb-0">
                    <p class="rating mb-2" aria-label="Rating ${r.rating} of 5">${stars(r.rating)}</p>
                    <blockquote class="mb-3">${escapeHtml(r.text)}</blockquote>
                    <figcaption class="d-flex align-items-center gap-2">
                        <span class="avatar">${escapeHtml(r.author.charAt(0))}</span>
                        <span><strong>${escapeHtml(r.author)}</strong><br>
                        <a class="small" href="car.html?id=${r.car_id}">${escapeHtml(r.car)}</a></span>
                    </figcaption>
                </figure>
            </div>`).join('');
        watchReveal(box);
    } catch {
        box.innerHTML = '';
    }
}

loadHero().then(initThemeSwitcher);
loadStats();
loadCategories();
loadReviews();
