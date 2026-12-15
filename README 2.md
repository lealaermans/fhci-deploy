# Gift Finder

Cadeau-app waarin je vragen beantwoordt **over iemand anders** en cadeau-aanbevelingen krijgt.
Er zijn twee versies voor het onderzoek:

| Route     | Wat de gebruiker ziet |
|-----------|-----------------------|
| `/live`   | De top 3 staat naast de vragen en verandert na elk antwoord (met pijltjes ▲ ▼, ★ NIEUW en een korte animatie). |
| `/static` | Dezelfde vragen, maar de aanbevelingen verschijnen pas op het eindscherm. |
| `/`       | Overzichtspagina voor de onderzoekers met links naar beide versies. |

Beide versies gebruiken **exact dezelfde** componenten (`QuizFlow`). Het enige verschil is of het live paneel getoond wordt, zodat de twee condities vergelijkbaar blijven.

## Starten

```bash
npm install
npm run dev        # http://localhost:5173/live of /static
npm test           # engine + controle van de cadeau-data
npm run build      # productieversie in dist/
```

## Structuur

De schermen volgen het papieren prototype (gsm-formaat):

```
/live:  [ VRAAG 7/10 ]                   /static: [ VRAAG 7/10 ]
        [ donut + legende | top 3 ]                [ DIT ] OF [ DAT ]
        [ DIT ] OF [ DAT ]                         (↩) VORIGE
        (↩) VORIGE

eindscherm: [ donut | legende in 2 kolommen (i) ]
            ① [beeld (i)] ▬▬ kleurbalk ▬▬ / TITEL €€€ / [beschrijving + "Because you chose …"]
```

```
src/
├── app/App.tsx                  routes: /, /live, /static
├── pages/                       dunne pagina's: Live, Static, Home, NotFound
├── components/                  bouwstenen: Screen (gsm-kolom), ProgressBar, FlipCard, InfoButton, BackButton
├── features/
│   ├── intro/IntroScreen        uitleg + naam ontvanger (feedback: "hoe begin je?")
│   ├── about/AboutScreen        leeftijd, hobby's en budget van de ontvanger (één scherm)
│   ├── quiz/
│   │   ├── QuizFlow             intro → vragen → resultaten (gedeeld door beide versies)
│   │   ├── useQuiz              state: huidige vraag, antwoorden, vorige, opnieuw
│   │   ├── ThisOrThat           vraag + THIS / OR / THAT
│   │   └── OptionCard           hoge kaart; (i) draait ze om (flip-card)
│   ├── recommendations/
│   │   ├── useRecommendations   ranking nu vs. vóór het laatste antwoord
│   │   ├── LivePanel            band met donut | top 3 (alleen /live)
│   │   ├── GiftRow              ① [beeld] kleurbalk / TITEL (i) / match %
│   │   ├── CategoryBar          kleurbalk (samenstelling cadeau) + CategoryBreakdown
│   │   ├── MatchBadge           "92% match"
│   │   ├── RankChange           ▲ ▼ ★ new
│   │   └── ReasonList           "Because you chose 'Playing outside'"
│   └── results/
│       ├── ResultsScreen        eindscherm (zelfde in beide versies)
│       ├── GiftResult           één cadeau op het eindscherm
│       └── CategoryDonut        donut + legende (compact in /live, breed op eindscherm)
├── engine/                      pure logica, geen React (getest)
│   ├── about.ts                 leeftijd/budget filteren cadeaus, hobby's = licht startprofiel
│   ├── profile.ts               hobby's + antwoorden → interesseprofiel
│   ├── scoring.ts               profiel × cadeau → match % + redenen
│   ├── ranking.ts               stijgers/dalers/nieuw t.o.v. vorige ranking
│   └── vector.ts                hulpfuncties (cosine similarity …)
├── data/
│   ├── categories.ts            de 6 categorieën + kleuren
│   ├── questions.ts             de 10 vragen en hun effect op categorieën
│   └── gifts.json               VOORBEELDDATA, wordt vervangen door de echte database
├── services/
│   ├── gifts/                   waar cadeaus vandaan komen (zie hieronder)
│   └── studyLog.ts              logt events per sessie voor het onderzoek
├── content/copy.ts              ALLE teksten van de app op één plek
├── styles/global.css            alle opmaak, per scherm-onderdeel gegroepeerd
├── config.ts                    top N, aantal redenen, vertraging …
└── types.ts                     gedeelde types
```

## Hoe aanbevelingen werken

1. Elke optie van een vraag heeft `effects` (en optioneel een `imageUrl` voor de grote kaart), bv. *Playing outside* → `{ active: 3 }`.
2. De gekozen opties worden opgeteld tot een **profiel** van de ontvanger (dat is de donut).
3. Elk cadeau heeft een **samenstelling** per categorie (dat is de gekleurde balk).
4. **Match %** = cosine similarity tussen profiel en samenstelling.
5. **Redenen** = de antwoorden die het meest overlappen met waar het cadeau over gaat.
6. In `/live` wordt de ranking ook berekend *zonder* het laatste antwoord. Het verschil levert de pijltjes, de highlight en de samenvatting op.

## De cadeau-database toevoegen

De UI praat alleen met de `GiftRepository`-interface (`src/services/gifts/`). Er zijn twee manieren:

**A. JSON-bestand (eenvoudigst):** vervang `src/data/gifts.json` door de export van de database en draai `npm test`. Die controleert elk cadeau en meldt welke ongeldig zijn.

**B. API / database:** zet in `.env.local`:
```
VITE_GIFTS_API_URL=https://jouw-api/gifts
```
Dan gebruikt de app `ApiGiftRepository`, die de JSON-array van die URL ophaalt. Voor iets anders (Supabase, Firebase …) maak je een extra klasse die `GiftRepository` implementeert en kies je die in `services/gifts/index.ts`.

### Formaat van één cadeau

```json
{
  "id": "kite",
  "name": "Stunt kite",
  "price": 25,
  "description": "A sturdy two-line kite for windy days.",
  "emoji": "🪁",
  "imageUrl": "https://… (optioneel)",
  "categories": { "active": 0.8, "creative": 0.2 }
}
```

- `categories` gebruikt de ids uit `src/data/categories.ts`: `active`, `creative`, `tech`, `reading`, `music`, `cozy`.
- De gewichten moeten niet optellen tot 1, want dat gebeurt automatisch. Onbekende categorieën, dubbele ids of negatieve prijzen worden geweigerd (met een melding in de console).
- Wil je categorieën aanpassen of toevoegen: wijzig `CategoryId` in `types.ts` en de lijst in `data/categories.ts`. TypeScript wijst dan aan waar de vragen nog aangepast moeten worden.

## Onderzoekslog

Elke sessie logt `start`, `answer`, `previous`, `info_flip`, `results` en `restart` (met tijd en versie) in `sessionStorage`.
Open de app met `?research` (bv. `/live?research`). Dan staat er op het eindscherm een knop om de log als JSON te downloaden.

## Deployen

Het is een statische site (`npm run build` → `dist/`). Omdat `/live` en `/static` client-side routes zijn, moet de host alle paden naar `index.html` doorsturen. Op Netlify doe je dat met een `_redirects`-bestand met `/* /index.html 200`. Op Vercel gaat dat automatisch voor Vite-projecten.
