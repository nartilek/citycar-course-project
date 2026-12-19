"""CityCar - server part of the course project (Python + Flask + SQLite).

What this file does:
  1. Sends the HTML pages from the public/ folder.
  2. REST API in JSON (/api/...). Pages get their data with AJAX (fetch).
  3. Sign up, log in and log out (sessions; passwords are stored as a hash).
  4. Admin panel /admin - CRUD (create, read, update, delete) for all tables.

Run on your computer:  python app.py   ->   http://127.0.0.1:5000
Run on a server:       gunicorn app:app
"""
import os
import re
import sqlite3
from datetime import date
from functools import wraps

from flask import (Flask, abort, flash, g, jsonify, redirect, render_template,
                   request, send_from_directory, session, url_for)
from werkzeug.security import check_password_hash, generate_password_hash

import db

app = Flask(__name__, static_folder='public', static_url_path='')
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'citycar-course-project-dev-key')
app.config['DATABASE'] = db.DB_PATH
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'   # the browser does not send our cookie from other sites
app.config['SESSION_COOKIE_HTTPONLY'] = True     # JavaScript cannot read the session cookie
if os.environ.get('RENDER'):                     # on the public server we use HTTPS only
    app.config['SESSION_COOKIE_SECURE'] = True

EMAIL_RE = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$')
PHONE_RE = re.compile(r'^\+7\d{10}$')
DATE_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')
MIN_AGE = 21          # the youngest driver age
MAX_RENT_DAYS = 90    # the longest rental

# A new server has no database file yet, so we make it with the demo data.
if not db.DB_PATH.exists():
    db.init_db()


# ====================== Database ======================

def get_db():
    """One database connection for one request (we keep it in the g object)."""
    if 'db' not in g:
        g.db = db.connect(app.config['DATABASE'])
    return g.db


@app.teardown_appcontext
def close_db(_error):
    conn = g.pop('db', None)
    if conn is not None:
        conn.close()


def rows_to_list(rows):
    """sqlite3.Row -> normal dicts, so we can send them as JSON."""
    return [dict(row) for row in rows]


@app.after_request
def security_headers(response):
    """Simple security headers for every answer."""
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['X-Frame-Options'] = 'SAMEORIGIN'
    response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
    return response


# ====================== Log in and sign up ======================

def current_user():
    """Return the user who is logged in, or None."""
    user_id = session.get('user_id')
    if user_id is None:
        return None
    return get_db().execute(
        'SELECT id, full_name, email, phone, role FROM users WHERE id = ?', (user_id,)).fetchone()


def api_login_required(view):
    """Decorator for the API: without log in it returns error 401."""
    @wraps(view)
    def wrapper(*args, **kwargs):
        if current_user() is None:
            return jsonify(error='Please log in first.'), 401
        return view(*args, **kwargs)
    return wrapper


def admin_required(view):
    """Decorator for the admin panel: only users with the admin role can open it."""
    @wraps(view)
    def wrapper(*args, **kwargs):
        user = current_user()
        if user is None or user['role'] != 'admin':
            return redirect('/login.html?next=/admin')
        return view(*args, **kwargs)
    return wrapper


def validate_registration(data):
    """Check the sign up form on the server. It repeats the checks from register.js,
    because a user can turn off JavaScript or send a request without the form."""
    errors = {}
    full_name = str(data.get('full_name', '')).strip()
    email = str(data.get('email', '')).strip().lower()
    phone = str(data.get('phone', '')).strip()
    password = str(data.get('password', ''))
    birth_year = str(data.get('birth_year', '')).strip()

    if len(full_name) < 2 or len(full_name) > 80:
        errors['full_name'] = 'Enter your full name (2 to 80 letters).'
    if not EMAIL_RE.match(email):
        errors['email'] = 'Enter a correct e-mail.'
    if not PHONE_RE.match(phone):
        errors['phone'] = 'Phone format: +77011234567.'
    if len(password) < 8 or not re.search(r'[A-Za-z]', password) or not re.search(r'\d', password):
        errors['password'] = 'Password: 8 or more characters, letters and numbers.'
    if data.get('confirm_password') is not None and data.get('confirm_password') != password:
        errors['confirm_password'] = 'The passwords are not the same.'
    if not birth_year.isdigit() or not 1900 <= int(birth_year) <= date.today().year:
        errors['birth_year'] = 'Enter a correct year of birth.'
    elif date.today().year - int(birth_year) < MIN_AGE:
        errors['birth_year'] = f'You must be {MIN_AGE} or older to rent a car.'
    return errors, dict(full_name=full_name, email=email, phone=phone,
                        password=password, birth_year=birth_year)


@app.post('/api/register')
def api_register():
    data = request.get_json(silent=True) or {}
    errors, clean = validate_registration(data)
    conn = get_db()
    if 'email' not in errors and conn.execute(
            'SELECT 1 FROM users WHERE email = ?', (clean['email'],)).fetchone():
        errors['email'] = 'A user with this e-mail already exists.'
    if errors:
        return jsonify(errors=errors), 400

    cur = conn.execute(
        'INSERT INTO users (full_name, email, phone, birth_year, password_hash) VALUES (?, ?, ?, ?, ?)',
        (clean['full_name'], clean['email'], clean['phone'], int(clean['birth_year']),
         generate_password_hash(clean['password'])))
    conn.commit()
    session.clear()
    session['user_id'] = cur.lastrowid
    return jsonify(message='Your account is ready.', user={'name': clean['full_name']}), 201


@app.post('/api/login')
def api_login():
    data = request.get_json(silent=True) or {}
    email = str(data.get('email', '')).strip().lower()
    password = str(data.get('password', ''))
    user = get_db().execute('SELECT * FROM users WHERE email = ?', (email,)).fetchone()
    # One message for both cases, so nobody can learn which e-mails exist.
    if user is None or not check_password_hash(user['password_hash'], password):
        return jsonify(error='Wrong e-mail or password.'), 401
    session.clear()
    session['user_id'] = user['id']
    return jsonify(message='You are logged in.', role=user['role'])


@app.post('/api/logout')
def api_logout():
    session.clear()
    return jsonify(message='You are logged out.')


@app.get('/logout')
def logout():
    session.clear()
    return redirect('/')


@app.get('/api/me')
def api_me():
    user = current_user()
    return jsonify(user=dict(user) if user else None)


# ====================== API for the site pages (AJAX) ======================

CAR_SELECT = '''
    SELECT cars.*, categories.name AS category,
           ROUND(AVG(reviews.rating), 1) AS rating, COUNT(reviews.id) AS reviews_count
    FROM cars
    JOIN categories ON categories.id = cars.category_id
    LEFT JOIN reviews ON reviews.car_id = cars.id
'''
SORTS = {  # allowed sort orders: we never put user text into ORDER BY
    'price_asc': 'cars.price_per_day ASC',
    'price_desc': 'cars.price_per_day DESC',
    'rating': 'rating DESC, reviews_count DESC',
    'year': 'cars.year DESC',
}


@app.get('/api/cars')
def api_cars():
    """Car catalog with search and filters. All values go into SQL as parameters (?)."""
    where, params = ['cars.is_available = 1'], []
    q = request.args.get('q', '').strip()
    if q:
        where.append("(cars.brand || ' ' || cars.model) LIKE ?")
        params.append(f'%{q}%')
    if request.args.get('category', '').isdigit():
        where.append('cars.category_id = ?')
        params.append(int(request.args['category']))
    if request.args.get('gearbox') in ('Automatic', 'Manual'):
        where.append('cars.gearbox = ?')
        params.append(request.args['gearbox'])
    if request.args.get('max_price', '').isdigit():
        where.append('cars.price_per_day <= ?')
        params.append(int(request.args['max_price']))
    if request.args.get('seats', '').isdigit():
        where.append('cars.seats >= ?')
        params.append(int(request.args['seats']))
    order = SORTS.get(request.args.get('sort'), 'cars.price_per_day ASC')
    limit = request.args.get('limit', '')
    sql = f'{CAR_SELECT} WHERE {" AND ".join(where)} GROUP BY cars.id ORDER BY {order}'
    if limit.isdigit():
        sql += ' LIMIT ?'
        params.append(int(limit))
    return jsonify(cars=rows_to_list(get_db().execute(sql, params)))


@app.get('/api/cars/<int:car_id>')
def api_car(car_id):
    car = get_db().execute(f'{CAR_SELECT} WHERE cars.id = ? GROUP BY cars.id', (car_id,)).fetchone()
    if car is None:
        return jsonify(error='We could not find this car.'), 404
    return jsonify(car=dict(car))


@app.get('/api/cars/<int:car_id>/reviews')
def api_car_reviews(car_id):
    rows = get_db().execute('''
        SELECT reviews.id, reviews.rating, reviews.text, reviews.created_at, users.full_name AS author
        FROM reviews JOIN users ON users.id = reviews.user_id
        WHERE reviews.car_id = ? ORDER BY reviews.created_at DESC, reviews.id DESC''', (car_id,))
    return jsonify(reviews=rows_to_list(rows))


@app.get('/api/reviews/latest')
def api_latest_reviews():
    """The newest good reviews for the home page."""
    rows = get_db().execute('''
        SELECT reviews.rating, reviews.text, users.full_name AS author,
               cars.brand || ' ' || cars.model AS car, cars.id AS car_id
        FROM reviews JOIN users ON users.id = reviews.user_id JOIN cars ON cars.id = reviews.car_id
        WHERE reviews.rating >= 4 ORDER BY reviews.id DESC LIMIT 3''')
    return jsonify(reviews=rows_to_list(rows))


@app.get('/api/cars/<int:car_id>/busy')
def api_car_busy(car_id):
    """Busy dates of a car. The booking page shows them."""
    rows = get_db().execute('''
        SELECT start_date, end_date FROM rental_requests
        WHERE car_id = ? AND status IN ('new', 'approved') AND end_date >= date('now', 'localtime')
        ORDER BY start_date''', (car_id,))
    return jsonify(busy=rows_to_list(rows))


@app.post('/api/reviews')
@api_login_required
def api_add_review():
    data = request.get_json(silent=True) or {}
    text = str(data.get('text', '')).strip()
    try:
        car_id, rating = int(data.get('car_id')), int(data.get('rating'))
    except (TypeError, ValueError):
        return jsonify(error='Wrong review data.'), 400
    if not 1 <= rating <= 5:
        return jsonify(error='The rating must be from 1 to 5.'), 400
    if not 5 <= len(text) <= 500:
        return jsonify(error='The review must have 5 to 500 characters.'), 400
    conn = get_db()
    if conn.execute('SELECT 1 FROM cars WHERE id = ?', (car_id,)).fetchone() is None:
        return jsonify(error='We could not find this car.'), 404
    conn.execute('INSERT INTO reviews (user_id, car_id, rating, text) VALUES (?, ?, ?, ?)',
                 (session['user_id'], car_id, rating, text))
    conn.commit()
    return jsonify(message='Thank you for your review!'), 201


@app.get('/api/categories')
def api_categories():
    rows = get_db().execute('''
        SELECT categories.*, COUNT(cars.id) AS cars_count FROM categories
        LEFT JOIN cars ON cars.category_id = categories.id AND cars.is_available = 1
        GROUP BY categories.id ORDER BY categories.id''')
    return jsonify(categories=rows_to_list(rows))


@app.get('/api/locations')
def api_locations():
    return jsonify(locations=rows_to_list(get_db().execute('SELECT * FROM locations ORDER BY id')))


@app.get('/api/content/<slug>')
def api_content(slug):
    row = get_db().execute('SELECT title, body FROM site_content WHERE slug = ?', (slug,)).fetchone()
    if row is None:
        return jsonify(error='Page not found.'), 404
    return jsonify(content=dict(row))


@app.get('/api/stats')
def api_stats():
    conn = get_db()
    return jsonify(
        cars=conn.execute('SELECT COUNT(*) FROM cars WHERE is_available = 1').fetchone()[0],
        locations=conn.execute('SELECT COUNT(*) FROM locations').fetchone()[0],
        rating=conn.execute('SELECT ROUND(AVG(rating), 1) FROM reviews').fetchone()[0] or 0,
        clients=conn.execute("SELECT COUNT(*) FROM users WHERE role = 'user'").fetchone()[0],
    )


def parse_date(value):
    if not isinstance(value, str) or not DATE_RE.match(value):
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def check_rental(conn, car_id, pickup_id, return_id, start_raw, end_raw, ignore_request_id=None):
    """Check a rental request. Returns (error, data).
    The server counts the price itself: we do not trust a price from the browser."""
    car = conn.execute('SELECT * FROM cars WHERE id = ?', (car_id,)).fetchone()
    if car is None or not car['is_available']:
        return 'This car is not available.', None
    for loc in (pickup_id, return_id):
        if conn.execute('SELECT 1 FROM locations WHERE id = ?', (loc,)).fetchone() is None:
            return 'Choose pick-up and return places from the list.', None
    start, end = parse_date(start_raw), parse_date(end_raw)
    if start is None or end is None:
        return 'Enter dates in the format YYYY-MM-DD.', None
    if ignore_request_id is None and start < date.today():
        return 'The start date cannot be in the past.', None
    days = (end - start).days
    if days < 1:
        return 'The return date must be after the start date.', None
    if days > MAX_RENT_DAYS:
        return f'You can rent a car for {MAX_RENT_DAYS} days or less.', None
    # Two rentals [s1, e1) and [s2, e2) overlap when s1 < e2 and e1 > s2.
    overlap = conn.execute('''
        SELECT 1 FROM rental_requests
        WHERE car_id = ? AND status IN ('new', 'approved') AND start_date < ? AND end_date > ? AND id != ?''',
        (car_id, end.isoformat(), start.isoformat(), ignore_request_id or 0)).fetchone()
    if overlap:
        return 'This car is already booked for these dates. Please choose other dates.', None
    return None, dict(days=days, total=days * car['price_per_day'],
                      start=start.isoformat(), end=end.isoformat())


@app.post('/api/rental-requests')
@api_login_required
def api_create_request():
    data = request.get_json(silent=True) or {}
    try:
        car_id = int(data.get('car_id'))
        pickup_id, return_id = int(data.get('pickup_location_id')), int(data.get('return_location_id'))
    except (TypeError, ValueError):
        return jsonify(error='Choose a car and the pick-up and return places.'), 400
    comment = str(data.get('comment', '')).strip()[:300]
    conn = get_db()
    error, info = check_rental(conn, car_id, pickup_id, return_id, data.get('start_date'), data.get('end_date'))
    if error:
        return jsonify(error=error), 409 if 'booked' in error else 400
    cur = conn.execute('''
        INSERT INTO rental_requests (user_id, car_id, pickup_location_id, return_location_id,
                                     start_date, end_date, days, total_price, comment)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)''',
        (session['user_id'], car_id, pickup_id, return_id, info['start'], info['end'],
         info['days'], info['total'], comment))
    conn.commit()
    return jsonify(message='Request sent.', id=cur.lastrowid, days=info['days'], total=info['total']), 201


@app.get('/api/my/requests')
@api_login_required
def api_my_requests():
    rows = get_db().execute('''
        SELECT r.id, r.start_date, r.end_date, r.days, r.total_price, r.status, r.comment, r.created_at,
               cars.brand || ' ' || cars.model AS car, cars.image,
               p.name AS pickup, ret.name AS return_location
        FROM rental_requests r
        JOIN cars ON cars.id = r.car_id
        JOIN locations p ON p.id = r.pickup_location_id
        JOIN locations ret ON ret.id = r.return_location_id
        WHERE r.user_id = ? ORDER BY r.created_at DESC, r.id DESC''', (session['user_id'],))
    return jsonify(requests=rows_to_list(rows))


@app.post('/api/my/requests/<int:request_id>/cancel')
@api_login_required
def api_cancel_request(request_id):
    conn = get_db()
    cur = conn.execute(
        "UPDATE rental_requests SET status = 'cancelled' WHERE id = ? AND user_id = ? AND status = 'new'",
        (request_id, session['user_id']))
    conn.commit()
    if cur.rowcount == 0:
        return jsonify(error='You can cancel only your own new request.'), 400
    return jsonify(message='Request cancelled.')


# ====================== Admin panel (CRUD) ======================
# This dict describes every table for one common CRUD code.
# Table and column names come only from here (an allow list), and form values
# go into SQL as parameters (?), so SQL injection is not possible.
# Field types: text, textarea, number, email, date, select (list of values), fk (link to another table).

TABLES = {
    'cars': {
        'title': 'Cars',
        'list': ['id', 'brand', 'model', 'category_id', 'year', 'price_per_day', 'is_available'],
        'fields': [
            ('category_id', 'Category', 'fk', ('categories', 'name')),
            ('brand', 'Brand', 'text', None),
            ('model', 'Model', 'text', None),
            ('year', 'Year', 'number', (1990, 2027)),
            ('engine', 'Engine', 'text', None),
            ('gearbox', 'Gearbox', 'select', ['Automatic', 'Manual']),
            ('fuel', 'Fuel', 'select', ['Petrol', 'Diesel', 'Hybrid', 'Electric']),
            ('seats', 'Seats', 'number', (2, 9)),
            ('price_per_day', 'Price per day, ₸', 'number', (1000, 500000)),
            ('image', 'Photo path (images/cars/...)', 'text', None),
            ('image_credit', 'Photo author / licence', 'text', 'optional'),
            ('description', 'Description', 'textarea', None),
            ('is_available', 'Available (1 = yes, 0 = no)', 'select', ['1', '0']),
        ],
    },
    'categories': {
        'title': 'Categories',
        'list': ['id', 'name', 'description'],
        'fields': [
            ('name', 'Name', 'text', None),
            ('description', 'Description', 'textarea', None),
        ],
    },
    'locations': {
        'title': 'Locations',
        'list': ['id', 'name', 'address', 'working_hours'],
        'fields': [
            ('name', 'Name', 'text', None),
            ('address', 'Address', 'text', None),
            ('working_hours', 'Opening hours', 'text', None),
        ],
    },
    'rental_requests': {
        'title': 'Rental requests',
        'list': ['id', 'user_id', 'car_id', 'start_date', 'end_date', 'total_price', 'status'],
        'fields': [
            ('user_id', 'Client', 'fk', ('users', 'full_name')),
            ('car_id', 'Car', 'fk', ('cars', "brand || ' ' || model")),
            ('pickup_location_id', 'Pick-up place', 'fk', ('locations', 'name')),
            ('return_location_id', 'Return place', 'fk', ('locations', 'name')),
            ('start_date', 'Start date', 'date', None),
            ('end_date', 'Return date', 'date', None),
            ('comment', 'Comment', 'textarea', 'optional'),
            ('status', 'Status', 'select', ['new', 'approved', 'rejected', 'completed', 'cancelled']),
        ],
    },
    'reviews': {
        'title': 'Reviews',
        'list': ['id', 'user_id', 'car_id', 'rating', 'text', 'created_at'],
        'fields': [
            ('user_id', 'Author', 'fk', ('users', 'full_name')),
            ('car_id', 'Car', 'fk', ('cars', "brand || ' ' || model")),
            ('rating', 'Rating', 'number', (1, 5)),
            ('text', 'Text', 'textarea', None),
        ],
    },
    'users': {
        'title': 'Users',
        'list': ['id', 'full_name', 'email', 'phone', 'role', 'created_at'],
        'fields': [
            ('full_name', 'Full name', 'text', None),
            ('email', 'E-mail', 'email', None),
            ('phone', 'Phone (+77...)', 'text', None),
            ('birth_year', 'Year of birth', 'number', (1900, date.today().year - MIN_AGE)),
            ('role', 'Role', 'select', ['user', 'admin']),
        ],
    },
    'site_content': {
        'title': 'Page texts',
        'list': ['id', 'slug', 'title', 'body'],
        'fields': [
            ('slug', 'Key (home-hero, about, terms, contacts)', 'text', None),
            ('title', 'Title', 'text', None),
            ('body', 'Text (one paragraph on each line)', 'textarea', None),
        ],
    },
}

STATUS_LABELS = {'new': 'New', 'approved': 'Approved', 'rejected': 'Rejected',
                 'completed': 'Completed', 'cancelled': 'Cancelled'}


def table_or_404(name):
    if name not in TABLES:
        abort(404)
    return TABLES[name]


def fk_options(conn, config):
    """For link fields, load the options of the drop-down list: {field: [(id, label), ...]}."""
    options = {}
    for name, _label, kind, extra in config['fields']:
        if kind == 'fk':
            ref_table, label_sql = extra
            options[name] = [tuple(r) for r in conn.execute(
                f'SELECT id, {label_sql} FROM {ref_table} ORDER BY id')]
    return options


def read_form(table, config, is_new):
    """Read and check the form data. Returns (errors, values)."""
    errors, values = [], {}
    for name, label, kind, extra in config['fields']:
        raw = request.form.get(name, '').strip()
        if raw == '' and extra != 'optional':
            errors.append(f'Please fill in "{label}".')
            continue
        if kind in ('number', 'fk'):
            if not raw.lstrip('-').isdigit():
                errors.append(f'"{label}" must be a number.')
                continue
            value = int(raw)
            if kind == 'number' and isinstance(extra, tuple) and not extra[0] <= value <= extra[1]:
                errors.append(f'"{label}": use a number from {extra[0]} to {extra[1]}.')
            values[name] = value
        elif kind == 'select' and raw not in extra:
            errors.append(f'Choose "{label}" from the list.')
        elif kind == 'email' and not EMAIL_RE.match(raw):
            errors.append('Enter a correct e-mail.')
        elif kind == 'date' and parse_date(raw) is None:
            errors.append(f'"{label}": wrong date.')
        else:
            values[name] = int(raw) if kind == 'select' and raw.isdigit() else raw

    if table == 'users':
        if 'phone' in values and not PHONE_RE.match(values['phone']):
            errors.append('Phone format: +77011234567.')
        password = request.form.get('password', '')
        if is_new or password:
            if len(password) < 8:
                errors.append('Password: 8 or more characters.')
            else:
                values['password_hash'] = generate_password_hash(password)
    return errors, values


@app.get('/admin')
@admin_required
def admin_dashboard():
    conn = get_db()
    counts = {name: conn.execute(f'SELECT COUNT(*) FROM {name}').fetchone()[0] for name in TABLES}
    new_requests = conn.execute('''
        SELECT r.id, r.start_date, r.end_date, r.total_price, users.full_name, cars.brand || ' ' || cars.model AS car
        FROM rental_requests r JOIN users ON users.id = r.user_id JOIN cars ON cars.id = r.car_id
        WHERE r.status = 'new' ORDER BY r.start_date''').fetchall()
    return render_template('admin/dashboard.html', tables=TABLES, counts=counts,
                           new_requests=new_requests, user=current_user())


@app.post('/admin/requests/<int:request_id>/status')
@admin_required
def admin_set_status(request_id):
    """Approve or reject a request from the dashboard with one click."""
    status = request.form.get('status')
    if status in ('approved', 'rejected'):
        conn = get_db()
        conn.execute('UPDATE rental_requests SET status = ? WHERE id = ?', (status, request_id))
        conn.commit()
        flash(f'Request #{request_id}: {STATUS_LABELS[status].lower()}.', 'success')
    return redirect(url_for('admin_dashboard'))


def field_labels(config):
    labels = {'id': '#', 'created_at': 'Created'}
    labels.update({name: label for name, label, _k, _e in config['fields']})
    return labels


@app.get('/admin/<table>')
@admin_required
def admin_list(table):
    config = table_or_404(table)
    conn = get_db()
    q = request.args.get('q', '').strip()
    columns = config['list']
    sql = f'SELECT {", ".join(columns)} FROM {table}'
    params = []
    if q:  # search in all columns of the list
        sql += ' WHERE ' + ' OR '.join(f'CAST({c} AS TEXT) LIKE ?' for c in columns)
        params = [f'%{q}%'] * len(columns)
    rows = conn.execute(sql + ' ORDER BY id DESC', params).fetchall()
    options = {name: dict(values) for name, values in fk_options(conn, config).items()}
    return render_template('admin/list.html', table=table, config=config, rows=rows, columns=columns,
                           labels=field_labels(config), options=options, q=q, tables=TABLES,
                           status_labels=STATUS_LABELS, user=current_user())


@app.route('/admin/<table>/new', methods=['GET', 'POST'])
@app.route('/admin/<table>/<int:row_id>/edit', methods=['GET', 'POST'])
@admin_required
def admin_form(table, row_id=None):
    config = table_or_404(table)
    conn = get_db()
    row = None
    if row_id is not None:
        row = conn.execute(f'SELECT * FROM {table} WHERE id = ?', (row_id,)).fetchone()
        if row is None:
            abort(404)

    if request.method == 'POST':
        errors, values = read_form(table, config, is_new=row is None)
        if table == 'rental_requests' and not errors:
            # Days and total price are counted again from the dates and the car price.
            error, info = check_rental(conn, values['car_id'], values['pickup_location_id'],
                                       values['return_location_id'], values['start_date'],
                                       values['end_date'], ignore_request_id=row_id or -1)
            if error and not (values['status'] in ('rejected', 'cancelled', 'completed') and 'booked' in error):
                errors.append(error)
            elif info:
                values.update(days=info['days'], total_price=info['total'])
        if not errors:
            try:
                names = list(values)
                if row is None:
                    conn.execute(f'INSERT INTO {table} ({", ".join(names)}) VALUES ({", ".join("?" * len(names))})',
                                 [values[n] for n in names])
                    flash('Record added.', 'success')
                else:
                    conn.execute(f'UPDATE {table} SET {", ".join(n + " = ?" for n in names)} WHERE id = ?',
                                 [values[n] for n in names] + [row_id])
                    flash('Changes saved.', 'success')
                conn.commit()
                return redirect(url_for('admin_list', table=table))
            except sqlite3.IntegrityError as exc:
                errors.append(integrity_message(exc))
        for message in errors:
            flash(message, 'danger')
        row = {**(dict(row) if row else {}), **request.form.to_dict()}

    return render_template('admin/form.html', table=table, config=config, row=row, row_id=row_id,
                           options=fk_options(conn, config), tables=TABLES,
                           status_labels=STATUS_LABELS, user=current_user())


@app.post('/admin/<table>/<int:row_id>/delete')
@admin_required
def admin_delete(table, row_id):
    table_or_404(table)
    conn = get_db()
    if table == 'users' and row_id == session.get('user_id'):
        flash('You cannot delete your own account.', 'danger')
        return redirect(url_for('admin_list', table=table))
    try:
        conn.execute(f'DELETE FROM {table} WHERE id = ?', (row_id,))
        conn.commit()
        flash(f'Record #{row_id} deleted.', 'success')
    except sqlite3.IntegrityError as exc:
        flash(integrity_message(exc), 'danger')
    return redirect(url_for('admin_list', table=table))


def integrity_message(exc):
    """A clear message instead of a technical SQLite error."""
    text = str(exc)
    if 'UNIQUE' in text:
        return 'This record already exists (the value must be unique).'
    if 'FOREIGN KEY' in text:
        return 'You cannot delete this record: other data uses it (for example, cars or requests).'
    return 'The database did not accept this data.'


# ====================== Pages ======================

@app.get('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')


@app.errorhandler(404)
def not_found(_error):
    if request.path.startswith('/api/'):
        return jsonify(error='Not found.'), 404
    return send_from_directory(app.static_folder, '404.html'), 404


if __name__ == '__main__':
    app.run(debug=os.environ.get('FLASK_DEBUG') == '1')
