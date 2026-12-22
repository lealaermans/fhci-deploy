"""Corrections made by hand after reading every product in the app.

Numbers are product IDs without the 'shopify_' prefix and leading zeros.
"""


def product_id(number):
    return f'shopify_{int(number):05d}'


# Correct main category -> products that the automatic rules put elsewhere.
_CATEGORIES = {
    'Ander speelgoed': '1614 1624 1921',
    'Baby & peuter': '1806',
    'Bad & lichaamsverzorging': '591 632 749',
    'Bakken': '293 483 592 757 902 1228 1317 1395 1465 1474 1547 1748 1904 1985 1992 2019 2149',
    'Bar & cocktails': '1675 2457',
    'Barbecue & grillen': '129 471 722 1105 1405 1566 1848 2034 2223',
    'Boeken': '14 216 294 514 735 843 855 1581 1664 2048',
    'Bord- & kaartspellen': '172 795 1818',
    'Bouwspeelgoed & modelbouw': '1241 1680 1775 2109',
    'Cardio': '292',
    'Creatief speelgoed': '439 548 663 1048 1489',
    'Doe-het-zelf & gereedschap': '559 853 1083 2020',
    'Educatief speelgoed': '667 1175 1828',
    'Feestartikelen & cadeauverpakking': '1841',
    'Fietsen': '1256 1577 1819 1860 1863 2075 2159',
    'Fitness & krachttraining': '1419 2085 2167',
    'Fotografie': '1761',
    'Gaming': '2015',
    'Haaraccessoires': '1157',
    'Herstel & mobiliteit': '2222 2272',
    'Hoeden & andere modeaccessoires': '756 767 1384 1436 1789 1959 2181',
    'Honden': '91 1592 1637 1750 1905 2197 2430 2469 2715 2741 2768 2779 2781 2795 2798 2814 2820 2835',
    'Huidverzorging': '205 2154 2184 2481',
    'Huidverzorgingshulpmiddelen': '687 2482 2496',
    'Huisdieraccessoires': '2451 2507 2833',
    'Kamperen & wandelen': '212 1068 1297',
    'Katten': '169 341 941 1356 2083 2126 2343 2643 2747 2767',
    'Keramiek & boetseren': '131 550',
    'Keukenmessen & slijpen': '375 416 1788',
    'Keukenorganisatie': '371 436 925 1446 1485 1582 1730 1768 1886 2082 2091 2213 2219 2527',
    'Kinderboeken': '862 1138 1171 1558 1742 2276 2361 2454 2665 2670 2671 2706 2713',
    'Koffie, thee & cacao': '23 1611 2070 2410',
    'Koken & keukengerei': '1839',
    'Kunst & wanddecoratie': '444 989 1248 1285 1725 1852',
    'Muziekaccessoires': '395 609 682 1213',
    'Muziekboeken & bladmuziek': '60 513 820 869 1036',
    'Muziekproductie & synthesizermodules': '415 758 1176 1235 1288',
    'Muzikaal speelgoed': '1734',
    'Naaien & handwerken': (
        '30 33 69 79 102 110 137 141 323 368 399 442 479 494 497 505 546 556 568 581 583 624 '
        '743 747 872 945 954 996 1060 1081 1165 1168 1186 1281 1292 1294 1536'),
    'Overig knutselmateriaal': '4 228 980',
    'Papierknutselen & decoreren': '104 208 327 808 834 2390',
    'Poppen & rollenspel': '1764',
    # No hobby asks for the labels 'Rookaccessoires' and 'Technische onderdelen',
    # so these products are never suggested.
    'Rookaccessoires': '1042 1416',
    'Schrijven & papierwaren': '111 372 644 889 1627',
    'Seizoensdecoratie': '867 1493 1979 1991',
    'Sieraden & horloges': '84 802 2155',
    'Sieraden maken': '70 329 530 579 670 695 738 829',
    'Tafelen & serveren': '370 378 805 1260 1363 1464 1674 1684',
    'Tafelrollenspellen': '109 807 1440 1733',
    'Technische onderdelen': (
        '153 351 492 702 838 866 875 1162 1312 1600 2136 2141 2190 2485 2605 2607 2660 2677 2845'),
    'Tekenen & schilderen': '55 339 373 564 956 1118 1198 1206 1257',
    'Tuin & buitendecoratie': '249 318 413 1451 1455 1584 1707 1820 1908 1936 1984',
    'Woondecoratie': '74 75 376 696 813 1010 1106 1219 1460 1597 1779 1838 1937 1966 2173',
}

# Extra category (20%) for products that also belong with a second interest.
_SECOND_CATEGORIES = {
    'Baby & peuter': '862 2276 2361 2454 2670 2671 2706',
    'Bar & cocktails': '514',
    'Educatief speelgoed': '1138 1171 1558',
    'Kamperen & wandelen': '2048',
    'Koken & keukengerei': '1664',
    'Naaien & handwerken': '216 735',
    'Papierknutselen & decoreren': '855',
}

# Books for school-age children that the shop sells as baby products, and a balance bike.
AGE_LIMITS = {
    product_id(1742): (4, 8),
    product_id(1860): (2, 5),
    product_id(2665): (8, 14),
    product_id(2713): (4, 10),
}

# Adults only. Alcoholic drinks and kitchen knives already get this limit automatically.
_ADULTS_ONLY = (
    '273 1926 2457 2562 '                               # alcohol that the shop category misses
    '386 552 641 1510 1641 1666 2023 2273 2309 2600 '   # alcohol-free wine, beer and spirits
    '83 570 1397 2367 2550 2567 2641 2655 '             # cannabis, CBD, herbal wellness and energy drinks
    '1042 1416 1552 2238 2482 '                         # smoking, sex and body products
    '419 539 982 2628 '                                 # pregnancy belts
    '672 2366 2496 '                                    # bleach, wart removal, slimming device
    '578 725 836 990 1107 1299 '                        # poker and casino
    '470 1660 2303 '                                    # alcohol print and cap, rude birthday sash
    '39 1591 1645 1951 2020 2141 '                      # outdoor and utility knives, machete
    '88 471 822 1083 1368 1894 1898 2485 2559 2660 2677 2704 2708 2813 2831 838'  # lighter, fire, power tools, laser
)


def _by_product(groups):
    result = {}
    for category, numbers in groups.items():
        for number in numbers.split():
            if product_id(number) in result:
                raise ValueError(f'{number} is listed twice')
            result[product_id(number)] = category
    return result


CATEGORIES = _by_product(_CATEGORIES)
SECOND_CATEGORIES = _by_product(_SECOND_CATEGORIES)
ADULTS_ONLY = {product_id(number) for number in _ADULTS_ONLY.split()}
