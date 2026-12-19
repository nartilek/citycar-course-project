'use strict';
// Sign up: JavaScript checks the data before we send it to the server.
// An error shows under the field when the user leaves the field (focusout),
// and after the first try to send - on every key press.
// The server repeats the same checks (app.py -> validate_registration).

const registerForm = document.querySelector('#register-form');
const MIN_AGE = 21;
let submitted = false;

// Rules: for every field a function returns an error text or ''.
// Names can be in English, Russian or Kazakh letters.
const rules = {
    full_name: value => {
        value = value.trim();
        if (value.length < 2) return 'Enter your full name (2 or more letters).';
        if (value.length > 80) return 'The name is too long (80 letters or less).';
        if (!/^[A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі\s'-]+$/.test(value)) return 'Use only letters, spaces and "-".';
        return '';
    },
    email: value => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) ? '' : 'Enter a correct e-mail, for example name@mail.kz.',
    phone: value => /^\+7\d{10}$/.test(value.trim()) ? '' : 'Use +7 and 10 numbers, for example +77011234567.',
    birth_year: value => {
        const year = Number(value);
        const now = new Date().getFullYear();
        if (!/^\d{4}$/.test(value) || year < 1900 || year > now) return 'Enter a year with 4 numbers.';
        if (now - year < MIN_AGE) return `You must be ${MIN_AGE} or older to rent a car.`;
        return '';
    },
    password: value => {
        if (value.length < 8) return 'The password must have 8 or more characters.';
        if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'Use letters and numbers in the password.';
        return '';
    },
    confirm_password: value => value && value === registerForm.password.value ? '' : 'The passwords are not the same.',
    terms: (_value, input) => input.checked ? '' : 'Please agree to the rental terms.',
};

function showError(name, message) {
    const input = registerForm.elements[name];
    document.querySelector(`#${name}-error`).textContent = message;
    input.classList.toggle('is-invalid', message !== '');
    input.classList.toggle('is-valid', message === '' && input.type !== 'checkbox');
    input.setAttribute('aria-invalid', message !== '');
}

function validateField(name) {
    const input = registerForm.elements[name];
    const message = rules[name](input.value, input);
    showError(name, message);
    return message === '';
}

function validateAll() {
    // We check all fields (not only until the first error) to show all errors at once.
    return Object.keys(rules).map(validateField).every(Boolean);
}

// Password strength bar.
function updateMeter() {
    const value = registerForm.password.value;
    let score = 0;
    if (value.length >= 8) score++;
    if (value.length >= 12) score++;
    if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
    if (/\d/.test(value)) score++;
    if (/[^A-Za-z0-9]/.test(value)) score++;
    const colors = ['#dc3545', '#dc3545', '#fd7e14', '#ffc107', '#198754', '#198754'];
    const meter = document.querySelector('#password-meter');
    meter.style.width = `${score * 20}%`;
    meter.style.backgroundColor = colors[score];
}

registerForm.addEventListener('focusout', event => {
    if (rules[event.target.name] && event.target.value !== '') validateField(event.target.name);
});
registerForm.addEventListener('input', event => {
    const name = event.target.name;
    if (name === 'password') updateMeter();
    if (submitted && rules[name]) validateField(name);
    if (name === 'password' && registerForm.confirm_password.value) validateField('confirm_password');
    document.querySelector('#form-error').textContent = '';
});

registerForm.addEventListener('submit', async event => {
    event.preventDefault();
    submitted = true;
    if (!validateAll()) {
        registerForm.querySelector('.is-invalid')?.focus();
        return;
    }
    const data = Object.fromEntries(new FormData(registerForm));
    delete data.terms;
    const button = registerForm.querySelector('button');
    button.disabled = true;
    try {
        await api('/api/register', { method: 'POST', body: data });
        const next = new URLSearchParams(location.search).get('next');
        location.href = next && /^[a-z-]+\.html/.test(next) ? next : 'profile.html?welcome=1';
    } catch (error) {
        // Server errors (for example, the e-mail is taken) show under the right field.
        if (error.data && error.data.errors) {
            for (const [name, message] of Object.entries(error.data.errors)) showError(name, message);
        } else {
            document.querySelector('#form-error').textContent = error.message;
        }
    } finally {
        button.disabled = false;
    }
});
