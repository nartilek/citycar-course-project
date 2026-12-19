'use strict';
// Text pages (terms, contacts): the title and the text come from the site_content table.
// The <body data-slug="..."> attribute says which record to load.

async function loadPage() {
    const slug = document.body.dataset.slug;
    const body = document.querySelector('#page-body');
    try {
        const { content } = await api(`/api/content/${slug}`);
        document.querySelector('#page-title').textContent = content.title;
        // Every line of the text is one paragraph. textContent protects from XSS.
        body.replaceChildren(...content.body.split('\n').filter(Boolean).map((line, i) => {
            const p = document.createElement('p');
            p.className = 'reveal';
            p.style.setProperty('--i', i);
            p.textContent = line;
            return p;
        }));
        watchReveal(body);
    } catch (error) {
        body.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
    }
}

async function loadLocations() {
    const box = document.querySelector('#locations');
    if (!box) return;
    try {
        const { locations } = await api('/api/locations');
        box.innerHTML = locations.map((l, i) => `
            <div class="card card-body form-card mb-3 reveal" style="--i:${i}">
                <div class="d-flex gap-3">
                    <span class="icon-bubble mb-0"><i class="bi bi-geo-alt"></i></span>
                    <div>
                        <h3 class="h6 fw-bold mb-1">${escapeHtml(l.name)}</h3>
                        <p class="mb-1">${escapeHtml(l.address)}</p>
                        <p class="small text-muted-cc mb-0"><i class="bi bi-clock"></i> ${escapeHtml(l.working_hours)}</p>
                    </div>
                </div>
            </div>`).join('');
        watchReveal(box);
    } catch (error) {
        box.innerHTML = `<p class="text-danger">${escapeHtml(error.message)}</p>`;
    }
}

loadPage();
loadLocations();
