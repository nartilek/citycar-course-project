# CityCar: car rental website

Live site: https://citycar.onrender.com  
Code: https://github.com/nartilek/citycar-course-project

Course project for **Fundamentals of Web Technologies**.
Topic 13: **Car Rental Website**. A car catalog and a form to send a rental request.

Team: Ali and Nartilek, 2026.

![Home page](docs/screenshots/index.png)

## What the site can do

A guest can look at the car catalog, use search and filters, read reviews and count the price of a trip.
A client can sign up, send a rental request, see the status of the request and write reviews.
An administrator can approve or reject requests and change all data in the admin panel.

The main parts:

| Part | What it does |
|---|---|
| Catalog | 11 cars. Search, filters (class, gearbox, price, seats) and sort. It works with AJAX, the page does not reload. |
| Car page | Photo, specs, rating and reviews. A list of models of the brand from the public NHTSA vPIC API. |
| Rental request | Choose a car, dates and places. The price shows at once. Busy dates show too. Weather for 7 days from the public Open-Meteo API. |
| Sign up | JavaScript checks every field: name, e-mail, phone, age 21+, password strength. The server checks it again. The password is stored as a hash. |
| My account | The list of my requests with status. I can cancel a new request. |
| Design switcher | On the home page: "City", "Night city" and "Mountain trip". Each theme has its own colors, fonts, photo, sizes and cars. |
| About us | A page made with pure CSS (Flexbox, Grid, media queries), no Bootstrap. |
| Admin panel | `/admin`. Create, read, update and delete records in all 7 tables with web forms. |
| Animations | Blocks appear on scroll, numbers count up, cards move on hover, the hero photo zooms slowly. |

## Technologies

| Part | Technologies |
|---|---|
| Client | HTML5, CSS3, JavaScript (ES6, fetch), Bootstrap 5.3, Bootstrap Icons |
| Server | Python 3, Flask, Jinja2 (admin panel), gunicorn (on the public server) |
| Database | SQLite, 7 tables with foreign keys |
| Public APIs | Open-Meteo (weather), NHTSA vPIC (car models) |
| Tests | unittest, 25 automatic tests |
| Hosting | Render.com |

## How to run it on your computer (Windows)

You need Python 3.10 or newer from [python.org](https://www.python.org/downloads/). When you install it, check "Add Python to PATH".

The easy way: open the project folder and double-click **run.bat**. It installs Flask, starts the server and opens the site.

The manual way, in the VS Code terminal:

```bash
pip install -r requirements.txt
python app.py
```

Then open **http://127.0.0.1:5000**.

The first start makes the database with demo data. To go back to the demo data, run `python db.py`.

### Demo accounts (only on your computer)

| Role | E-mail | Password |
|---|---|---|
| Admin | admin@citycar.kz | Admin123 |
| Client | ali@example.com | User12345 |

On the public server the admin password is different. Render makes a random password and keeps it in the `ADMIN_PASSWORD` setting.

### Tests

```bash
python -m unittest -v
```

## Public version (Render)

The site runs on Render.com, so anybody can open it: https://citycar.onrender.com The team laptop is not used and is not open to the internet.

The file `render.yaml` has all settings. Render runs `pip install -r requirements.txt` and then `gunicorn app:app`.
`SECRET_KEY` and `ADMIN_PASSWORD` are random values from Render. They are not in the code.

On the free plan, Render can stop the site after 15 minutes without visitors. The first visit after that takes about 30 seconds.
The free plan also does not keep files, so the database goes back to the demo data after a restart. This is fine for a demo.

## Project structure

```
citycar-course-project/
├── app.py              server: pages, REST API, log in, admin panel (CRUD)
├── db.py               database connection and demo data
├── requirements.txt    Python packages
├── render.yaml         settings for Render.com
├── run.bat             start the site on Windows with one click
├── database/schema.sql 7 tables (CREATE TABLE)
├── templates/admin/    admin panel pages (Jinja2 + Bootstrap)
├── public/             everything the browser opens
│   ├── *.html          10 pages and the 404 page
│   ├── css/style.css   main styles, theme variables, animations
│   ├── css/about.css   pure CSS page: Flexbox, Grid, media queries
│   ├── js/common.js    header, footer, api() helper, scroll animations
│   ├── js/theme.js     design switcher
│   ├── js/catalog.js   catalog and filters
│   ├── js/car.js       car page, reviews, NHTSA API
│   ├── js/booking.js   rental request form
│   ├── js/weather.js   Open-Meteo API
│   └── js/register.js  sign up checks
├── tests/test_app.py   automatic tests
├── tools/              helper to download the car photos
└── docs/               diagrams, wireframes, screenshots, test report, defense notes
```

## Course requirements

| Requirement | Where |
|---|---|
| 5 or more pages | 10 pages in `public/` and the admin panel |
| Bootstrap, no ready template | All pages except `about.html`. We wrote the markup ourselves. |
| Same structure as the wireframes | `docs/wireframes/` and the real pages |
| Sign up: JavaScript checks + database | `js/register.js` → `POST /api/register` → table `users` |
| Page content in the database | cars, categories, places, reviews, page texts (`site_content`) |
| One page with pure CSS: Flexbox, Grid, media queries | `about.html` + `css/about.css` |
| JavaScript changes the design of a page | `index.html` + `js/theme.js` |
| Public API with JavaScript | `js/weather.js` (Open-Meteo), `js/car.js` (NHTSA vPIC) |
| Server scripts in Python | `app.py`, `db.py` |
| Database with 4-5 or more tables | 7 tables, see `docs/diagrams/er.png` |
| Admin panel with CRUD for all tables | `/admin`, `templates/admin/` |
| Data to pages with AJAX | every `js/*.js` file uses `fetch` → `/api/...` |

## Documents

- [Test report](docs/TESTING.md)
- [Notes for the defense](docs/DEFENSE.md)
- Diagrams: [architecture](docs/diagrams/architecture.png), [site map](docs/diagrams/sitemap.png), [ER model](docs/diagrams/er.png)
- [Wireframes](docs/wireframes)

## Photos

All photos come from Wikimedia Commons and have free licences (CC0, CC BY, CC BY-SA or public domain).
The author and the licence of each car photo are on the car page and in `db.py`.
Hero photos: Almaty from Kok-Tobe (Dauren Nabijan, CC0), Al-Farabi Avenue at night (Igors Jefimovs, CC BY 3.0), Big Almaty Lake (Vikas Tanwar, CC BY-SA 4.0).
