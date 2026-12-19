"""Database helper: connection to SQLite and demo data.

Run:  python db.py   - creates database/citycar.db again (all data goes back to the demo data).
"""
import os
import sqlite3
from pathlib import Path

from werkzeug.security import generate_password_hash

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = Path(os.environ.get('DATABASE_PATH', BASE_DIR / 'database' / 'citycar.db'))
SCHEMA_PATH = BASE_DIR / 'database' / 'schema.sql'


def connect(path=DB_PATH):
    """Open a connection. Each row works like a dict: row['name']."""
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys = ON')  # SQLite does not check foreign keys by default
    return conn


# ---------- Demo data ----------

CATEGORIES = [
    ('Economy', 'Small and cheap cars for every day in the city.'),
    ('Comfort', 'Big sedans for business trips and long roads.'),
    ('SUV', 'High cars with a big boot. Good for the mountains.'),
    ('Minivan', 'Up to 9 seats. Good for a big family or a group.'),
]

LOCATIONS = [
    ('Almaty Airport', '2 Mailin Street', '24 hours'),
    ('MEGA Alma-Ata Mall', '247A Rozybakiev Street', '10:00-22:00'),
    ('Almaty-2 Railway Station', '1 Abylai Khan Avenue', '08:00-21:00'),
]


def credit(author, license_name):
    return f'Photo: {author} / Wikimedia Commons, {license_name}'


CARS = [
    # (category_id, brand, model, year, engine, gearbox, fuel, seats, price, image, credit, description)
    (1, 'Hyundai', 'Accent', 2018, '1.6 L', 'Automatic', 'Petrol', 5, 12000, 'images/cars/hyundai-accent.jpg',
     credit('Kevauto', 'CC BY-SA 4.0'),
     'A small sedan for the city. It has air conditioning and a good boot for bags.'),
    (1, 'Kia', 'Rio', 2018, '1.6 L', 'Automatic', 'Petrol', 5, 14000, 'images/cars/kia-rio.jpg',
     credit('Bull-Doser', 'public domain'),
     'An easy car for town. It is small, so parking is simple. Five seats for friends or family.'),
    (1, 'Chevrolet', 'Cobalt', 2022, '1.5 L', 'Automatic', 'Petrol', 5, 11000, 'images/cars/chevrolet-cobalt.jpg',
     credit('Milhouse35', 'CC BY-SA 3.0'),
     'Our cheapest car. It uses little fuel and has a big boot.'),
    (1, 'Volkswagen', 'Polo', 2020, '1.6 L', 'Manual', 'Petrol', 5, 13000, 'images/cars/volkswagen-polo.jpg',
     credit('Milhouse35', 'CC BY-SA 3.0'),
     'A strong sedan with a manual gearbox. Good for people who like to drive.'),
    (2, 'Toyota', 'Corolla', 2016, '1.6 L', 'Automatic', 'Petrol', 5, 18000, 'images/cars/toyota-corolla.jpg',
     credit('Petar Milošević', 'CC BY-SA 4.0'),
     'A quiet and soft sedan. Good for work trips and weekends out of town.'),
    (2, 'Toyota', 'Camry', 2021, '2.5 L', 'Automatic', 'Petrol', 5, 28000, 'images/cars/toyota-camry.jpg',
     credit('EurovisionNim', 'CC BY-SA 4.0'),
     'A business sedan with leather seats and climate control. Good for meetings and airport trips.'),
    (2, 'Hyundai', 'Sonata', 2020, '2.0 L', 'Automatic', 'Petrol', 5, 25000, 'images/cars/hyundai-sonata.jpg',
     credit('Damian B Oh', 'CC BY-SA 4.0'),
     'A long sedan with a lot of space for back seat passengers.'),
    (3, 'Kia', 'Sportage', 2021, '2.0 L', 'Automatic', 'Petrol', 5, 30000, 'images/cars/kia-sportage.jpg',
     credit('Alexander Migl', 'CC BY-SA 4.0'),
     'An SUV for trips to Medeu, Shymbulak and Big Almaty Lake.'),
    (3, 'Toyota', 'RAV4', 2020, '2.0 L', 'Automatic', 'Petrol', 5, 32000, 'images/cars/toyota-rav4.jpg',
     credit('Mr.choppers', 'CC BY-SA 4.0'),
     'All-wheel drive and high ground clearance. A good choice for winter roads in the mountains.'),
    (3, 'Chevrolet', 'Tracker', 2022, '1.2 L', 'Automatic', 'Petrol', 5, 22000, 'images/cars/chevrolet-tracker.jpg',
     credit('Autosdeprimera', 'CC BY 3.0'),
     'A small SUV. Easy in the city and fine outside the city.'),
    (4, 'Hyundai', 'Staria', 2022, '2.2 L', 'Automatic', 'Diesel', 9, 40000, 'images/cars/hyundai-staria.jpg',
     credit('Alexander Migl', 'CC BY-SA 4.0'),
     'A minivan with 9 seats. Good for family holidays, airport transfers and group trips.'),
]

USERS = [
    # (full_name, email, phone, birth_year, password, role)
    # The admin password can come from the ADMIN_PASSWORD environment variable (we use it on the public server).
    ('CityCar Admin', 'admin@citycar.kz', '+77010000000', 1995, os.environ.get('ADMIN_PASSWORD', 'Admin123'), 'admin'),
    ('Ali Serikov', 'ali@example.com', '+77011234567', 2001, 'User12345', 'user'),
    ('Aigerim Nurlanova', 'aigerim@example.com', '+77027654321', 1999, 'User12345', 'user'),
    ('Daniyar Abenov', 'daniyar@example.com', '+77051112233', 1996, 'User12345', 'user'),
]

REQUESTS = [
    # (user_id, car_id, pickup, return, start, end, days, total, comment, status)
    (2, 1, 1, 2, '2026-12-22', '2026-12-25', 3, 36000, 'Please meet me at arrivals', 'approved'),
    (3, 8, 2, 2, '2026-12-28', '2027-01-03', 6, 180000, 'I need a roof box', 'new'),
    (2, 5, 3, 3, '2026-11-10', '2026-11-12', 2, 36000, '', 'completed'),
    (3, 2, 1, 1, '2026-12-20', '2026-12-21', 1, 14000, '', 'rejected'),
    (4, 11, 2, 1, '2027-01-05', '2027-01-08', 3, 120000, 'Trip to Kolsai lakes', 'new'),
]

REVIEWS = [
    (2, 1, 5, 'The car was clean and we got it fast. It uses little fuel.'),
    (3, 1, 4, 'All good, but I wanted a phone holder.'),
    (2, 5, 5, 'The Corolla is very soft. We drove to Kapchagay and it was comfortable.'),
    (3, 8, 5, 'The Sportage went up to Shymbulak with no problems.'),
    (4, 2, 4, 'Good for the city. Parking is easy.'),
    (3, 11, 5, 'All our family and bags fit in. Great for a long trip.'),
    (4, 9, 4, 'All-wheel drive helped us on a snowy road.'),
    (4, 6, 5, 'Very quiet car. I used it for business meetings all week.'),
]

CONTENT = [
    ('home-hero', 'Your plans. Your car.',
     'Rent a car for the city or for a trip to the mountains. Clear price per day. Send a request in two minutes.'),
    ('about', 'About CityCar',
     'CityCar is a student project: a car rental website for Almaty.\n'
     'It shows how online car rental works: a car catalog, rental requests, a personal account and an admin panel.\n'
     'We check every car before each trip. The price per day already has insurance in it.'),
    ('terms', 'Rental terms',
     'The driver must be 21 years old or older and have a driving licence for 2 years or more.\n'
     'You can rent a car for 1 to 90 days. You get and return the car at 10:00.\n'
     'Please return the car with the same amount of fuel.\n'
     'An administrator answers your request within one hour.'),
    ('contacts', 'Contacts',
     'Phone: +7 (727) 000-00-00\nE-mail: hello@citycar.kz\nWe work every day from 09:00 to 21:00.'),
]


def init_db(path=DB_PATH):
    """Create the tables from schema.sql and add the demo data."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = connect(path)
    conn.executescript(SCHEMA_PATH.read_text(encoding='utf-8'))
    conn.executemany('INSERT INTO categories (name, description) VALUES (?, ?)', CATEGORIES)
    conn.executemany('INSERT INTO locations (name, address, working_hours) VALUES (?, ?, ?)', LOCATIONS)
    conn.executemany(
        'INSERT INTO cars (category_id, brand, model, year, engine, gearbox, fuel, seats, price_per_day,'
        ' image, image_credit, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', CARS)
    conn.executemany(
        'INSERT INTO users (full_name, email, phone, birth_year, password_hash, role) VALUES (?, ?, ?, ?, ?, ?)',
        [(n, e, p, y, generate_password_hash(pw), r) for n, e, p, y, pw, r in USERS])
    conn.executemany(
        'INSERT INTO rental_requests (user_id, car_id, pickup_location_id, return_location_id, start_date,'
        ' end_date, days, total_price, comment, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', REQUESTS)
    conn.executemany('INSERT INTO reviews (user_id, car_id, rating, text) VALUES (?, ?, ?, ?)', REVIEWS)
    conn.executemany('INSERT INTO site_content (slug, title, body) VALUES (?, ?, ?)', CONTENT)
    conn.commit()
    conn.close()


if __name__ == '__main__':
    init_db()
    print(f'Database created: {DB_PATH}')
