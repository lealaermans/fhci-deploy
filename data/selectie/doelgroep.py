"""Infer recommendation ages from explicit supplier information."""
import re
from dataclasses import dataclass

YEAR = r'years?(?:[ -]*old)?|yrs?\.?|jaar|jaren|ans|años|anos|anni|ani|jahre[n]?|år'
MONTH = r'months?|maanden|mnd|mois|meses?|mesi|monate[n]?'
SEPARATOR = r'(?:-|–|—|to|tot|à|a|hasta|bis)'
AGE_HEADING = r'(?:age range|ages?|aged|age group|leeftijd(?:sindicatie)?|âge|edad(?:es)?|idade|età|alter|vârsta(?: recomandată)?)'
AGE_RANGE = re.compile(
    rf'\b(?:(?P<heading>{AGE_HEADING})\s*[:=]?\s*)?'
    rf'(?P<min>\d{{1,2}})\s*{SEPARATOR}\s*(?P<max>\d{{1,2}})\s*(?P<unit>{YEAR}|{MONTH})?(?![\w/])'
    rf'|\b(?:up to|tot(?: en met)?|jusqu[\'’]à|hasta|bis)\s*(?P<max_only>\d{{1,2}})\s*(?P<unit_max>{YEAR}|{MONTH})\b',
    re.I,
)
AGE_MIN = re.compile(
    rf'\b(?:{AGE_HEADING})\s*[:=]?\s*(?P<plus_first>\+)?\s*(?P<age>\d{{1,2}})'
    rf'\s*(?P<unit>{YEAR}|{MONTH})?(?(plus_first)|(\s*\+|\s+and (?:up|over|older)\b|\s+of ouder\b))'
    rf'|\b(?:vanaf|from (?:the )?age(?: of)?|à partir de|a partir de|ab)\s+(?P<age_from>\d{{1,2}})\s*(?P<unit_from>{YEAR}|{MONTH})\b'
    rf'|\b(?P<age_suffix>\d{{1,2}})\s*(?P<unit_suffix>{YEAR}|{MONTH})\s*(?:\+|and up\b|of ouder\b|and older\b)',
    re.I,
)
AGE_CONTEXT = re.compile(
    rf"\b{AGE_HEADING}\b\s*[:=]?\s*$"
    r"|\b(?:babies|infants|toddlers|newborns|children|kids|boys|girls|teenagers|baby's|baby’s|peuters|"
    r"kinderen|kleuters|enfants|bebés|niños|niñas|bambini|copii)\b"
    r"(?:\s+(?:of|age[ds]?|van|de|da|von)){0,2}\s*[:=,(]?\s*$",
    re.I,
)
SIZE_INDEX = re.compile(r'^\s*(?:\d{1,2}\s*[-–—]\s*\d{1,2}\s+){2}')
DURATION_CONTEXT = re.compile(
    r'\b(?:lasts?|life(?:span|time)?|durability|durée|warranty|garantie|battery|batterij|'
    r'berging|storage|rijping|aging|aged in|aged for|for over|since|vintage|'
    r'tenure|experience|after|na)\b[^.!?\n]{0,26}$', re.I,
)

YOUNG = (
    r'kids?|children|child(?:ren[\'’]s|[\'’]s)?|toddlers?|preteens?|teens?|'
    r'kinderen|kleuters?|peuters?|tieners?|enfants?|niños?|niñas?|'
    r'crianças?|bambin[ioe]|kinder|copii|barn'
)
INFANT = r'bab(?:y|ies|ys|y[\'’]s)|newborns?|toddlers?|infants?|peuters?|kleuters?|pasgeborenen|bébés?'
ADULT = r'adults?|grown[ -]?ups?|volwassenen|erwachsene|adult[eo]s?|adulti'
YOUNG_WORD = re.compile(rf'\b(?:{YOUNG}|{INFANT})\b', re.I)
INFANT_WORD = re.compile(rf'\b(?:{INFANT})\b', re.I)
SHARED_AUDIENCE = re.compile(
    rf'\b(?:{YOUNG}|{INFANT})\b\s*(?:,|and|&|en|et|y|e|und|/|or|of|ou)?\s*\b(?:{ADULT})\b'
    rf'|\b(?:{ADULT})\b\s*(?:,|and|&|en|et|y|e|und|/|or|of|ou)?\s*\b(?:{YOUNG}|{INFANT})\b'
    rf'|\b(?:{ADULT})\s+can use\b|\bused not only by (?:{ADULT})\b'
    rf'|\b(?:also (?:suitable )?for|auch für|ook (?:geschikt )?voor)\s+(?:{YOUNG}|{INFANT})\b'
    r'|\b(?:the whole family|the entire family|gift for family (?:and|&) friends|het hele gezin|de hele familie|toute la famille|toda la familia)\b',
    re.I,
)
ALL_AGES = re.compile(r'\b(?:all age(?: groups?|s)|every age|alle leeftijden)\b', re.I)
EXPLICIT_CHILD = re.compile(
    rf'\b(?:for|voor|für|per|para|pour|pentru)\s+(?:(?:the|little|young|de|les|os|los|as|las|your|uw|je|mici|miciuna)\s+){{0,3}}(?:{YOUNG}|{INFANT})\b'
    r'|\bchildren[\'’]s\b|\bkinder(?:speelgoed|skateboard|boek|puzzel|fiets|bootje|schaartjes?|gitaar|trommel|set)\w*\b'
    r'|\b(?:designed|made|intended|recommended|gemaakt|ontworpen|bedoeld)\b[^.!?]{0,42}\b(?:young minds|little hands|little ones|kleine handjes)\b',
    re.I,
)
CHILD_TITLE = re.compile(
    r"\b(?:kids?|child(?:ren)?(?:['’]s)?|youth)\s+(?:(?:digital|mini|boys|girls|child|sports|practice)\s+){0,5}"
    r"(?:cameras?|chanter|piggy bank|training vest|scrimmage pinnies)\b"
    r"|\b(?:panier de basket|appareil photo)\s+(?:pour\s+)?enfants?\b"
    r"|\bbaby\s+(?:boys|girls)\b",
    re.I,
)
CHILD_PLAY = re.compile(
    r"\b(?:encourages?|helps?|teaches?|lets?)\s+(?:your\s+)?(?:kids?|children|toddlers?)\b"
    r"|\b(?:kids?|children|l[’']enfant|kinderen)\s+(?:can|will love|learn|développe|apprend|kan|kunnen|leren)\b"
    r"|\b(?:met je kind meegroeit|para seu filho|para tu hijo|pentru copii)\b",
    re.I,
)
SAFETY_TEXT = re.compile(
    r'\b(?:not (?:intended|suitable) for|unsuitable for|keep (?:out of reach of|away from)|'
    r'not for|warning|choking hazard|niet geschikt voor|buiten het bereik van|avertissement|'
    r'contraindicat|adult supervision)\b[^.!?]{0,100}',
    re.I,
)
INCIDENTAL_CHILD = re.compile(
    rf'\b(?:safe(?:r|st)?|safety|best)\s+for\s+(?:the\s+)?(?:{YOUNG}|{INFANT})\b'
    r"|\b(?:not a toy or children['’]s|children['’]s day)\b"
    rf'|\b(?:as an idea|for example|many uses)\b[^.!?\n]{{0,80}}\b(?:{YOUNG}|{INFANT})\b'
    rf'|\bfor\s+(?:the\s+)?(?:{YOUNG}|{INFANT})\s+(?:to participate|parties)\b',
    re.I,
)
PARENT_PRODUCT = re.compile(r'maternity (?:belts?|support bands?|clothing)|postpartum belly|pregnan\w* (?:women|belly band)', re.I)
INFANT_PATH = re.compile(r'(?:^| > )baby & toddler\s*>\s*baby toys & activity equipment\b', re.I)
YOUNG_LABELS = {'Baby & peuter': 5, 'Kinderboeken': 17}
PLAY_CONTEXT = re.compile(r'\b(?:toy[s]?|speelgoed|playsets?|pretend play|montessori|juguete[s]?|brinquedos?)\b', re.I)
YOUNG_PLAY_TITLE = re.compile(
    r'\b(?:my first|mon premier|mi primer|mijn eerste)\b'
    r'|\b(?:kids?|children|toddlers?)\s+(?:musical|educational|toy|training|play)\b'
    r'|\b(?:de juguete|voor de kleintjes|babyrammelaar|baby rattle|zorn[ăa]itoare|sonajero|hochet)\b', re.I,
)
CHILD_THEME = re.compile(r"\b(?:spidey|peppa pig|paw patrol|gabby(?:[\'’]s (?:dollhouse|poppenhuis)| y la casa mágica)|fisher[ -]price)\b", re.I)


@dataclass(frozen=True)
class Audience:
    minimum: int | None = None
    maximum: int | None = None
    review: bool = False


def years(value, unit):
    count = int(value)
    return count // 12 if unit and re.fullmatch(MONTH, unit, re.I) else count


def is_age_context(text, match, unit, infant_title):
    before = text[max(0, match.start() - 70):match.start()]
    if DURATION_CONTEXT.search(before):
        return False
    return (unit is not None and 'old' in unit.lower()
            or bool(AGE_CONTEXT.search(before))
            or (infant_title and bool(unit and re.fullmatch(MONTH, unit, re.I))))


def given_age_limits(text, *, infant_title=False):
    minimums, maximums, open_minimums = set(), set(), set()
    for match in AGE_RANGE.finditer(text):
        if SIZE_INDEX.match(text[match.end():]):
            continue
        if match['max_only'] is not None:
            if is_age_context(text, match, match['unit_max'], infant_title):
                maximums.add(years(match['max_only'], match['unit_max']))
            continue
        if not match['heading'] and not is_age_context(text, match, match['unit'], infant_title):
            continue
        low, high = (years(match[key], match['unit']) for key in ('min', 'max'))
        if low <= high:
            minimums.add(low)
            maximums.add(high)

    for match in AGE_MIN.finditer(text):
        if match['age_suffix'] is not None:
            if not is_age_context(text, match, match['unit_suffix'], infant_title):
                continue
            open_minimums.add(years(match['age_suffix'], match['unit_suffix']))
        else:
            open_minimums.add(years(match['age'] or match['age_from'], match['unit'] or match['unit_from']))
    return minimums | open_minimums, maximums, open_minimums


def product_audience(row, primary):
    title = SAFETY_TEXT.sub(' ', row['titel'])
    path = row['originele_categorie']
    description = SAFETY_TEXT.sub(' ', row['omschrijving'])
    text = f'{title}\n{description}'

    if PARENT_PRODUCT.search(f'{path}\n{title}'):
        # The baby is not the recipient of a maternity garment or support belt.
        return Audience(review=primary == 'Baby & peuter')

    infant_title = bool(INFANT_WORD.search(title))
    title_min, title_max, title_open_min = given_age_limits(title, infant_title=infant_title and primary == 'Baby & peuter')
    desc_min, desc_max, desc_open_min = given_age_limits(description)
    minimums, maximums = title_min | desc_min, title_max | desc_max
    conflicting = len(minimums) > 1 or len(maximums) > 1
    minimum = next(iter(minimums), None) if not conflicting else None
    maximum = next(iter(maximums), None) if not conflicting else None
    if minimum is not None and maximum is not None and minimum > maximum:
        minimum, maximum, conflicting = None, None, True

    audience_title = INCIDENTAL_CHILD.sub(' ', title)
    audience_description = INCIDENTAL_CHILD.sub(' ', description)
    title_for_children = bool(EXPLICIT_CHILD.search(audience_title)
                              or CHILD_PLAY.search(audience_title)
                              or CHILD_TITLE.search(audience_title))
    if SHARED_AUDIENCE.search(text) or (not title_for_children and ALL_AGES.search(text)):
        return Audience(minimum=minimum, review=conflicting or maximum is not None)

    play_context = bool(PLAY_CONTEXT.search(f'{title}\n{path}'))
    description_for_children = bool(EXPLICIT_CHILD.search(audience_description)
                                    or (play_context and CHILD_PLAY.search(audience_description)))
    infant_context = bool(INFANT_PATH.search(path)) and (primary in YOUNG_LABELS or title_for_children or description_for_children)
    young_play = play_context and (
        CHILD_THEME.search(title) or YOUNG_PLAY_TITLE.search(title)
    )

    if maximum is not None and minimum in title_open_min | desc_open_min and not (
        primary in YOUNG_LABELS or title_for_children or description_for_children or young_play
    ):
        return Audience(minimum=minimum, review=True)

    if maximum is None:
        if infant_context or primary == 'Baby & peuter':
            maximum = 5
        elif primary == 'Kinderboeken':
            maximum = 17
        elif title_for_children or description_for_children or young_play:
            maximum = 5 if infant_title else 17
    if minimum is not None and maximum is not None and minimum > maximum:
        return Audience(review=True)
    return Audience(minimum, maximum, conflicting or (maximum is None and bool(YOUNG_WORD.search(title))))
