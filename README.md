# fhci

## Shopify-catalogus lokaal testen

`npm ci` installeert de dependencies. Kies daarna een lokale modus.

- `npm run dev:shopify` gebruikt geselecteerde cadeaus met een gevonden prijs.
- `npm run dev:shopify:all` gebruikt alle geschikte cadeaus, ook met de gekozen bedragen uit de kolom `prijs_te_gebruiken_eur`.
- `npm run dev` doet hetzelfde als `npm run dev:shopify:all`. Voor de voorbeeldcadeaus: `npx vite`.

Op de startpagina kun je in beide Shopify-modi de live of statische quiz kiezen.
De export koppelt de prijzen uit `prijzen_werkbestand.xlsx` via de product-ID
aan de indeling in `data/selectie/cadeaucategorieen.csv`. De
hoofdcategorie is zichtbaar bij het cadeau op het resultatenscherm. De app
vergelijkt maximaal vijf gewogen productlabels per cadeau rechtstreeks met de
labels die bij de gekozen hobby's en quizantwoorden horen. Een cadeau zonder
overlap verschijnt niet in de aanbevelingen. De korte Nederlandstalige productomschrijvingen
staan in `data/selectie/shopify-beschrijvingen-nl.json`. De Nederlandstalige
weergavenamen staan in `data/selectie/shopify-namen-nl.json`. De export koppelt
beide via de product-ID. De oorspronkelijke titels en teksten staan in `producten.csv`.

Genereer de testcatalogi na wijzigingen aan de brondata opnieuw met:

```sh
python3 -B data/selectie/deel_cadeaus_in.py
python3 data/selectie/maak_app_catalogus.py
python3 data/selectie/maak_app_catalogus.py --include-estimates
```

De classificatie bewaart ook eventuele leeftijdsgrenzen uit de productinformatie.
Bij onduidelijke vermeldingen staat `leeftijdsdoelgroep controleren` in de CSV.
De app gebruikt de grenzen voor de selectie.

Voeg optioneel `--images <pad-naar-afbeeldingen>` toe om oorspronkelijke Shopify-productfoto's te kopiëren.
