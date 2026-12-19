# CityCar test report

We tested the project in three ways:

1. Automatic tests for the server (`tests/test_app.py`, 25 tests, `unittest`).
2. Manual tests in the browser: we did the steps of a client and of an admin.
3. Screen size tests (390, 820 and 1280 px) and a check of the browser console for errors.

## 1. Automatic tests

Run: `python -m unittest -v`. Every test makes its own temporary database, so the real data does not change.

| Group | Test | What it checks | Result |
|---|---|---|---|
| Pages and API | test_all_pages_open | All 10 pages open (code 200) | Pass |
| | test_unknown_page_404 | A wrong address gives 404 | Pass |
| | test_catalog_returns_cars_from_db | The catalog has 11 cars from the database, cheap cars first | Pass |
| | test_catalog_filters | Filters by class, search text, gearbox and price | Pass |
| | test_sql_injection_in_search_is_harmless | `' OR 1=1 --` in search and `DROP TABLE` in sort do not break anything | Pass |
| | test_car_details_and_404 | One car; a car that does not exist gives 404 | Pass |
| | test_latest_reviews_for_home_page | The home page gets 3 good reviews | Pass |
| | test_security_headers | The server sends security headers | Pass |
| | test_content_from_db | Page texts come from the site_content table | Pass |
| Sign up | test_register_success_and_password_hashed | A new user is saved, the password is only a hash | Pass |
| | test_register_validation | The server checks 6 fields (name, e-mail, phone, password, repeat, age 21+) | Pass |
| | test_duplicate_email | The same e-mail cannot sign up twice | Pass |
| | test_login_logout | Wrong password gives 401; log in and log out work | Pass |
| Rental requests | test_requires_login | A guest cannot send a request (401) | Pass |
| | test_create_request_price_calculated_on_server | A fake price from the browser is ignored; the server counts the price | Pass |
| | test_date_validation | Past date, 0 days, more than 90 days, wrong date give 400 | Pass |
| | test_overlapping_dates_rejected | Busy dates give 409; the return day can be the next start day | Pass |
| | test_cancel_only_own_new_request | A user cannot cancel another user's request | Pass |
| Reviews | test_review_flow | Only for logged in users, rating 1-5, text length, `<script>` is saved as text | Pass |
| Admin panel | test_admin_requires_admin_role | A guest and a normal user cannot open the admin panel | Pass |
| | test_admin_crud_all_tables | The list, the "add" form and the "edit" form open for all 7 tables | Pass |
| | test_admin_create_update_delete_category | Full cycle: create, update, delete | Pass |
| | test_delete_protected_by_foreign_key | You cannot delete a category that has cars | Pass |
| | test_admin_form_validation | An empty field gives an error message | Pass |
| | test_admin_approves_request | "Approve" changes the status in the database | Pass |

Result: 25 of 25 tests pass (19.12.2026).

## 2. Manual tests in the browser

| # | Case | Steps | We expect | Result |
|---|---|---|---|---|
| 1 | Sign up errors | Name "A", e-mail "abc", phone "8701", year 2010, password "abc", repeat "abd", no tick, click "Sign up" | Each field shows its own error, the form is not sent | Pass |
| 2 | Sign up | Correct data, click "Sign up" | "My account" page opens with "Welcome", the name is in the header | Pass |
| 3 | Search and filters | Type "toyota", choose "SUV", move the price slider | The list changes without page reload, "Found: N cars" changes | Pass |
| 4 | Busy dates | Kia Sportage, dates of an existing request | "This car is busy on these dates", busy dates show under the list | Pass |
| 5 | Send a request | Free dates, click "Send request" | Green check mark, request number and total; status "New" in "My account" | Pass |
| 6 | Review with HTML | Review text `<script>alert(1)</script>` | The text shows as normal text, no script runs | Pass |
| 7 | Cancel a request | "My account", "Cancel request", OK | Status "Cancelled", the button goes away | Pass |
| 8 | Design switcher | Home page, "Night city", reload the page | Colors, fonts, photo, sizes and cars change; the theme stays after reload | Pass |
| 9 | Admin panel for a guest | Open `/admin` without log in | The log in page opens | Pass |
| 10 | CRUD in the admin panel | Add, edit and delete a pick-up place | The "Contacts" page shows each change | Pass |
| 11 | Approve a request | Admin dashboard, "Approve" | Message "Request #N: approved" | Pass |
| 12 | Delete with links | Delete the category "Economy" | Message "You cannot delete this record", no data is lost | Pass |
| 13 | Public API is offline | Block Open-Meteo and NHTSA, open the pages | "The forecast is not available now", the form still works | Pass |
| 14 | Car that does not exist | `car.html?id=999` | "We could not find this car" and a link to the catalog | Pass |
| 15 | Browser console | Open all pages with DevTools (F12) | No JavaScript errors | Pass |

## 3. Screen sizes

| Page | 390 px (phone) | 820 px (tablet) | 1280 px (laptop) |
|---|---|---|---|
| about.html (pure CSS) | "Burger" menu, one column, numbers 2 × 2 | Photo above the text, numbers 2 × 2 | Two columns, numbers in one row |
| index.html | Cards in one column, menu is closed | Two columns | Three columns |
| cars.html | Filters above the list | Filters above the list | Filters on the left |

We also found and fixed one bug in this step: on a phone, the home page was 12 px wider than the screen. The reason was a CSS rule that removed the side padding of the container (`.section { padding: ... }`). Now the rule changes only the top padding.

Screenshots are in `docs/screenshots/` (`m-*.png` for the phone, `t-about.png` for the tablet).
