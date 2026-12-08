#!/usr/bin/env python3
"""ينزّل الصور الحقيقية لثيم «لانشر BYD» في لانشراتي: صورة الأرض (ناسا) وصور السيارات (ويكيبيديا).
يشتغل في GitHub Actions فقط • برمجة أبو نواف"""
import io, json, os, sys, time, urllib.parse, urllib.request
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else 'android/app/src/lanshrati/assets/byd'
UA = {'User-Agent': 'LanshratiBuild/1.0 (https://tatbeeqati-app.pages.dev)'}


def get(url, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except Exception as e:
            print('retry', url, e); time.sleep(3 + i * 3)
    raise SystemExit('failed: ' + url)


def api(host, **q):
    q.update(format='json', formatversion='2')
    return json.loads(get(f'https://{host}/w/api.php?' + urllib.parse.urlencode(q)))


def commons_file(title, width):
    r = api('commons.wikimedia.org', action='query', titles=title, prop='imageinfo',
            iiprop='url|extmetadata', iiurlwidth=str(width))
    ii = r['query']['pages'][0]['imageinfo'][0]
    m = ii.get('extmetadata', {})
    def v(k):
        import re
        return re.sub('<[^>]+>', '', m.get(k, {}).get('value', '')).strip()
    return ii.get('thumburl') or ii['url'], {'file': title, 'page': ii.get('descriptionurl', ''),
                                             'author': v('Artist'), 'license': v('LicenseShortName')}


def article_image(article):
    r = api('en.wikipedia.org', action='query', titles=article, prop='pageimages', piprop='name', redirects='1')
    return 'File:' + r['query']['pages'][0]['pageimage']


def save(data, path, size, q=82):
    im = Image.open(io.BytesIO(data)).convert('RGB')
    if size:
        im.thumbnail(size, Image.LANCZOS)
    im.save(path, 'WEBP', quality=q, method=6)
    print('saved', path, im.size, os.path.getsize(path))


os.makedirs(OUT + '/cars', exist_ok=True)
credits = {}

# الأرض: خريطة ناسا الحقيقية (Blue Marble) — تلف على الكرة وتدور
for t in ['File:Land ocean ice cloud 2048.jpg', 'File:Land ocean ice 2048.jpg', 'File:Whole world - land and oceans 12000.jpg']:
    try:
        url, c = commons_file(t, 2048)
        save(get(url), OUT + '/earth.webp', (2048, 1024), 88)
        credits['earth'] = c
        break
    except SystemExit:
        raise
    except Exception as e:
        print('earth try failed', t, e)

CARS = [
    ('ferrari', 'Ferrari 812 Superfast'),
    ('lamborghini', 'Lamborghini Aventador'),
    ('amg', 'Mercedes-AMG GT'),
    ('mustang', 'Ford Mustang (sixth generation)'),
    ('gtr', 'Nissan GT-R'),
    ('porsche', 'Porsche 911'),
    ('corvette', 'Chevrolet Corvette (C8)'),
    ('landcruiser', 'Toyota Land Cruiser (J300)'),
]
for key, art in CARS:
    try:
        url, c = commons_file(article_image(art), 800)
        save(get(url), f'{OUT}/cars/{key}.webp', (640, 400), 80)
        c['article'] = art
        credits[key] = c
    except Exception as e:
        print('car failed', key, e)

with open(OUT + '/credits.json', 'w', encoding='utf-8') as f:
    json.dump(credits, f, ensure_ascii=False, indent=1)
print(json.dumps(credits, ensure_ascii=False, indent=1))
