'use strict';
// Design switcher for the home page (course task: JavaScript changes colors, fonts,
// images, sizes of elements and the content of one page).
//
// How it works: every theme has values for the CSS variables (--cc-...),
// its own fonts, a hero photo and its own text. applyTheme() writes the values to <html>,
// changes the photo with a soft fade, changes the text and loads a new set of cars.
// The logo, the layout and the CityCar style stay the same.

const THEMES = {
    city: {
        label: 'City',
        swatch: '#2f7df6',
        bootstrap: 'light',
        vars: {
            '--cc-primary': '#1e324d', '--cc-primary-hover': '#2a4466', '--cc-accent': '#2f7df6',
            '--cc-button': '#1e324d', '--cc-button-text': '#ffffff',
            '--cc-bg': '#f4f6f9', '--cc-surface': '#ffffff', '--cc-text': '#1f2a37', '--cc-muted': '#5b6b7e',
            '--cc-border': '#dde3ea', '--cc-soft': '#e8eef5', '--cc-hero-overlay': 'rgba(14, 26, 43, .62)',
            '--cc-font': "'Inter', Arial, sans-serif", '--cc-heading-font': "'Manrope', 'Inter', Arial, sans-serif",
            '--cc-radius': '14px', '--cc-card-img-h': '210px', '--cc-hero-title': '3.6rem', '--cc-base-size': '16px',
        },
        image: 'images/hero/almaty-day.jpg',
        imageAlt: 'Almaty city in the day, view from Kok-Tobe hill',
        credit: 'Photo: Dauren Nabijan / Wikimedia Commons, CC0',
        eyebrow: 'CityCar · Almaty',
        tagline: null,  // null = we use the text from the database
        featuredTitle: 'Popular cars',
        featuredText: 'Our clients like these cars the most.',
        featuredQuery: 'sort=rating&limit=3',
    },
    night: {
        label: 'Night city',
        swatch: '#f5b041',
        bootstrap: 'dark',
        vars: {
            '--cc-primary': '#0f1a2c', '--cc-primary-hover': '#d99a2b', '--cc-accent': '#f5b041',
            '--cc-button': '#f5b041', '--cc-button-text': '#111a2b',
            '--cc-bg': '#0b111c', '--cc-surface': '#141e30', '--cc-text': '#e8ecf3', '--cc-muted': '#9aa8bd',
            '--cc-border': '#26344d', '--cc-soft': '#1c2940', '--cc-hero-overlay': 'rgba(5, 8, 15, .7)',
            '--cc-font': "'Space Grotesk', Arial, sans-serif", '--cc-heading-font': "'Space Grotesk', Arial, sans-serif",
            '--cc-radius': '22px', '--cc-card-img-h': '230px', '--cc-hero-title': '4rem', '--cc-base-size': '16px',
        },
        image: 'images/hero/almaty-night.jpg',
        imageAlt: 'Al-Farabi Avenue in Almaty at night with city lights',
        credit: 'Photo: Igors Jefimovs / Wikimedia Commons, CC BY 3.0',
        eyebrow: 'CityCar · Night',
        tagline: 'A late meeting or a night flight? You can get a comfort car at the airport 24 hours a day.',
        featuredTitle: 'Comfort cars for the evening',
        featuredText: 'Quiet and big sedans for business and airport trips.',
        featuredQuery: 'category=2&sort=price_desc&limit=3',
    },
    mountains: {
        label: 'Mountain trip',
        swatch: '#1f8a70',
        bootstrap: 'light',
        vars: {
            '--cc-primary': '#1f4f46', '--cc-primary-hover': '#28655a', '--cc-accent': '#1f8a70',
            '--cc-button': '#1f4f46', '--cc-button-text': '#ffffff',
            '--cc-bg': '#f2f6f2', '--cc-surface': '#ffffff', '--cc-text': '#22302b', '--cc-muted': '#5d7068',
            '--cc-border': '#cfdcd4', '--cc-soft': '#e3ede6', '--cc-hero-overlay': 'rgba(15, 45, 38, .6)',
            '--cc-font': "'Nunito Sans', Arial, sans-serif", '--cc-heading-font': "'Lora', Georgia, serif",
            '--cc-radius': '4px', '--cc-card-img-h': '190px', '--cc-hero-title': '3.3rem', '--cc-base-size': '15px',
        },
        image: 'images/hero/almaty-lake.jpg',
        imageAlt: 'Big Almaty Lake in the mountains with snow',
        credit: 'Photo: Vikas Tanwar / Wikimedia Commons, CC BY-SA 4.0',
        eyebrow: 'Medeu · Shymbulak · Big Almaty Lake',
        tagline: 'Mountain roads need a strong car. Take an SUV with high ground clearance.',
        featuredTitle: 'SUVs for the mountains',
        featuredText: 'All-wheel drive and a big boot for skis and bags.',
        featuredQuery: 'category=3&sort=rating&limit=3',
    },
};
const THEME_KEY = 'citycar-theme';

function savedTheme() {
    try {
        return localStorage.getItem(THEME_KEY);
    } catch {
        return null;  // localStorage can be closed, for example in private mode
    }
}

// Change the hero photo with a soft fade: the new photo is under the old one, the old one fades out.
function swapHeroImage(theme) {
    const box = document.querySelector('#hero-bg');
    const old = box.querySelector('img');
    if (old && old.getAttribute('src') === theme.image) return;
    const img = new Image();
    img.src = theme.image;
    img.alt = theme.imageAlt;
    img.id = 'hero-image';
    const show = () => {
        box.prepend(img);
        if (old) {
            old.classList.add('fade-out');
            setTimeout(() => old.remove(), 900);
        }
    };
    if (img.complete) show(); else img.onload = show;
    document.querySelector('#photo-note').textContent = theme.credit;
}

function applyTheme(name) {
    const theme = THEMES[name] || THEMES.city;
    const root = document.documentElement;

    // 1. Colors, fonts, corner radius and sizes: CSS variables.
    for (const [property, value] of Object.entries(theme.vars)) {
        root.style.setProperty(property, value);
    }
    // 2. Light or dark Bootstrap mode.
    root.setAttribute('data-bs-theme', theme.bootstrap);
    root.dataset.theme = name;

    // 3. Hero photo.
    swapHeroImage(theme);

    // 4. Text for this theme (it is still about car rental).
    document.querySelector('#hero-eyebrow').textContent = theme.eyebrow;
    const tagline = document.querySelector('#hero-text');
    tagline.textContent = theme.tagline ?? tagline.dataset.original ?? tagline.textContent;
    document.querySelector('#featured-title').textContent = theme.featuredTitle;
    document.querySelector('#featured-text').textContent = theme.featuredText;
    loadFeatured(theme.featuredQuery);  // function from home.js

    // 5. Active button and saving the choice.
    document.querySelectorAll('[data-theme-button]').forEach(button => {
        const active = button.dataset.themeButton === name;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', active);
    });
    try {
        localStorage.setItem(THEME_KEY, name);
    } catch {
        /* the choice is just not saved */
    }
}

function initThemeSwitcher() {
    const container = document.querySelector('#theme-switcher');
    container.innerHTML = Object.entries(THEMES).map(([name, theme]) => `
        <button type="button" class="btn btn-sm" data-theme-button="${name}" aria-pressed="false">
            <span class="theme-swatch" style="background:${theme.swatch}"></span>${theme.label}
        </button>`).join('');
    container.addEventListener('click', event => {
        const button = event.target.closest('[data-theme-button]');
        if (button) applyTheme(button.dataset.themeButton);
    });
    applyTheme(THEMES[savedTheme()] ? savedTheme() : 'city');
}
