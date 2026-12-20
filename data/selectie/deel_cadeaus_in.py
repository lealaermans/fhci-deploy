"""Generate draft recommendation categories from the cleaned Shopify export."""
import csv
import json
import re
from pathlib import Path

from doelgroep import product_audience
from handmatige_controle import AGE_LIMITS, CATEGORIES, SECOND_CATEGORIES

DIRECTORY = Path(__file__).parent
# Specific Shopify categories go before broad parent categories.
PATH_RULES = [
    ('Sieraden maken', 'beading|jewelry making'),
    ('Tekenen & schilderen', r'writing & drawing instruments > (pastels|art charcoals|crayons|chalk)(?: >|$)|art & craft paints'),
    ('Bouwspeelgoed & modelbouw', 'building toys'),
    ('Baby & peuter', 'baby & toddler|baby gift|maternity'),
    ('Muzikaal speelgoed', 'musical toys'),
    ('Creatief speelgoed', 'play dough & putty'),
    ('Katten', 'cat supplies'),
    ('Honden', 'dog supplies'),
    ('Huisdieraccessoires', 'pet supplies'),
    ('Sieraden & horloges', 'jewelry|cufflinks|tie clips'),
    ('Tassen & portemonnees', 'handbags, wallets'),
    ('Haaraccessoires', 'hair accessories'),
    ('Hoeden & andere modeaccessoires', 'apparel & accessories'),
    ('Schrijven & papierwaren', 'office instruments'),
    ('Verrekijkers & natuurobservatie', r' > binoculars(?: >|$)'),
    ('Fotografie', r' > (?:cameras|camera accessories|camera bags & cases|camera lenses)(?: >|$)'),
    ('Tuindieren & vogelhuisjes', 'bird & wildlife|bird baths'),
    ('Hoofdtelefoons & speakers', 'electronics > audio'),
    ('Gaming', 'video game consoles'),
    ('Muziekinstrumenten', 'musical instruments'),
    ('Bloemen', 'fresh cut flowers'),
    ('Feestartikelen & cadeauverpakking', 'party & celebration'),
    ('Keramiek & boetseren', 'pottery & sculpting|modeling clay'),
    ('Kaarsen & geur maken', 'olfactory arts|raw candle wax|wick tabs| > wicks|candle making'),
    ('Naaien & handwerken', r'spinning wheel|textile craft machines|crafting fibers|sewing|knitting|crochet|needlecraft|embroidery|quilting|fabric|yarn| > zippers(?: >|$)'),
    ('Tekenen & schilderen', 'painting|drawing|art paper|paint brushes|canvas'),
    ('Papierknutselen & decoreren', r'arts & crafts.*(?:scrapbook|paper crafts|decorative stamps|stamping kits|stencils)'),
    ('Overig knutselmateriaal', 'arts & crafts'),
    ('Doe-het-zelf & gereedschap', 'hardware'),
    ('Bar & cocktails', r' > alcoholic beverages(?: >|$)|low alcohol|barware|cocktail|corkscrew'),
    ('Koffie, thee & cacao', r'(?: > beverages| > kitchen & dining).*\b(?:coffee|tea|hot chocolate|cocoa)\b'),
    ('Snoep & chocolade', 'candy & chocolate'),
    ('Frisdrank & andere dranken', 'beverages'),
    ('Make-up & nagels', 'makeup|nail care|nail tools|cosmetic tool cleansers'),
    ('Haarverzorging', 'hair care|hair styling'),
    ('Bad & lichaamsverzorging', 'bath & body|bath additives|bath brushes|body wash'),
    ('Parfum', 'perfumes & colognes'),
    ('Huisgeur & geurkaarsen', 'home fragrance'),
    ('Huidverzorgingshulpmiddelen', 'skin care tools'),
    ('Huidverzorging', 'cosmetics'),
    ('Kamperen & wandelen', 'camping & hiking'),
    ('Meubels', r'^furniture(?: >|$)'),
    ('Tuin & buitendecoratie', 'garden & stepping|garden sculptures|fountains & ponds|wind wheels|rain chains|weather vanes'),
    ('Raamdecoratie & woontextiel', r'home & garden > decor.*(?:window treatment|pillows|cushion)'),
    ('Seizoensdecoratie', 'seasonal & holiday'),
    ('Klokken', ' > clocks|clock parts'),
    ('Kunst & wanddecoratie', ' > artwork|picture frames|decorative tapestries|shadow boxes'),
    ('Verlichting', r' > flameless candles(?: >|$)'),
    ('Woondecoratie', 'home & garden > decor'),
    ('Bakken', r' > bakeware(?: >|$)|baking|cookie cutters|cake decorating|rolling pin|cr[eê]pe pans|food & drink stencils'),
    ('Keukenmessen & slijpen', 'kitchen knives|knife sharpeners'),
    ('Barbecue & grillen', 'grilling|barbecue|grill accessories'),
    ('Tafelen & serveren', 'napkin|serving|tableware|dinnerware|drinkware'),
    ('Keukenorganisatie', 'kitchen organizers|food storage'),
    ('Koken & keukengerei', 'kitchen & dining'),
    ('Yoga & pilates', 'yoga & pilates'),
    ('Cardio', ' > cardio'),
    ('Herstel & mobiliteit', 'foam roller|inversion tables'),
    ('Fitness & krachttraining', 'fitness & general exercise'),
    ('Biljart', 'indoor games > billiards'),
    ('Darts', 'indoor games > throwing darts'),
    ('Tafeltennis', 'indoor games > ping pong'),
    ('Bowling', 'indoor games > bowling'),
    ('Overige tafelspellen', 'indoor games'),
    ('Kamperen & wandelen', 'camping & hiking|outdoor recreation'),
    ('Puzzels', 'toys & games > puzzles'),
    ('Bord- & kaartspellen', 'toys & games > games'),
    ('Educatief speelgoed', 'educational toys'),
    ('Creatief speelgoed', 'art & drawing toys'),
    ('Buitenspeelgoed & sportspel', 'sports toy|beach & sand|flying toy|riding toy'),
    ('Voertuigen & afstandsbediening', 'play vehicles|remote control toy'),
    ('Badspeelgoed', ' > bath toys'),
    ('Knuffels', r' > stuffed animals(?: >|$)'),
    ('Poppen & rollenspel', 'dolls, playsets & toy figures|pretend play'),
    ('Ander speelgoed', 'toys & games > toys'),
]

# Strong title clues can specialize or correct the source category.
TITLE_RULES = [
    ('Fietsen', r'\b(bicycle|bike light|bike helmet|rear bike light|fahrrad|fiets|lupine c14)\b'),
    ('Yoga & pilates', r'\b(yoga mat|pilates|yogamat)\b'),
    ('Kamperen & wandelen', r'\b(sleeping bag|camping stove|camping lantern|hiking backpack)\b'),
    ('Bar & cocktails', r'\b(cocktail shaker|wine glasses|whiskey decanter)\b'),
    ('Koffie, thee & cacao', r'\b(coffee maker|espresso machine|tea infuser|milk frother)\b'),
    ('Tekenen & schilderen', r'\b(watercolou?r set|paint brush set|acrylic paint|sketchbook)\b'),
    ('Fotografie', r'\b(camera lens|camera tripod|digital camera)\b'),
    ('Honden', r'\b(dog bed|dog harness|dog collar|dog leash)\b'),
    ('Katten', r'\b(cat bed|cat harness|cat collar|cat tree)\b'),
    ('Hoofdtelefoons & speakers', r'\b(bluetooth speaker|headphones|earbuds)\b'),
    ('Muziekinstrumenten', r'\b(synthesizer|ukulele|acoustic guitar|electric guitar)\b'),
    ('Bakken', r'\b(cake pan|baking tray|cookie cutter|rolling pin)\b'),
    ('Puzzels', r'\b(jigsaw puzzle|legpuzzel)\b'),
    ('Bouwspeelgoed & modelbouw', r'\b(lego|model kit|building blocks)\b'),
    ('Baby & peuter', r'\b(swaddle|baby bouncer|baby teething toy)\b'),
    ('Verlichting', r'\b(table lamp|desk lamp|floor lamp|flameless candle)\b'),
    ('Bad & lichaamsverzorging', r'\b(bath bomb|body scrub|body lotion|shower gel)\b'),
    ('Parfum', r'\b(eau de parfum|solid cologne)\b'),
    ('Huisgeur & geurkaarsen', r'\b(reed diffuser|scented candle)\b'),
    ('Make-up & nagels', r'\b(makeup set|makeup kit|makeup brush cleaner)\b'),
]

# Extra interests backed by the product type or explicit intended use.
SECONDARY_RULES = [
    ('Creatief speelgoed', 'Tekenen & schilderen', r'art & drawing toys(?! > play dough)'),
    ('Baby & peuter', 'Educatief speelgoed', r'\b(stacking toy|activity toy|early learning)\b'),
    ('Tuindieren & vogelhuisjes', 'Tuin & buitendecoratie', 'bird & wildlife'),
    ('Yoga & pilates', 'Fitness & krachttraining', r'\b(yoga mat|yogamat|exercise mat)\b'),
    ('Kamperen & wandelen', 'Verlichting', r'\b(lantern|headlamp|flashlight|camping light)\b'),
    ('Kamperen & wandelen', 'Koken & keukengerei', r'\b(cookware|camping stove|cooking set|camping kettle)\b'),
    ('Tassen & portemonnees', 'Fotografie', r'\b(camera bag|camera backpack)\b'),
    ('Bouwspeelgoed & modelbouw', 'Educatief speelgoed', r'\b(stem kit|educational building|educational construction)\b'),
    ('Huisdieraccessoires', 'Honden', r'\b(for dogs|dogs? (and|&) cats?|cats? (and|&) dogs?)\b'),
    ('Huisdieraccessoires', 'Katten', r'\b(for cats|dogs? (and|&) cats?|cats? (and|&) dogs?)\b'),
]
GENERIC = {'Huisdieraccessoires', 'Hoeden & andere modeaccessoires',
           'Overig knutselmateriaal', 'Huidverzorging', 'Woondecoratie',
           'Koken & keukengerei', 'Fitness & krachttraining',
           'Ander speelgoed', 'Frisdrank & andere dranken'}

TITLE_CONTEXTS = {
    'Honden': r'^animals & pet supplies',
    'Katten': r'^animals & pet supplies',
    'Baby & peuter': r'^baby & toddler|baby & toddler clothing',
    'Fietsen': r'sport safety lights|cycling|bicycle',
    'Bakken': r'kitchen & dining',
    'Make-up & nagels': r'cosmetics',
    'Muziekinstrumenten': r'musical instruments',
}
ACCESSORY_PATH = re.compile(
    r'\b(?:replacement parts|[^>]*\bparts\b|[^>]*\baccessories)\s*(?:>|$)',
    re.IGNORECASE,
)


# Reviewed exceptions where the title or description contradicts a plausible
# Shopify classification, or where the product is a specialist component.
REVIEWED_CATEGORIES = {
    'shopify_00010': 'Bad & lichaamsverzorging',
    'shopify_00085': 'Koken & keukengerei',
    'shopify_00116': 'Bouwspeelgoed & modelbouw',
    'shopify_00132': 'Muziekaccessoires',
    'shopify_00151': 'Naaien & handwerken',
    'shopify_00161': 'Koken & keukengerei',
    'shopify_00166': 'Tafelen & serveren',
    'shopify_00178': 'Tafelrollenspellen',
    'shopify_00374': 'Tassen & portemonnees',
    'shopify_00437': 'Fitness & krachttraining',
    'shopify_00458': 'Naaien & handwerken',
    'shopify_00575': 'Koken & keukengerei',
    'shopify_00566': 'Muziekproductie & synthesizermodules',
    'shopify_00582': 'Muziekaccessoires',
    'shopify_00605': 'Huidverzorgingshulpmiddelen',
    'shopify_00636': 'Naaien & handwerken',
    'shopify_00692': 'Muziekboeken & bladmuziek',
    'shopify_00716': 'Muziekaccessoires',
    'shopify_00733': 'Woondecoratie',
    'shopify_00739': 'Fitness & krachttraining',
    'shopify_00845': 'Schrijven & papierwaren',
    'shopify_00874': 'Naaien & handwerken',
    'shopify_00878': 'Tekenen & schilderen',
    'shopify_00926': 'Barbecue & grillen',
    'shopify_00947': 'Puzzels',
    'shopify_00998': 'Tafelrollenspellen',
    'shopify_01099': 'Bouwspeelgoed & modelbouw',
    'shopify_01144': 'Verlichting',
    'shopify_01183': 'Naaien & handwerken',
    'shopify_01185': 'Naaien & handwerken',
    'shopify_01211': 'Muziekproductie & synthesizermodules',
    'shopify_01233': 'Naaien & handwerken',
    'shopify_01351': 'Koken & keukengerei',
    'shopify_01378': 'Baby & peuter',
    'shopify_01606': 'Hoeden & andere modeaccessoires',
    'shopify_01625': 'Tafelrollenspellen',
    'shopify_01626': 'Baby & peuter',
    'shopify_01793': 'Honden',
    'shopify_01827': 'Olie, azijn & smaakmakers',
    'shopify_01849': 'Fietsen',
    'shopify_01853': 'Tekenen & schilderen',
    'shopify_01870': 'Doe-het-zelf & gereedschap',
    'shopify_01885': 'Educatief speelgoed',
    'shopify_01894': 'Doe-het-zelf & gereedschap',
    'shopify_01940': 'Doe-het-zelf & gereedschap',
    'shopify_02031': 'Koken & keukengerei',
    'shopify_02064': 'Tekenen & schilderen',
    'shopify_02153': 'Woondecoratie',
    'shopify_02265': 'Tekenen & schilderen',
    'shopify_02331': 'Naaien & handwerken',
    'shopify_02388': 'Woondecoratie',
    'shopify_02639': 'Kinderboeken',
}
REVIEWED_EXCLUSIONS = {
    'shopify_00043': 'industrieel signaalapparaat',
    'shopify_00207': 'industrieel tijdrelais',
    'shopify_00485': 'vervangende modelvleugel',
    'shopify_00988': 'montageonderdeel voor gordijnroede',
    'shopify_01532': 'verlengstuk voor trainingsmateriaal',
    'shopify_01643': 'specialistische modelbouwschaar',
    'shopify_01811': 'industrieel signaalapparaat',
    'shopify_01842': 'modelbouwonderdeel',
    'shopify_02782': 'reparatieset voor ratel',
}


def matching_categories(rules, text):
    return list(dict.fromkeys(category for category, pattern in rules
                              if re.search(pattern, text, re.IGNORECASE)))


def categorize(row):
    path = row['originele_categorie']
    title = row['titel']
    source = matching_categories(PATH_RULES, path)
    title_matches = matching_categories(TITLE_RULES, title)
    clues = [category for category in title_matches
             if category not in TITLE_CONTEXTS
             or re.search(TITLE_CONTEXTS[category], path, re.IGNORECASE)]
    if not source and not clues:
        raise ValueError(f'No category for {row["product_id"]}: {path}')
    corrected = CATEGORIES.get(row['product_id'])
    reviewed = corrected or REVIEWED_CATEGORIES.get(row['product_id'])
    primary = reviewed or (clues[0] if clues else source[0])
    product_details = f'{path}\n{title}'
    secondary = [category for main, category, pattern in SECONDARY_RULES
                 if main == primary and re.search(pattern, product_details, re.IGNORECASE)]
    if row['product_id'] in SECOND_CATEGORIES:
        secondary = [SECOND_CATEGORIES[row['product_id']]]
    categories = [primary, *dict.fromkeys(secondary)][:5]
    weights = {
        1: [100], 2: [80, 20], 3: [70, 20, 10],
        4: [65, 15, 10, 10], 5: [60, 15, 10, 10, 5],
    }[len(categories)]
    if primary == 'Huisdieraccessoires' and set(secondary) == {'Honden', 'Katten'}:
        weights = [60, 20, 20]
    review = []
    if not reviewed and not clues and primary in GENERIC:
        review.append('brede categorie')
    if row['product_id'] in REVIEWED_EXCLUSIONS:
        review.append(f'ongeschikt voor cadeauadvies: {REVIEWED_EXCLUSIONS[row["product_id"]]}')
    # These warnings ask for a manual check, which a corrected product has already had.
    if not corrected and source and clues and source[0] != primary and source[0] not in secondary:
        review.append('titel wijkt af van Shopify-categorie')
    if len(clues) > len(categories):
        review.append('meerdere categorieën mogelijk op basis van titel')
    if not corrected and title_matches != clues:
        review.append('titelterm heeft een andere betekenis binnen de Shopify-categorie')
    leaf = path.rsplit(' > ', maxsplit=1)[-1]
    accessory = bool(ACCESSORY_PATH.search(leaf) or re.search(
        r'\b(replacement|spare part|replacement cover|ersatzteil)\b', title, re.IGNORECASE))
    if accessory:
        review.append('accessoire of onderdeel; controleer of het los geschikt is als cadeau')
    audience = product_audience(row, primary)
    minimum, maximum = AGE_LIMITS.get(row['product_id'], (audience.minimum, audience.maximum))
    if audience.review:
        review.append('leeftijdsdoelgroep controleren')
    return {
        'product_id': row['product_id'],
        'titel': title,
        'originele_categorie': path,
        'categoriegewichten_pct': dict(zip(categories, weights)),
        'leeftijd_min': minimum,
        'leeftijd_max': maximum,
        'controlepunten': review,
    }


def main():
    with (DIRECTORY / 'producten.csv').open(encoding='utf-8-sig', newline='') as source:
        rows = list(csv.DictReader(source))
    items = [categorize(row) for row in rows]
    if len({item['product_id'] for item in items}) != len(rows):
        raise ValueError('Product-ID duplicaat')
    catalog = sorted({category for item in items for category in item['categoriegewichten_pct']})
    for item in items:
        weights = item['categoriegewichten_pct']
        if not 1 <= len(weights) <= 5 or sum(weights.values()) != 100:
            raise ValueError(f'Ongeldige categoriegewichten: {item["product_id"]}')
    # CSV can be filtered by category and review status without opening the app.
    with (DIRECTORY / 'cadeaucategorieen.csv').open('w', encoding='utf-8-sig', newline='') as output:
        columns = ['product_id', 'titel', 'originele_categorie',
                   'hoofdcategorie', 'categoriegewichten_pct', 'leeftijd_min', 'leeftijd_max', 'controlepunten']
        writer = csv.DictWriter(output, fieldnames=columns)
        writer.writeheader()
        for item in items:
            weights = item['categoriegewichten_pct']
            writer.writerow({
                **item,
                'hoofdcategorie': next(iter(weights)),
                'categoriegewichten_pct': json.dumps(weights, ensure_ascii=False),
                'controlepunten': ' | '.join(item['controlepunten']),
            })
    print(f'{len(items)} producten, {len(catalog)} gebruikte categorieën, '
          f'{sum(bool(item["controlepunten"]) for item in items)} producten gemarkeerd voor controle, '
          f'{sum(len(item["categoriegewichten_pct"]) > 1 for item in items)} met meerdere categorieën')


if __name__ == '__main__':
    main()
