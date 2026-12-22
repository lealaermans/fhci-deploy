"""Export suitable Shopify gifts and prices for the local test modes."""
import argparse
import csv
import json
import math
import shutil
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path
from zipfile import ZipFile

from handmatige_controle import ADULTS_ONLY

DATA = Path(__file__).resolve().parent
ROOT = DATA.parent.parent
XLSX_NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'

# Checked by hand: the shop photo does not show the gift clearly.
UNUSABLE_PHOTOS = {
    'shopify_00097', 'shopify_00106', 'shopify_00117', 'shopify_00145', 'shopify_00176',
    'shopify_00251', 'shopify_00288', 'shopify_00800', 'shopify_00812', 'shopify_02111', 'shopify_02506',
    'shopify_02574', 'shopify_02622', 'shopify_02661',
}

def read_csv(path):
    with path.open(encoding='utf-8-sig', newline='') as source:
        rows = list(csv.DictReader(source))
    indexed = {row['product_id']: row for row in rows}
    if len(indexed) != len(rows):
        raise ValueError(f'Duplicate product IDs in {path.name}')
    return indexed


def read_interests():
    """Interests per gift, e.g. `Koken 80 | Bakken 20`. These are the percentages people see."""
    known = set(json.loads((ROOT / 'src' / 'data' / 'interests.json').read_text(encoding='utf-8')))
    interests = {}
    for product_id, row in read_csv(DATA / 'interesses.csv').items():
        parts = [part.strip().rsplit(' ', 1) for part in row['interesses'].split('|')]
        weights = {name: int(percent) for name, percent in parts}
        if not known.issuperset(weights):
            raise ValueError(f'Unknown interest for {product_id}: {set(weights) - known}')
        if len(weights) != len(parts) or len(weights) > 3 or sum(weights.values()) != 100 or min(weights.values()) <= 0:
            raise ValueError(f'Invalid interests for {product_id}')
        interests[product_id] = weights
    return interests


def workbook_prices():
    with ZipFile(DATA / 'prijzen_werkbestand.xlsx') as workbook:
        strings = []
        if 'xl/sharedStrings.xml' in workbook.namelist():
            strings = [''.join(item.itertext()) for item in ET.fromstring(workbook.read('xl/sharedStrings.xml'))]
        sheet = ET.fromstring(workbook.read('xl/worksheets/sheet1.xml'))
    rows = []
    for row in sheet.iter(f'{XLSX_NS}row'):
        cells = {}
        for cell in row:
            raw = cell.findtext(f'{XLSX_NS}v', '')
            cell_type = cell.get('t')
            if cell_type == 's':
                raw = strings[int(raw)]
            if cell_type == 'inlineStr':
                raw = ''.join(node.text or '' for node in cell.iter(f'{XLSX_NS}t'))
            cells[cell.attrib['r'].rstrip('0123456789')] = raw
        rows.append(cells)
    headings = rows[0]
    for cells in rows[1:]:
        yield {name: cells.get(column, '') for column, name in headings.items()}


def is_alcoholic(source_category):
    return (
        ' > alcoholic beverages > ' in source_category
        and 'alcohol-free' not in source_category
    )


def build_catalog(image_directory, *, include_estimates=False):
    products = read_csv(DATA / 'producten.csv')
    labels = read_csv(DATA / 'cadeaucategorieen.csv')
    descriptions = json.loads((DATA / 'shopify-beschrijvingen-nl.json').read_text(encoding='utf-8'))
    names = json.loads((DATA / 'shopify-namen-nl.json').read_text(encoding='utf-8'))
    if products.keys() != labels.keys():
        raise ValueError('Product IDs and category IDs do not match')

    gifts = []
    interests = read_interests()
    skipped = Counter()
    seen = set()
    allowed_statuses = {'gevonden', 'schatting'} if include_estimates else {'gevonden'}
    for row in workbook_prices():
        status = row['prijs_status']
        if status not in allowed_statuses:
            continue
        product_id = row['product_id']
        if product_id in seen:
            raise ValueError(f'Duplicate price for {product_id}')
        seen.add(product_id)
        product = products[product_id]
        tag = labels[product_id]
        source_category = product['originele_categorie'].lower()
        if 'ongeschikt voor cadeauadvies:' in tag['controlepunten']:
            skipped['ongeschikt voor cadeauadvies'] += 1
            continue
        if 'accessoire of onderdeel' in tag['controlepunten']:
            skipped['onderdeel of accessoire'] += 1
            continue
        if 'titelterm heeft een andere betekenis' in tag['controlepunten'] or 'titel wijkt af' in tag['controlepunten']:
            skipped['onzekere categorie'] += 1
            continue
        price_text = row['prijs_eur'] if status == 'gevonden' else row['prijs_te_gebruiken_eur']
        try:
            price = float(price_text)
        except ValueError:
            skipped['onbruikbare prijs'] += 1
            continue
        if not math.isfinite(price) or price <= 0 or (status == 'gevonden' and not row['winkel_url']):
            skipped['onbruikbare prijs'] += 1
            continue
        if product_id in UNUSABLE_PHOTOS:
            skipped['geen bruikbare foto'] += 1
            continue
        weights = json.loads(tag['categoriegewichten_pct'])
        if not 1 <= len(weights) <= 5 or sum(weights.values()) != 100 or min(weights.values()) <= 0:
            raise ValueError(f'Invalid category weights for {product_id}')
        primary_category = tag['hoofdcategorie']
        if primary_category not in weights:
            raise ValueError(f'Primary category missing from category weights for {product_id}')
        if product_id not in interests:
            raise ValueError(f'No interests for {product_id}; add it to interesses.csv')
        name = names.get(product_id) or ' '.join(product['titel'].split())
        description = descriptions.get(product_id)
        if not description:
            description = ('Er is geen Nederlandstalige productomschrijving beschikbaar.'
                           if product['omschrijving'].strip()
                           else 'De leverancier heeft geen productomschrijving opgegeven.')
        gift = {
            'id': product_id,
            'name': name,
            'price': price,
            'description': description,
            'productLabelWeights': interests[product_id],
            'primaryGiftCategory': primary_category,
        }
        for column, attribute in (('leeftijd_min', 'ageMin'), ('leeftijd_max', 'ageMax')):
            if tag[column]:
                gift[attribute] = int(tag[column])
        # Finest Call lime juice is a mixer indexed under alcoholic beverages.
        alcoholic = is_alcoholic(source_category) and product_id != 'shopify_01777'
        if alcoholic or primary_category == 'Keukenmessen & slijpen' or product_id in ADULTS_ONLY:
            gift['ageMin'] = max(18, gift.get('ageMin', 0))
        elif primary_category == 'Doe-het-zelf & gereedschap':
            gift['ageMin'] = max(13, gift.get('ageMin', 0))
        filename = Path(product['afbeelding']).name
        target = ROOT / 'public' / 'shopify' / filename
        if image_directory and target.suffix.lower() == '.jpg':
            source = image_directory / filename
            if source.is_file() and source.resolve() != target.resolve():
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(source, target)
        if target.is_file() and target.suffix.lower() == '.jpg':
            gift['imageUrl'] = f'/shopify/{filename}'
        gifts.append(gift)
    return gifts, seen, skipped


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--images', type=Path, help='Directory holding the original product photos')
    parser.add_argument('--include-estimates', action='store_true', help='Export the larger test catalog')
    args = parser.parse_args()
    gifts, seen, skipped = build_catalog(args.images, include_estimates=args.include_estimates)
    if not gifts:
        raise SystemExit('No eligible Shopify gifts')
    filename = 'shopify-gifts-all.json' if args.include_estimates else 'shopify-gifts.json'
    (ROOT / 'src' / 'data' / filename).write_text(
        json.dumps(gifts, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'{len(gifts)} of {len(seen)} products included; excluded: {dict(skipped)}; '
          f'with photo: {sum("imageUrl" in gift for gift in gifts)}')
