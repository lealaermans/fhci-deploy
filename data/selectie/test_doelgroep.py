import unittest

from doelgroep import Audience, product_audience


def audience(title, description='', path='Toys & Games > Toys > Sports Toys', primary='Ander speelgoed'):
    return product_audience({
        'titel': title,
        'omschrijving': description,
        'originele_categorie': path,
    }, primary)


class AudienceTests(unittest.TestCase):
    def test_explicit_child_audience_across_product_types(self):
        for title, description, path in (
            ('Speelgoedskateboard', 'Designed for daring young minds.', 'Toys & Games > Toys'),
            ('Koptelefoon voor kinderen', '', 'Electronics > Audio'),
            ('Mini Camera', 'Cámara diseñada para niños.', 'Electronics > Cameras'),
            ('Ultra Mini Kids Camera', '', 'Electronics > Cameras'),
            ('Panier de basket enfant', '', 'Toys & Games > Toys'),
        ):
            with self.subTest(title=title):
                self.assertEqual(audience(title, description, path), Audience(maximum=17))

    def test_explicit_ages_and_baby_months(self):
        self.assertEqual(audience('Speelset', 'For kids aged 3–8.'), Audience(3, 8))
        self.assertEqual(audience('Baby jump seat, 6-24 months', primary='Baby & peuter'), Audience(0, 2))

    def test_minimum_age_does_not_infer_a_children_only_product(self):
        self.assertEqual(audience('Vlieger', 'Suitable for ages: 5+ years.'), Audience(5))

    def test_family_toys_and_collectibles_keep_their_audience(self):
        self.assertEqual(audience('Puzzel', 'A game for the whole family.'), Audience())
        self.assertEqual(audience('Kinderpuzzel', 'Suitable for kids and adults.'), Audience())
        self.assertEqual(audience('Verzamelbare knuffel'), Audience())
        self.assertEqual(audience('Camera for kids, ages 3–8',
                                  'Share photos with family and friends. A gift for children of all ages.'),
                         Audience(3, 8))

    def test_safety_and_secondary_uses_do_not_imply_a_child_audience(self):
        for description in (
            'The cordless design is safer for children and pets.',
            'Suitable for kids. Adults can use it as a lap blanket.',
            "Not a toy or children's product. Intended for adults.",
            'As an idea, use the file as a coloring book for your kid.',
        ):
            with self.subTest(description=description):
                self.assertEqual(audience('Product', description, path='Home & Garden'), Audience())

    def test_conflicting_open_age_range_keeps_the_minimum(self):
        self.assertEqual(audience('Bingo', 'Ages 7 and up. Recommended Age: 7–14 years.'),
                         Audience(minimum=7, review=True))

    def test_durations_and_size_tables_are_not_an_age_range(self):
        for description in ('Battery lasts 3–5 years.', 'Aged for 5–10 years.', 'Size table: Edad 2-3 4-5 6-7 8-9'):
            with self.subTest(description=description):
                self.assertEqual(audience('Product', description), Audience())

    def test_ambiguous_titles_get_a_review_marker(self):
        self.assertEqual(audience('Baby Blue lint'), Audience(review=True))

    def test_maternity_products_are_not_treated_as_baby_gifts(self):
        self.assertEqual(audience('Zwangerschapsband', path='Maternity Belts & Support Bands', primary='Baby & peuter'),
                         Audience(review=True))
