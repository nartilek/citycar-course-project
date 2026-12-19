-- CityCar database structure (SQLite).
-- 7 tables: users, categories, locations, cars, rental_requests, reviews, site_content.
-- Tables are linked with FOREIGN KEY.

PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS rental_requests;
DROP TABLE IF EXISTS cars;
DROP TABLE IF EXISTS locations;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS site_content;

-- Site users. We keep only a hash of the password.
CREATE TABLE users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name     TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE,
    phone         TEXT    NOT NULL,
    birth_year    INTEGER NOT NULL,
    password_hash TEXT    NOT NULL,
    role          TEXT    NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at    TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- Car classes: economy, comfort, SUV and so on.
CREATE TABLE categories (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT ''
);

-- Places where a client takes and returns a car.
CREATE TABLE locations (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    address       TEXT NOT NULL,
    working_hours TEXT NOT NULL DEFAULT '09:00-21:00'
);

-- Cars in the catalog. Each car has one category.
CREATE TABLE cars (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id   INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    brand         TEXT    NOT NULL,
    model         TEXT    NOT NULL,
    year          INTEGER NOT NULL,
    engine        TEXT    NOT NULL,
    gearbox       TEXT    NOT NULL CHECK (gearbox IN ('Automatic', 'Manual')),
    fuel          TEXT    NOT NULL,
    seats         INTEGER NOT NULL,
    price_per_day INTEGER NOT NULL CHECK (price_per_day > 0),
    image         TEXT    NOT NULL DEFAULT 'images/cars/placeholder.svg',
    image_credit  TEXT    NOT NULL DEFAULT '',
    description   TEXT    NOT NULL DEFAULT '',
    is_available  INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1))
);

-- Rental requests. A request links a user, a car and two locations.
CREATE TABLE rental_requests (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id            INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    car_id             INTEGER NOT NULL REFERENCES cars(id) ON DELETE RESTRICT,
    pickup_location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    return_location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    start_date         TEXT    NOT NULL,
    end_date           TEXT    NOT NULL,
    days               INTEGER NOT NULL,
    total_price        INTEGER NOT NULL,
    comment            TEXT    NOT NULL DEFAULT '',
    status             TEXT    NOT NULL DEFAULT 'new'
                       CHECK (status IN ('new', 'approved', 'rejected', 'completed', 'cancelled')),
    created_at         TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- Reviews about cars (rating from 1 to 5).
CREATE TABLE reviews (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    car_id     INTEGER NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
    rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    text       TEXT    NOT NULL,
    created_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- Texts of site pages (home, about, terms, contacts).
-- Pages load this content with AJAX.
CREATE TABLE site_content (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    slug  TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    body  TEXT NOT NULL
);

CREATE INDEX idx_cars_category ON cars(category_id);
CREATE INDEX idx_requests_car ON rental_requests(car_id, start_date, end_date);
CREATE INDEX idx_reviews_car ON reviews(car_id);
