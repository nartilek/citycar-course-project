# Notes for the defense

The oral defense and the questions give 40 of 100 points. These notes help us explain every part of the project in simple words. Both of us must know the whole project, not only our own part.

## 1. Talk plan (7-10 minutes)

1. Topic (30 s). CityCar is a car rental website for Almaty. A client chooses a car and sends a request. An admin approves it.
2. Technologies (30 s). HTML, CSS, JavaScript and Bootstrap in the browser. Python and Flask on the server. SQLite database. Two public APIs. The site is online on Render.
3. Architecture (1 min). Show the diagram. Browser ↔ JSON with AJAX ↔ Flask ↔ SQL ↔ SQLite.
4. Site map and wireframes (1 min).
5. Demo (4-5 min), in this order:
   - Home page: click the three themes. Colors, fonts, photo, sizes and cars change.
   - Catalog: search "toyota", choose "SUV", move the price slider. Say: "The page does not reload. This is AJAX."
   - Car page: reviews and the NHTSA API block.
   - Sign up: show the errors first, then make an account.
   - Rent a car: choose busy dates (error), then free dates, send, open "My account".
   - About us: make the window small or use the phone mode in DevTools (F12, then Ctrl+Shift+M).
   - Admin panel: approve a request, add a car, edit it, delete it.
6. Database (1 min). Show the ER diagram and the one-to-many links.
7. Tests (30 s). Run `python -m unittest -v`. All 25 tests pass.
8. Limits and next steps (30 s). See part 5.

Before the defense: run `python db.py` to get clean demo data. Check the internet, because Bootstrap, fonts and the APIs come from the internet.

## 2. How each part works

### Client, server and AJAX
The pages in `public/*.html` are plain HTML. They have empty boxes, for example `<div id="cars">`.
When the page opens, JavaScript calls `fetch('/api/cars')`. This is AJAX: a request without page reload.
The server (`app.py`, function `api_cars`) runs an SQL query and sends JSON back.
JavaScript turns the JSON into HTML (function `carCard` in `common.js`) and puts it on the page.
The function `api()` in `common.js` wraps `fetch`: it sends JSON, checks `response.ok` and shows the server error text.

Example, search in the catalog: the user types → `input` event → wait 300 ms → `fetch('/api/cars?q=toyota')` → `WHERE (brand || ' ' || model) LIKE ?` → JSON → new cards → "Found: 3 cars".

### Database (7 tables)
| Table | What it keeps | Links |
|---|---|---|
| users | clients and admins | - |
| categories | Economy, Comfort, SUV, Minivan | - |
| locations | pick-up and return places | - |
| cars | cars | category_id → categories |
| rental_requests | requests | user_id → users, car_id → cars, pickup and return → locations |
| reviews | reviews, rating 1-5 | user_id → users, car_id → cars |
| site_content | page texts | - |

All links are one-to-many. One category has many cars. One car has many requests.
`ON DELETE RESTRICT`: you cannot delete a category if it has cars. The admin panel shows a clear message.
`ON DELETE CASCADE`: if we delete a user, we also delete the user's reviews and requests.
`CHECK`: rating only 1-5, price more than 0, status only from the list.
SQLite does not check foreign keys by default, so `db.connect()` runs `PRAGMA foreign_keys = ON`.

### Sign up and log in
`js/register.js` has an object `rules`. Each field has a function that returns an error text or an empty string.
The error shows when the user leaves the field. After the first try to send, it shows on every key press.
Rules: name 2+ letters; e-mail format; phone `+7` and 10 numbers; age 21+ (rental rule); password 8+ characters with letters and numbers; the two passwords are the same; the terms box is ticked. There is also a password strength bar.
The server (`validate_registration` in `app.py`) checks everything again, because a user can turn off JavaScript. The server also checks that the e-mail is free.
We store only a hash of the password (`generate_password_hash`, scrypt with salt). For log in we use `check_password_hash`.
After log in, the session keeps `user_id`. Flask keeps the session in a signed cookie, so nobody can change it without `SECRET_KEY`.

### Rental request
Cars and places come from the database with AJAX.
The browser counts the price at once (days × price). The server counts it again in `check_rental`, because a user can change the price in the browser. A test checks this.
Checks: the start date is not in the past, 1 to 90 days, the car is free.
Two rentals overlap if `start1 < end2` and `end1 > start2`. A car can be returned and taken again on the same day, because both happen at 10:00.
If the car is busy, the server answers with code 409 (Conflict).

### Admin panel (CRUD)
The dict `TABLES` in `app.py` describes every table: fields, labels, types. One set of functions (`admin_list`, `admin_form`, `admin_delete`) works for all 7 tables. We do not need 28 separate pages.
Create: `/admin/<table>/new`. Read: `/admin/<table>` with search. Update: `/admin/<table>/<id>/edit`. Delete: `POST /admin/<table>/<id>/delete` with `confirm()`.
Table and column names come only from `TABLES` (an allow list). Values go in with `?`. So SQL injection is not possible.
For links (for example the category of a car) the form shows a drop-down list from the other table.
Delete uses POST, not a link, because GET requests must not change data.
The decorator `@admin_required` lets in only users with the role `admin`.

### Pure CSS page (`about.html`, `css/about.css`)
Grid: `.intro` (2 columns), `.stats` (`repeat(4, 1fr)`), `.fleet` (named areas with `grid-template-areas`).
Flexbox: the header (`justify-content: space-between`), the menu, the feature cards (`flex: 1 1 220px`, they wrap by themselves), the places, the team.
Media queries: 992 px → one column intro, numbers 2 × 2; 768 px → "burger" menu (a checkbox, no JavaScript), one column; 480 px → smaller text and spaces.
Animations here are also pure CSS: `@keyframes` for the first screen and `animation-timeline: view()` for blocks on scroll.
Flexbox is for one direction (a row or a column). Grid is for two directions (rows and columns).

### Design switcher (`js/theme.js`)
The object `THEMES` has three themes. Each theme has values for CSS variables (colors, fonts, corner radius, card photo height, title size), a hero photo, texts and a query for the cars.
`applyTheme()` does five things:
1. `document.documentElement.style.setProperty('--cc-primary', ...)` changes the variables, and all CSS uses the new values.
2. `data-bs-theme="dark"` turns on the dark Bootstrap mode for "Night city".
3. It changes the hero photo with a soft fade.
4. It changes the texts and loads other cars: comfort cars at night, SUVs for the mountains.
5. It saves the choice in `localStorage`.
The logo, the layout and the topic stay the same, so the CityCar style stays.

### Animations
`common.js` uses `IntersectionObserver`. When a block with class `.reveal` comes into view, it gets class `.in`, and CSS moves it up and shows it.
The numbers on the home page count up with `requestAnimationFrame`.
The hero photo zooms slowly with `@keyframes ken-burns`.
If a user turns off animations in the system settings, `prefers-reduced-motion` turns them off on our site too.

### Public APIs
Open-Meteo (`js/weather.js`): weather for 7 days for Almaty. The trip days have a frame. If there is snow or frost, the site suggests an SUV. No key is needed.
NHTSA vPIC (`js/car.js`): the list of models of a brand from the USA road safety agency.
Both calls go from the browser with `fetch`. If an API does not answer, the page shows a message and still works. The NHTSA call stops after 8 seconds (`AbortController`).

### Security
| Risk | What we do |
|---|---|
| SQL injection | `?` parameters in all queries; an allow list for sort and table names |
| XSS | `escapeHtml()` and `textContent` in JavaScript; Jinja2 escapes by itself |
| Stolen passwords | only a hash (scrypt with salt) |
| Fake price | the server counts the price |
| Admin panel | `@admin_required` checks the role |
| Redirect to another site | the `next` address on the log in page is checked |
| Cookies | `HttpOnly`, `SameSite=Lax`, `Secure` on the public server |
| Admin password online | Render makes a random password; it is not in the code |

### Hosting
The site is on Render.com. Render takes the code from GitHub, runs `pip install` and starts `gunicorn app:app`.
The laptop is not a server, so nobody from the internet can reach it.

## 3. Questions and answers

**What is AJAX and where do you use it?**
A request to the server without page reload. We use `fetch` in all `js/*.js` files: catalog, reviews, requests, account, page texts, numbers.

**What is the difference between GET and POST?**
GET reads data. The data is in the address and GET must not change anything. POST sends data in the body and changes data: sign up, request, review, delete in the admin panel.

**What is a REST API? Which status codes do you use?**
The server gives data in JSON at addresses like `/api/cars/5`. Codes: 200 OK, 201 Created, 400 wrong data, 401 log in first, 404 not found, 409 conflict (the car is busy).

**Why Python and Flask, not PHP?**
The course allows both. Flask is small: a route is a function with `@app.get`. The code is short and easy to read.

**Why SQLite, not MySQL?**
SQLite does not need a separate server. The database is one file, so the project starts with one command. For a big real site we would use PostgreSQL or MySQL, and the code would change only a little.

**What are a primary key and a foreign key?**
A primary key (PK) is the unique number of a row (`id`). A foreign key (FK) points to a PK in another table, for example `cars.category_id → categories.id`. It does not let us point to a row that does not exist.

**Why do you check data in the browser and on the server?**
The browser check is fast and friendly. But a user can turn off JavaScript or send a request with Postman, so the server check is needed for safety.

**How do you store passwords? Why not md5?**
As a scrypt hash with salt from `werkzeug.security`. You cannot turn a hash back into the password. md5 is very fast, so people can guess passwords in seconds.

**What is a session?**
The server remembers who logged in. After log in it writes `user_id` into a signed cookie. On every request Flask reads it and checks the signature.

**How does the design switcher work?**
See "Design switcher" above: CSS variables with `setProperty`, `data-bs-theme`, a new photo, a new AJAX request for cars, `localStorage`.

**Flexbox or Grid? Show a media query.**
Flexbox is one direction, Grid is two. Example: `@media (max-width: 768px) { ... }` in `about.css`.

**Why is there no Bootstrap on the "About us" page?**
The task says one page must use our own CSS with Flexbox, Grid and media queries. With Bootstrap, Bootstrap would do the responsive layout, not our code.

**How does search work? Why is there no SQL injection?**
`LIKE ?` with the value `%toyota%`. User text never goes into the SQL text. A test checks `' OR 1=1 --`.

**Two clients want the same car on the same dates. What happens?**
The first gets 201. The second gets 409, because the server checks overlapping dates before it saves the request.

**What if the weather API does not answer?**
`try/catch` catches the error. The page shows "The forecast is not available now", and the rest of the page works.

**What is CORS?**
A browser rule. JavaScript can read an answer from another domain only if that domain allows it with the header `Access-Control-Allow-Origin`. Open-Meteo and NHTSA send this header.

**How did you test the project?**
25 automatic tests in `tests/test_app.py`: pages, filters, sign up, log in, requests, dates, reviews, admin rights, CRUD, SQL injection, XSS. We also did 15 manual tests and checked 3 screen sizes. See `TESTING.md`.

**How do you add a new table to the admin panel?**
Add the table to `schema.sql` and add its description to `TABLES`. The list, the forms and delete work at once.

**Why does JavaScript add the header (`common.js`)?**
So we do not copy the same menu into 10 files, and so the header can show the user name and the "Admin" button.

**What is `async/await`?**
A short way to work with Promises. `await fetch(...)` waits for the answer but does not stop the page.

**How is the site online, and is your laptop safe?**
The site runs on a Render server. Render gets the code from GitHub and starts it with gunicorn. Our laptop is not part of it.

## 4. If something goes wrong at the defense

| Problem | Fix |
|---|---|
| `python` is not found | Install Python again with "Add Python to PATH", or use `py app.py` |
| `ModuleNotFoundError: flask` | `pip install -r requirements.txt` |
| The port is busy | Close the old black window, then start `run.bat` again |
| No styles | No internet: Bootstrap comes from a CDN |
| Strange data after tests | `python db.py` gives the demo data again |
| The online site is slow the first time | Render free plan sleeps; wait about 30 seconds |

## 5. Limits and next steps

This is a separate part of the grade, so we say it ourselves:
- The admin uses a file path for car photos. Next step: upload photos in the admin panel.
- The admin forms have no CSRF tokens. `SameSite=Lax` cookies help, but Flask-WTF would be better.
- There is no online payment and no e-mail confirmation.
- SQLite is fine for a demo. For many users at the same time, PostgreSQL is better.
- On the free Render plan the database goes back to the demo data after a restart.
- Bootstrap and fonts come from a CDN, so they need the internet.
