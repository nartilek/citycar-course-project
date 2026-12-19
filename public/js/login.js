'use strict';
// Log in: we send the e-mail and the password with AJAX, the server makes a session.

const loginForm = document.querySelector('#login-form');
const loginError = document.querySelector('#login-error');
const next = new URLSearchParams(location.search).get('next') || '';
// We go only to pages of this site after log in (protection from a redirect to another site).
const safeNext = /^(\/admin|[a-z-]+\.html(\?[\w=&%-]*)?)$/.test(next) ? next : '';
if (safeNext) document.querySelector('#register-link').href = 'register.html?next=' + encodeURIComponent(safeNext);

loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    const email = loginForm.email.value.trim();
    const password = loginForm.password.value;
    if (!email || !password) {
        loginError.textContent = 'Please enter your e-mail and password.';
        return;
    }
    try {
        const result = await api('/api/login', { method: 'POST', body: { email, password } });
        location.href = safeNext || (result.role === 'admin' ? '/admin' : 'profile.html');
    } catch (error) {
        loginError.textContent = error.message;
        loginForm.classList.add('is-invalid');
        setTimeout(() => loginForm.classList.remove('is-invalid'), 400);
    }
});
