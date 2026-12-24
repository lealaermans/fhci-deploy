# fhci

## Shopify-catalogus lokaal testen

`npm ci` installeert de dependencies. Kies daarna een lokale modus.

- `npm run dev:shopify` gebruikt geselecteerde cadeaus met een gevonden prijs.
- `npm run dev:shopify:all` gebruikt alle geschikte cadeaus, ook met de gekozen bedragen uit de kolom `prijs_te_gebruiken_eur`.
- `npm run dev` doet hetzelfde als `npm run dev:shopify:all`. Voor de voorbeeldcadeaus: `npx vite`.

De startpagina `/` is de studieflow voor deelnemers: startscherm (persoonsnummer,
versienummer, twee voornamen) → ronde 1 → vragenlijstscherm → ronde 2 →
vragenlijstscherm → bedankt. De volgorde per versienummer staat in
`src/study/studyConfig.ts`. De live en statische quiz los openen kan via `/onderzoek`
(of rechtstreeks `/live` en `/static`). De studieflow slaat geen gegevens op en stuurt
geen namen, persoonsnummers of codes naar de server. Alleen de stand van de flow staat
in `sessionStorage` van het tabblad, zodat herladen op hetzelfde scherm uitkomt;
"Nieuwe deelnemer" wist alles.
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

## Claude Haiku-koppeling

Standaard komen de dit-of-dat-vragen, de kandidaat-cadeaus en de uitleg van **Claude Haiku 5.5** (`claude-haiku-5-5`).
De browser praat alleen met onze eigen API (`/api/session/start` en `/api/session/step`). Alleen de server kent de API-sleutel.

**Verloop van een sessie**

1. Na het formulier (leeftijd, hobby's, budget) filtert gewone code de catalogus tot max. 250 cadeaus (`server/prefilter.ts`).
   Claude kiest daaruit 25 kandidaten met een startgewicht, schrijft uitleg bij de top 3 en bedenkt de eerste vraag.
2. Na elk antwoord stelt Claude gewichtsaanpassingen voor, schrijft uitleg en bedenkt de volgende vraag (10 vragen in totaal).
3. **Onze code** past de regels toe en bepaalt de top 3: aanpassing tussen −20 en +20, gewicht tussen 0 en 100, onbekende id's genegeerd, herhaalde vragen of onderwerpen geweigerd (`server/session.ts`).
   Claude moet bij elke stap eerst de gekozen optie letterlijk overnemen. Klopt die niet met wat de deelnemer koos, dan vraagt de code het één keer opnieuw. Klopt ze dan nog niet, dan wordt niets van die stap toegepast.
4. Mislukt een call (fout, time-out, onvolledig antwoord), dan loopt de sessie door met een reservevraag uit `src/data/questions.ts`. De log markeert die stap als `fallback`.

`/live` en `/static` doen exact dezelfde API-calls; enkel het live paneel verschilt.

**Vooraf rekenen (kortere wachttijd)**

Zodra een vraag op het scherm staat, berekent de browser al beide mogelijke volgende stappen, één per optie (`src/features/claude/stepPrefetcher.ts`). Klikt de deelnemer, dan staat het antwoord meestal al klaar; anders wacht de app alleen nog de resterende tijd. Het antwoord voor de andere optie wordt niet gebruikt.

- Dit kost ongeveer twee keer zoveel tokens per vraag. Elke call komt in de sessielog als `ai`-event met een `callId`, ook de ongebruikte, zodat de kosten volledig zijn.
- Het `answer`-event vermeldt welke call gebruikt werd (`callId`), welke voor de andere optie was (`otherCallId`), hoe lang de deelnemer nadacht (`thinkMs`) en of het antwoord al klaarstond (`readyAtClick`).
- Het `shown`-event vermeldt hoe lang de deelnemer echt wachtte, van klik tot volgend scherm (`waitMs`).
- Na "Vorige" en hetzelfde antwoord krijgt de deelnemer dezelfde volgende vraag terug, zonder nieuwe calls.
- Wachttijden testen zonder kosten: `CLAUDE_MOCK=1 CLAUDE_MOCK_DELAY_MS=8000 npm run dev`.

**Privacy (PRET G-2026-12288)**

- De naam van de ontvanger blijft in de browser. Claude schrijft `{name}` en de browser vult de naam lokaal in. Een test controleert dat de naam niet in het verzoek zit.
- Naar Anthropic gaan alleen leeftijdsgroep, budget, hobby's en de gekozen opties, met een willekeurig sessie-ID.
- Elke Claude-call (prompt, output, tokens, terugval) komt als `ai`-event in de sessielog in de browser. Open de app met `?research` om de log op het eindscherm te downloaden. De server logt geen prompts.

**Toegangscode**

Elke bezoeker moet eerst de studiecode ingeven, anders opent de app niet. De backend controleert de code ook bij elke call, zodat niemand zonder code tegoed kan verbruiken.

- Stel de code in met `STUDY_ACCESS_CODE`: op Vercel verplicht, lokaal optioneel (leeg = geen toegangsscherm).
- Een link met de code erin opent de app meteen, bv. `/live?code=...`. De code verdwijnt dan uit de adresbalk.
- De code blijft bewaard tot het tabblad sluit. Ze komt niet in de sessielog.
- Na de studie verander je de code op Vercel en voer je een redeploy uit. Dan werkt geen enkele oude link nog.

**Lokaal starten**

```sh
cp .env.example .env.local      # vul ANTHROPIC_API_KEY in; .env.local staat in .gitignore
npm install
npm run claude:check            # één echte call (± €0,002): controleert sleutel, model en output
npm run dev                     # http://localhost:5173/live of /static
npm run dev:mock                # zonder API-calls (reservevragen), gratis
```

`VITE_RECOMMENDER=local npm run dev` gebruikt de oude regelgebaseerde engine.

**Vercel**

1. Project Settings → Environment Variables: `ANTHROPIC_API_KEY` en `STUDY_ACCESS_CODE` (Production en Preview). Optioneel `GIFT_CATALOG` en `SESSION_SECRET`, zie `.env.example`.
2. `vercel.json` zet de functie in regio `fra1` (Frankfurt), met max. 90 s per call. Ook de SPA-routes staan erin.
3. De sessiestate zit ondertekend in een token in de browser, omdat Vercel-functies niets onthouden tussen calls.

**Voor de studie vastleggen**

Wijzig tijdens de dataverzameling het model en de prompts niet. Elke wijziging aan `server/prompts.ts` of de regels in `server/config.ts` krijgt een nieuwe `PROMPT_VERSION`. Leg de versie vast met een git-tag, bv. `studie-v1`.
