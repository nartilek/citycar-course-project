'use strict';
// My account: user data and the user's requests (AJAX /api/my/requests).

const dateText = value => value.split('-').reverse().join('.');

async function loadRequests() {
    const box = document.querySelector('#requests');
    box.innerHTML = '<div class="skeleton" style="height:140px"></div>';
    try {
        const { requests } = await api('/api/my/requests');
        if (!requests.length) {
            box.innerHTML = '<div class="alert alert-secondary">You have no requests yet. <a href="cars.html">Choose a car</a>.</div>';
            return;
        }
        box.innerHTML = requests.map((r, i) => `
            <article class="card car-card mb-3 reveal" style="--i:${i}">
                <div class="row g-0">
                    <div class="col-sm-4">
                        <img src="${escapeHtml(r.image)}" class="img-fluid h-100 w-100 object-fit-cover" alt="${escapeHtml(r.car)}" style="min-height:150px">
                    </div>
                    <div class="col-sm-8">
                        <div class="card-body">
                            <div class="d-flex justify-content-between flex-wrap gap-2">
                                <h3 class="h5 mb-1">#${r.id} · ${escapeHtml(r.car)}</h3>
                                <span class="badge status-${r.status}">${STATUS_LABELS[r.status]}</span>
                            </div>
                            <p class="mb-1"><i class="bi bi-calendar3"></i> ${dateText(r.start_date)} - ${dateText(r.end_date)} · ${r.days} day(s) · <strong>${money(r.total_price)}</strong></p>
                            <p class="small text-muted-cc mb-2"><i class="bi bi-geo-alt"></i> ${escapeHtml(r.pickup)} → ${escapeHtml(r.return_location)}</p>
                            ${r.comment ? `<p class="small mb-2"><i class="bi bi-chat"></i> ${escapeHtml(r.comment)}</p>` : ''}
                            ${r.status === 'new' ? `<button class="btn btn-sm btn-outline-danger" data-cancel="${r.id}">Cancel request</button>` : ''}
                        </div>
                    </div>
                </div>
            </article>`).join('');
        watchReveal(box);
    } catch (error) {
        box.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
    }
}

document.querySelector('#requests').addEventListener('click', async event => {
    const id = event.target.dataset.cancel;
    if (!id || !confirm(`Cancel request #${id}?`)) return;
    try {
        await api(`/api/my/requests/${id}/cancel`, { method: 'POST' });
        toast(`Request #${id} is cancelled.`);
        loadRequests();
    } catch (error) {
        toast(error.message);
    }
});

window.currentUser.then(user => {
    if (!user) {
        location.href = 'login.html?next=profile.html';
        return;
    }
    if (new URLSearchParams(location.search).has('welcome')) {
        document.querySelector('#welcome').textContent = `Welcome, ${user.full_name}! Your account is ready.`;
        toast('Your account is ready!');
    }
    document.querySelector('#user-avatar').textContent = user.full_name.charAt(0);
    document.querySelector('#user-name').textContent = user.full_name;
    document.querySelector('#user-info').innerHTML = `
        <dt class="small text-muted-cc fw-normal">E-mail</dt><dd>${escapeHtml(user.email)}</dd>
        <dt class="small text-muted-cc fw-normal">Phone</dt><dd>${escapeHtml(user.phone)}</dd>`;
    loadRequests();
});
