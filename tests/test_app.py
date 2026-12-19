"""Automatic tests for CityCar (standard unittest module, nothing to install).

Run in the project folder:   python -m unittest -v
Every test uses its own temporary database, so the main database does not change.
"""
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

import db
from app import app

TODAY = date.today()


def day(offset):
    return (TODAY + timedelta(days=offset)).isoformat()


class CityCarTestCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        path = Path(self.tmp.name) / 'test.db'
        db.init_db(path)
        app.config.update(DATABASE=path, TESTING=True)
        self.client = app.test_client()

    def tearDown(self):
        self.tmp.cleanup()

    # ---------- helpers ----------
    def login(self, email='ali@example.com', password='User12345'):
        return self.client.post('/api/login', json={'email': email, 'password': password})

    def register(self, **changes):
        data = dict(full_name='Test User', email='new@mail.kz', phone='+77001112233',
                    birth_year='2000', password='Secret123', confirm_password='Secret123')
        data.update(changes)
        return self.client.post('/api/register', json=data)

    def rent(self, **changes):
        data = dict(car_id=3, pickup_location_id=1, return_location_id=2,
                    start_date=day(10), end_date=day(13))
        data.update(changes)
        return self.client.post('/api/rental-requests', json=data)


class TestPagesAndApi(CityCarTestCase):
    def test_all_pages_open(self):
        for page in ['/', '/cars.html', '/car.html', '/booking.html', '/about.html', '/register.html',
                     '/login.html', '/profile.html', '/terms.html', '/contacts.html']:
            with self.subTest(page=page):
                response = self.client.get(page)
                self.assertEqual(response.status_code, 200)
                response.close()

    def test_unknown_page_404(self):
        response = self.client.get('/no-such-page')
        self.assertEqual(response.status_code, 404)
        response.close()

    def test_catalog_returns_cars_from_db(self):
        cars = self.client.get('/api/cars').get_json()['cars']
        self.assertEqual(len(cars), 11)
        prices = [c['price_per_day'] for c in cars]
        self.assertEqual(prices, sorted(prices))  # by default: cheaper first

    def test_catalog_filters(self):
        cars = self.client.get('/api/cars?category=3').get_json()['cars']
        self.assertTrue(cars and all(c['category'] == 'SUV' for c in cars))
        cars = self.client.get('/api/cars?q=toyota').get_json()['cars']
        self.assertTrue(cars and all(c['brand'] == 'Toyota' for c in cars))
        cars = self.client.get('/api/cars?gearbox=Manual').get_json()['cars']
        self.assertEqual([c['model'] for c in cars], ['Polo'])
        cars = self.client.get('/api/cars?max_price=12000').get_json()['cars']
        self.assertTrue(all(c['price_per_day'] <= 12000 for c in cars))

    def test_sql_injection_in_search_is_harmless(self):
        response = self.client.get("/api/cars?q=' OR 1=1 --")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()['cars'], [])
        response = self.client.get('/api/cars?sort=id;DROP TABLE cars')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(self.client.get('/api/cars').get_json()['cars']), 11)

    def test_car_details_and_404(self):
        car = self.client.get('/api/cars/5').get_json()['car']
        self.assertEqual(car['model'], 'Corolla')
        self.assertEqual(self.client.get('/api/cars/999').status_code, 404)

    def test_latest_reviews_for_home_page(self):
        reviews = self.client.get('/api/reviews/latest').get_json()['reviews']
        self.assertEqual(len(reviews), 3)
        self.assertTrue(all(r['rating'] >= 4 for r in reviews))

    def test_security_headers(self):
        response = self.client.get('/api/stats')
        self.assertEqual(response.headers['X-Content-Type-Options'], 'nosniff')
        self.assertEqual(response.headers['X-Frame-Options'], 'SAMEORIGIN')

    def test_content_from_db(self):
        content = self.client.get('/api/content/terms').get_json()['content']
        self.assertIn('21', content['body'])


class TestRegistration(CityCarTestCase):
    def test_register_success_and_password_hashed(self):
        self.assertEqual(self.register().status_code, 201)
        me = self.client.get('/api/me').get_json()['user']
        self.assertEqual(me['email'], 'new@mail.kz')
        conn = db.connect(app.config['DATABASE'])
        stored = conn.execute("SELECT password_hash FROM users WHERE email = 'new@mail.kz'").fetchone()[0]
        conn.close()
        self.assertNotEqual(stored, 'Secret123')  # the password is not stored as plain text

    def test_register_validation(self):
        cases = {
            'full_name': {'full_name': 'A'},
            'email': {'email': 'abc'},
            'phone': {'phone': '87011234567'},
            'password': {'password': 'short', 'confirm_password': 'short'},
            'confirm_password': {'confirm_password': 'Other123'},
            'birth_year': {'birth_year': str(TODAY.year - 18)},  # younger than 21
        }
        for field, change in cases.items():
            with self.subTest(field=field):
                response = self.register(**change)
                self.assertEqual(response.status_code, 400)
                self.assertIn(field, response.get_json()['errors'])

    def test_duplicate_email(self):
        response = self.register(email='ali@example.com')
        self.assertEqual(response.status_code, 400)
        self.assertIn('email', response.get_json()['errors'])

    def test_login_logout(self):
        self.assertEqual(self.login(password='wrong').status_code, 401)
        self.assertEqual(self.login().status_code, 200)
        self.assertIsNotNone(self.client.get('/api/me').get_json()['user'])
        self.client.post('/api/logout')
        self.assertIsNone(self.client.get('/api/me').get_json()['user'])


class TestRentalRequests(CityCarTestCase):
    def test_requires_login(self):
        self.assertEqual(self.rent().status_code, 401)

    def test_create_request_price_calculated_on_server(self):
        self.login()
        response = self.rent(total_price=1)  # a fake price from the browser is ignored
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.get_json()['total'], 3 * 11000)
        requests = self.client.get('/api/my/requests').get_json()['requests']
        self.assertEqual(requests[0]['status'], 'new')

    def test_date_validation(self):
        self.login()
        self.assertEqual(self.rent(start_date=day(-1), end_date=day(2)).status_code, 400)   # in the past
        self.assertEqual(self.rent(start_date=day(5), end_date=day(5)).status_code, 400)    # 0 days
        self.assertEqual(self.rent(start_date=day(1), end_date=day(100)).status_code, 400)  # more than 90 days
        self.assertEqual(self.rent(start_date='2027-02-30', end_date=day(3)).status_code, 400)

    def test_overlapping_dates_rejected(self):
        self.login()
        self.assertEqual(self.rent().status_code, 201)
        self.assertEqual(self.rent(start_date=day(12), end_date=day(15)).status_code, 409)
        self.assertEqual(self.rent(start_date=day(13), end_date=day(15)).status_code, 201)  # end date = next start date is OK

    def test_cancel_only_own_new_request(self):
        self.login()
        request_id = self.rent().get_json()['id']
        self.client.post('/api/logout')
        self.login('aigerim@example.com')
        self.assertEqual(self.client.post(f'/api/my/requests/{request_id}/cancel').status_code, 400)
        self.client.post('/api/logout')
        self.login()
        self.assertEqual(self.client.post(f'/api/my/requests/{request_id}/cancel').status_code, 200)


class TestReviews(CityCarTestCase):
    def test_review_flow(self):
        self.assertEqual(self.client.post('/api/reviews', json={'car_id': 3, 'rating': 5, 'text': 'Good car'}).status_code, 401)
        self.login()
        self.assertEqual(self.client.post('/api/reviews', json={'car_id': 3, 'rating': 7, 'text': 'Good car'}).status_code, 400)
        self.assertEqual(self.client.post('/api/reviews', json={'car_id': 3, 'rating': 5, 'text': 'ok'}).status_code, 400)
        xss = '<script>alert(1)</script> great'
        self.assertEqual(self.client.post('/api/reviews', json={'car_id': 3, 'rating': 5, 'text': xss}).status_code, 201)
        reviews = self.client.get('/api/cars/3/reviews').get_json()['reviews']
        self.assertEqual(reviews[0]['text'], xss)  # stored as text; the page shows it with escapeHtml


class TestAdmin(CityCarTestCase):
    def test_admin_requires_admin_role(self):
        self.assertEqual(self.client.get('/admin').status_code, 302)
        self.login()  # a normal user
        self.assertEqual(self.client.get('/admin/cars').status_code, 302)

    def test_admin_crud_all_tables(self):
        self.login('admin@citycar.kz', 'Admin123')
        for table in ['cars', 'categories', 'locations', 'rental_requests', 'reviews', 'users', 'site_content']:
            with self.subTest(table=table):
                self.assertEqual(self.client.get(f'/admin/{table}').status_code, 200)
                self.assertEqual(self.client.get(f'/admin/{table}/new').status_code, 200)
                self.assertEqual(self.client.get(f'/admin/{table}/1/edit').status_code, 200)

    def test_admin_create_update_delete_category(self):
        self.login('admin@citycar.kz', 'Admin123')
        self.client.post('/admin/categories/new', data={'name': 'Electric', 'description': 'Electric cars'})
        names = [c['name'] for c in self.client.get('/api/categories').get_json()['categories']]
        self.assertIn('Electric', names)
        new_id = len(names)
        self.client.post(f'/admin/categories/{new_id}/edit', data={'name': 'Electric cars', 'description': 'EV'})
        names = [c['name'] for c in self.client.get('/api/categories').get_json()['categories']]
        self.assertIn('Electric cars', names)
        self.client.post(f'/admin/categories/{new_id}/delete')
        self.assertEqual(len(self.client.get('/api/categories').get_json()['categories']), new_id - 1)

    def test_delete_protected_by_foreign_key(self):
        self.login('admin@citycar.kz', 'Admin123')
        response = self.client.post('/admin/categories/1/delete', follow_redirects=True)
        self.assertIn('You cannot delete', response.get_data(as_text=True))
        self.assertEqual(len(self.client.get('/api/categories').get_json()['categories']), 4)

    def test_admin_form_validation(self):
        self.login('admin@citycar.kz', 'Admin123')
        response = self.client.post('/admin/locations/new', data={'name': '', 'address': 'x', 'working_hours': 'y'},
                                    follow_redirects=True)
        self.assertIn('Please fill in', response.get_data(as_text=True))

    def test_admin_approves_request(self):
        self.login('admin@citycar.kz', 'Admin123')
        self.client.post('/admin/requests/2/status', data={'status': 'approved'})
        conn = db.connect(app.config['DATABASE'])
        status = conn.execute('SELECT status FROM rental_requests WHERE id = 2').fetchone()[0]
        conn.close()
        self.assertEqual(status, 'approved')


if __name__ == '__main__':
    unittest.main()
