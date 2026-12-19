"""One-time helper: downloads free-license photos from Wikimedia Commons
into public/images/photos/. Authors and licenses are listed in db.py."""
import pathlib
import urllib.parse
import urllib.request

FILES = {
    'chevrolet-cobalt': 'Chevrolet Cobalt 2013 in Russia.JPG',
    'volkswagen-polo': 'Volkswagen Polo Sedan 2.JPG',
    'toyota-camry': '2018 Toyota Camry (ASV70R) Ascent sedan (2018-08-27) 01.jpg',
    'hyundai-sonata': 'Hyundai Sonata Hybrid DN8 HEV PE Nocturne Gray Metallic (8) (cropped).jpg',
    'kia-sportage': 'Kia Sportage (NQ5) IMG 6277.jpg',
    'toyota-rav4': '2024 Toyota RAV4 Prime XSE Premium in Silver Sky with Midnight Black roof, front left.jpg',
    'chevrolet-tracker': 'Chevrolet Tracker 2021 (front).png',
    'hyundai-staria': 'Hyundai Staria 1X7A0321.jpg',
    'almaty-day': 'Almaty Kök Töbe.jpg',
    'almaty-night': 'Al-Farabi avenue view from Koktobe at night - panoramio.jpg',
    'almaty-lake': 'Big Almaty Lake in the Trans-Ili Alatau Mountains, Kazakhstan.jpg',
}
out = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'images' / 'photos'
out.mkdir(parents=True, exist_ok=True)
for slug, title in FILES.items():
    url = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + urllib.parse.quote(title) + '?width=1280'
    ext = '.png' if title.lower().endswith('.png') else '.jpg'
    req = urllib.request.Request(url, headers={'User-Agent': 'CityCarCourseProject/1.0 (student project)'})
    try:
        data = urllib.request.urlopen(req, timeout=60).read()
        (out / (slug + ext)).write_bytes(data)
        print('OK  ', slug, len(data) // 1024, 'KB')
    except Exception as exc:
        print('FAIL', slug, exc)
print('Done. Files are in', out)
