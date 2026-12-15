# Claude-API integratie cadeau-aanbevelingstool

Nov 27, 2026

## Samenvatting

We gebruiken **Claude Haiku 5.5** via de Claude API, opgeroepen vanuit onze eigen backend. De geschatte kost voor het hele project is ongeveer $3 à $4, dus onder het budget van €5.

- **Twee soorten calls:** één na het formulier (profiel, kandidatenpool, startgewichten, eerste top 3 en eerste vraag) en één na elk this-or-that-antwoord (gewichtsaanpassingen, uitleg bij de top 3, volgende vraag).
- **Gewichten en top 3 zitten in onze code**, niet in het model. Het model stelt aanpassingen voor, onze code past ze toe en sorteert. Zo is elke verandering herleidbaar.
- **Nooit de volledige catalogus van \~2.900 items meesturen.** Eerst filteren we in code tot \~250 items, het model kiest daaruit een pool van 25 kandidaten. Daarna werken we enkel met die pool.
- **Versie A en B gebruiken exact dezelfde backend.** Enkel de front-end verschilt: versie B toont de tussentijdse top 3 niet.

Deze gids is opgesteld zonder toegang tot de code in de repository. De code hieronder is Python; de aanpak is dezelfde in een andere taal.

## Architectuur

De browser praat alleen met onze backend; alleen de backend praat met Claude en kent de API-sleutel.

&#91;embedded content: architectuur · browser, backend, Claude API\]

Claude geeft voorstellen terug (kandidaten, aanpassingen, uitleg, vraag). De gewichten en de top 3 berekent onze eigen code.

## Stap 0: account en API-sleutel

Een klein vooraf betaald tegoed is meteen ook een harde limiet: als het op is, stopt de API.

1. Maak een account op [platform.claude.com](https://platform.claude.com) en koop een klein tegoed (bv. $5).
2. Maak een API-sleutel aan en deel die met het team via een veilige weg, niet via de chat of e-mail.
3. Zet de sleutel in een bestand `.env` in de backend: `ANTHROPIC_API_KEY=sk-ant-...`
4. Voeg `.env` toe aan `.gitignore` **voor** de eerste commit. Een sleutel die op GitHub belandt, moet je meteen intrekken en vervangen.
5. De sleutel staat **alleen op de server**, nooit in JavaScript of HTML die naar de browser gaat. De browser praat met onze backend, de backend praat met Claude.
6. Installeer de SDK in de virtuele omgeving van de backend: `pip install anthropic pydantic python-dotenv`

De API is betalend per gebruikt token. Er is geen abonnement nodig.

## Stap 1: catalogus eenmalig voorbereiden

We laten Haiku elk van de \~2.900 cadeaus één keer taggen met een vaste woordenlijst. Daarna kunnen we in gewone code filteren. Dit kost samen ongeveer $0,15.

Per cadeau bewaren we in `catalog.json`:

| Veld | Voorbeeld | Bron |
| --- | --- | --- |
| `id` | `B07XYZ123` | dataset |
| `title` | Bordspel Catan | dataset |
| `price_eur` | 34.99 | dataset |
| `url` | https://www.amazon.fr/dp/B07XYZ123 | dataset of zelf gemaakt |
| `category` | spellen | dataset of Haiku |
| `interests` | \["spelletjes", "gezelschap"\] | Haiku, uit vaste lijst |
| `style` | \["gezellig", "praktisch"\] | Haiku, uit vaste lijst |
| `summary_nl` | Strategisch bordspel voor 3 tot 4 spelers. | Haiku, max. 1 zin |

Leg de woordenlijsten vooraf vast als team, bv. 20 à 30 interesses (koken, sport, lezen, muziek, reizen, gaming, tuinieren, ...) en 6 à 8 stijlen (praktisch, luxe, grappig, creatief, ervaring, ...). Gebruik dezelfde lijsten in het formulier, dan kan de voorfilter in stap 2 exact matchen.

Script om te taggen, in groepjes van 40 items per call:

```python
import json
from typing import Literal
from pydantic import BaseModel
from anthropic import Anthropic
from dotenv import load_dotenv

load_dotenv()
client = Anthropic()
MODEL = "claude-haiku-5-5"

INTERESTS = ["koken", "sport", "lezen", "muziek", "reizen", "gaming", "tuinieren", "spelletjes"]  # aanvullen
STYLES = ["praktisch", "luxe", "grappig", "creatief", "ervaring", "gezellig"]

class ItemTags(BaseModel):
    id: str
    category: str
    interests: list[str]
    style: list[str]
    summary_nl: str

class TagBatch(BaseModel):
    items: list[ItemTags]

items = json.load(open("raw_items.json"))   # id, title, price_eur, url, description
tagged = []
for i in range(0, len(items), 40):
    chunk = items[i:i + 40]
    resp = client.messages.parse(
        model=MODEL,
        max_tokens=6000,
        system=("Je tagt cadeaus. Kies interesses ENKEL uit: " + ", ".join(INTERESTS) +
                ". Kies stijlen ENKEL uit: " + ", ".join(STYLES) +
                ". Schrijf summary_nl als één korte Nederlandse zin."),
        messages=[{"role": "user", "content": json.dumps(chunk, ensure_ascii=False)}],
        output_format=TagBatch,
    )
    tagged += [t.model_dump() for t in resp.parsed_output.items]

json.dump(tagged, open("tags.json", "w"), ensure_ascii=False, indent=1)
```

Voeg daarna `tags.json` samen met de ruwe data tot `catalog.json`. Controleer steekproefsgewijs 30 items met de hand, en verwijder tags die niet in de lijsten staan.

## Stap 2: voorfilter in code

Na het formulier brengt gewone code de \~2.900 items terug tot maximaal 250, zonder AI. Dat houdt de prompt rond 10.000 tokens: snel, goedkoop en ruim onder de grens van 100.000 tokens waarboven Haiku duurder wordt.

1. **Budget:** houd items met een prijs tussen 40% en 110% van het opgegeven maximum.
2. **Interesses:** geef elk item een score = aantal overlappende interesses met het formulier, plus 1 per overlappende stijl.
3. **Sorteer** op die score en houd de beste 250. Blijven er minder dan 100 over, verbreed dan het budget.
4. **Compacte regel per item** voor de prompt, ongeveer 40 tokens:

```python
def prefilter(catalog, form, limit=250):
    lo, hi = 0.4 * form["budget_max"], 1.1 * form["budget_max"]
    pool = [c for c in catalog if lo <= c["price_eur"] <= hi]
    def score(c):
        return (len(set(c["interests"]) & set(form["interests"]))
                + len(set(c["style"]) & set(form.get("styles", []))))
    pool.sort(key=score, reverse=True)
    return pool[:limit]

def as_line(c):
    return f'{c["id"]} | {c["title"]} | €{c["price_eur"]:.0f} | {c["category"]} | {", ".join(c["interests"])} | {c["summary_nl"]}'
```

De veldnamen van het formulier (`budget_max`, `interests`, `styles`) passen we aan aan jullie echte formulier.

## Stap 3: call na het formulier

De eerste call zet het formulier om in een profiel, kiest 25 kandidaten uit de voorgefilterde 250 en geeft elk een startgewicht van 0 tot 100. Ze levert ook meteen de eerste top 3 met uitleg en de eerste this-or-that-vraag.

```python
import json, uuid
from pydantic import BaseModel
from anthropic import Anthropic

client = Anthropic()
MODEL = "claude-haiku-5-5"   # vaste versie, zie 'Onderzoek en ethiek'
N_CANDIDATES = 25

class Candidate(BaseModel):
    gift_id: str
    weight: int          # 0..100
    reason: str          # max. 1 zin

class Explanation(BaseModel):
    gift_id: str
    explanation: str     # 1-2 zinnen voor de deelnemer

class NextQuestion(BaseModel):
    option_a: str
    option_b: str
    rationale: str       # intern: waarom deze vraag

class StartResult(BaseModel):
    profile_summary: str
    candidates: list[Candidate]
    top3_explanations: list[Explanation]
    first_question: NextQuestion

SESSIONS = {}            # sessie-id -> state (in geheugen; zie stap 5)
CANDIDATE_DETAILS = {}   # sessie-id -> tekst met de 25 kandidaten

def start_session(form: dict, catalog: list[dict]) -> dict:
    pool = prefilter(catalog, form)
    user_msg = ("FORMULIER:\n" + json.dumps(form, ensure_ascii=False) +
                "\n\nCADEAUS (id | titel | prijs | categorie | interesses | omschrijving):\n" +
                "\n".join(as_line(c) for c in pool))
    resp = client.messages.parse(
        model=MODEL, max_tokens=3000,
        system=SYSTEM_START,
        messages=[{"role": "user", "content": user_msg}],
        output_format=StartResult,
    )
    r = resp.parsed_output
    ids = {c["id"] for c in pool}
    weights = {c.gift_id: max(0, min(100, c.weight)) for c in r.candidates if c.gift_id in ids}
    sid = str(uuid.uuid4())
    CANDIDATE_DETAILS[sid] = "\n\nKANDIDATEN:\n" + "\n".join(as_line(c) for c in pool if c["id"] in weights)
    SESSIONS[sid] = {
        "form": form, "profile": r.profile_summary,
        "weights": weights, "history": [],
        "question": r.first_question.model_dump(),
        "explanations": {e.gift_id: e.explanation for e in r.top3_explanations},
    }
    log_call(sid, "start", user_msg, r)   # zie 'Onderzoek en ethiek'
    return SESSIONS[sid] | {"session_id": sid, "top3": top3(weights)}

def top3(weights: dict) -> list[str]:
    return sorted(weights, key=lambda g: (-weights[g], g))[:3]   # vaste tiebreak op id
```

**De this-or-that-opties** zijn in dit ontwerp korte voorkeuren ("Avondje thuis" of "Avondje uit"), geen concrete producten. Willen jullie twee producten naast elkaar tonen, dan verandert alleen het veld `next_question` in twee `gift_id`'s.

## Stap 4: call na elk this-or-that-antwoord

Per antwoord stelt het model gewichtsaanpassingen voor; onze code past ze toe, begrenst ze en bepaalt de nieuwe top 3. Het model krijgt alleen de 25 kandidaten met hun huidige gewicht, dus de prompt blijft rond 4.000 tokens.

**Regels in code, niet in het model:**

- Een aanpassing ligt tussen −20 en +20; een gewicht blijft tussen 0 en 100.
- Onbekende `gift_id`'s worden genegeerd.
- Vast aantal vragen per sessie (bv. 10), gelijk voor versie A en B.

**Uitleg en top 3 kunnen uit elkaar lopen.** Het model schrijft de uitleg voordat onze code de nieuwe top 3 kent. Daarom vragen we uitleg voor de 5 cadeaus die het model bovenaan verwacht. Staat een cadeau uit de top 3 daar niet bij, dan bouwt de code een uitleg uit de bewaarde redenen. Die redenen zijn ook nuttig voor de begripsvragen in de studie.

```python
N_QUESTIONS = 10

class WeightUpdate(BaseModel):
    gift_id: str
    delta: int           # -20..+20
    reason: str          # verwijst naar het antwoord

class StepResult(BaseModel):
    weight_updates: list[WeightUpdate]
    top_explanations: list[Explanation]   # 5 verwachte koplopers
    next_question: NextQuestion

def answer(sid: str, choice: str) -> dict:
    s = SESSIONS[sid]
    q = s["question"]
    s["history"].append({"a": q["option_a"], "b": q["option_b"], "gekozen": choice})
    cands = "\n".join(f"{g} | gewicht {w}" for g, w in s["weights"].items())
    user_msg = (f"PROFIEL: {s['profile']}\n\nKANDIDATEN:\n{cands}\n\n"
                f"VRAGEN TOT NU TOE:\n{json.dumps(s['history'], ensure_ascii=False)}\n\n"
                f"Dit was vraag {len(s['history'])} van {N_QUESTIONS}.")
    resp = client.messages.parse(
        model=MODEL, max_tokens=2000,
        system=SYSTEM_STEP + CANDIDATE_DETAILS[sid],   # titels/omschrijvingen van de 25
        messages=[{"role": "user", "content": user_msg}],
        output_format=StepResult,
    )
    r = resp.parsed_output
    for u in r.weight_updates:
        if u.gift_id in s["weights"]:
            d = max(-20, min(20, u.delta))
            s["weights"][u.gift_id] = max(0, min(100, s["weights"][u.gift_id] + d))
            s.setdefault("reasons", {}).setdefault(u.gift_id, []).append(f"{u.reason} ({d:+d})")
    s["explanations"] = {e.gift_id: e.explanation for e in r.top_explanations}
    s["question"] = r.next_question.model_dump()
    log_call(sid, f"step{len(s['history'])}", user_msg, r)
    t3 = top3(s["weights"])
    return {
        "top3": [{"gift_id": g, "weight": s["weights"][g],
                  "explanation": s["explanations"].get(g) or "; ".join(s.get("reasons", {}).get(g, [])[-2:])}
                 for g in t3],
        "next_question": None if len(s["history"]) >= N_QUESTIONS else s["question"],
    }
```

`CANDIDATE_DETAILS[sid]` is de tekst met de 25 kandidaten (via `as_line`), die we bij de start eenmalig per sessie opbouwen. Bij de laatste vraag negeren we `next_question` en tonen we het eindresultaat.

## Stap 5: backend-endpoints en sessiestate

De front-end heeft drie endpoints nodig; alle AI-logica blijft in de backend. Hieronder een voorbeeld met FastAPI; in Flask of Node/Express is het dezelfde structuur.

| Endpoint | Input | Output |
| --- | --- | --- |
| `POST /api/session` | ingevuld formulier | `session_id`, top 3, eerste vraag |
| `POST /api/session/{id}/answer` | `{"choice": "a"}` of `"b"` | nieuwe top 3, volgende vraag of `null` |
| `GET /api/session/{id}/result` | — | eind-top 3 met titel, prijs, link en uitleg |

```python
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"],   # adres van jullie front-end
                   allow_methods=["*"], allow_headers=["*"])
CATALOG = json.load(open("catalog.json"))
BY_ID = {c["id"]: c for c in CATALOG}

@app.post("/api/session")
def create_session(form: dict):
    return start_session(form, CATALOG)

@app.post("/api/session/{sid}/answer")
def post_answer(sid: str, body: dict):
    if sid not in SESSIONS:
        raise HTTPException(404)
    q = SESSIONS[sid]["question"]
    return answer(sid, q["option_a"] if body["choice"] == "a" else q["option_b"])

@app.get("/api/session/{sid}/result")
def result(sid: str):
    s = SESSIONS[sid]
    return [BY_ID[g] | {"explanation": s["explanations"].get(g, "")} for g in top3(s["weights"])]
```

Starten: `pip install fastapi uvicorn` en dan `uvicorn main:app --reload`.

**Sessiestate:** voor 20 deelnemers volstaat een dictionary in het geheugen, zolang de server tijdens een sessie niet herstart. Wie zekerheid wil, schrijft na elke stap de state weg naar een JSON-bestand per sessie.

**Versie A of B** bepaalt de front-end (of de onderzoeker bij de start). De backend doet in beide gevallen exact hetzelfde. In versie B roept de front-end `answer` gewoon aan en toont alleen de volgende vraag.

## Systeemprompts

Dit zijn startversies; we verfijnen ze met de testprofielen uit het testplan. Houd ze vast zodra de studie begint, en bewaar elke versie in git.

```python
SYSTEM_START = """Je bent de aanbevelingsmodule van een cadeautool in een onderzoeksstudie.
Je krijgt een ingevuld formulier over de ontvanger en een lijst cadeaus (id | titel | prijs | categorie | interesses | omschrijving).

Taken:
1. Vat het profiel van de ontvanger samen in 2 zinnen.
2. Kies precies 25 cadeaus uit de lijst die het best passen, en geef elk een gewicht van 0 tot 100.
   Gebruik de volledige schaal: zeer goede match 70-90, twijfelgeval 30-50.
   Kies gevarieerd: niet 25 varianten van hetzelfde product.
3. Schrijf voor de 3 cadeaus met het hoogste gewicht een uitleg van 1 à 2 zinnen voor de gebruiker.
   Verwijs concreet naar wat in het formulier staat.
4. Bedenk de eerste dit-of-dat-vraag: twee korte opties (max. 5 woorden elk) die het best onderscheid
   maken tussen de koplopers. Geen productnamen in de opties.

Regels: gebruik alleen id's uit de lijst. Verzin geen feiten over producten. Schrijf in eenvoudig Nederlands."""

SYSTEM_STEP = """Je bent de aanbevelingsmodule van een cadeautool in een onderzoeksstudie.
Je krijgt het profiel van de ontvanger, de kandidaten met hun huidig gewicht (0-100),
en alle dit-of-dat-vragen tot nu toe met de gekozen optie. De laatste vraag is net beantwoord.

Taken:
1. Pas de gewichten aan op basis van het LAATSTE antwoord. Geef alleen aanpassingen voor cadeaus
   waarop het antwoord echt invloed heeft, tussen -20 en +20. Geef bij elke aanpassing een korte reden
   die naar het antwoord verwijst (bv. 'Kiest liever iets om samen te doen').
2. Bepaal welke 5 cadeaus na jouw aanpassingen het hoogste gewicht hebben, en schrijf voor elk
   een uitleg van 1 à 2 zinnen die verwijst naar het formulier en de gegeven antwoorden.
3. Bedenk de volgende dit-of-dat-vraag: twee korte opties (max. 5 woorden elk) die het best
   onderscheid maken tussen de huidige koplopers. Herhaal geen eerdere vraag.

Regels: gebruik alleen id's uit de kandidatenlijst. Schrijf in eenvoudig Nederlands."""
```

De lijst met 25 kandidaten (titel, prijs, omschrijving) wordt aan `SYSTEM_STEP` toegevoegd, zodat het model weet wat elk cadeau is.

## Kosten en hoe we onder €5 blijven

Met deze opzet kost een volledige sessie ongeveer anderhalve cent. Het hele project, inclusief 160 testsessies, komt op ongeveer $3. Bron voor de prijzen: [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing), Haiku 5.5 kost $0,10 per miljoen inputtokens en $0,50 per miljoen outputtokens voor prompts tot 100.000 tokens.

| Onderdeel | Tokens (input / output) | Kost |
| --- | --- | --- |
| Catalogus taggen (eenmalig) | \~250.000 / \~130.000 | \~$0,12 |
| Startcall per sessie | \~11.000 / \~1.200 | \~$0,002 |
| 10 stapcalls per sessie | 10 × \~4.000 / 10 × \~1.000 | \~$0,009 |
| **1 sessie** |  | **\~$0,014** |
| 40 echte sessies (20 deelnemers × 2 rondes) |  | \~$0,56 |
| 160 testsessies |  | \~$2,20 |
| **Totaal** |  | **\~$3** |

Alle bedragen bevatten 30% marge, omdat de tokenizer van recente Claude-modellen ongeveer 30% meer tokens telt dan je zou verwachten.

**Zo blijven we onder het budget:**

- Koop maar $5 tegoed. Is het op, dan stopt de API: we kunnen niet per ongeluk meer uitgeven.
- Bouw en test de front-end met een **nepversie** van `start_session` en `answer` die vaste JSON teruggeeft. Echte calls pas voor het testen van de AI zelf.
- Houd elke prompt onder 100.000 tokens; daarboven wordt Haiku vijf keer duurder. Met de voorfilter zitten we rond 11.000.
- Zet `max_tokens` zoals in de code (3000 en 2000), zodat een ontsporend antwoord begrensd blijft.

## Robuustheid

Een sessie met een deelnemer mag niet vastlopen op één mislukte call. Daarom vangen we fouten op en hebben we een terugvaloptie.

- **Time-out en herhalen:** maak de client aan met `Anthropic(timeout=20, max_retries=2)`. De SDK herhaalt tijdelijke fouten (overbelasting, rate limit) dan zelf.
- **Onvolledig antwoord:** controleer `resp.stop_reason`. Bij `"max_tokens"` of `"refusal"` kan de output onvolledig zijn of niet aan het schema voldoen; behandel dat als een mislukte call.
- **Terugvaloptie per stap:** lukt een call na de herhalingen niet, laat dan de gewichten ongewijzigd en neem de volgende vraag uit een vaste reservelijst van 10 algemene vragen. Log dat deze stap een terugval was, zodat we die sessie in de analyse kunnen markeren.
- **Validatie:** gebruik alleen `gift_id`'s die in de pool zitten, begrens aanpassingen en gewichten (zit al in de code), en controleer dat beide opties van een vraag niet leeg en niet identiek zijn.
- **Front-end:** toon een laadindicator en schakel de knoppen uit tot het antwoord binnen is, zodat niemand twee keer klikt.

```python
from anthropic import Anthropic, APIError

client = Anthropic(timeout=20, max_retries=2)

try:
    resp = client.messages.parse(...)
    if resp.stop_reason in ("max_tokens", "refusal") or resp.parsed_output is None:
        raise ValueError(resp.stop_reason)
except (APIError, ValueError) as e:
    log_fallback(sid, step, str(e))
    return fallback_step(sid)
```

## Onderzoek en ethiek

Voor de studie moet elke aanbeveling achteraf te reconstrueren zijn, en mag er niets in de tool belanden dat een persoon identificeert.

**Reproduceerbaarheid**

- Leg het model vast: `claude-haiku-5-5`, en noteer de datum van de dataverzameling. Wissel tijdens de studie niet van model of prompt.
- Zet `temperature` laag (bv. 0,2) als het model die parameter aanvaardt; dat maakt antwoorden stabieler.
- Log elke call als één regel in een JSONL-bestand: tijdstip, sessie-id, versie (A/B), stap, model, de volledige prompt, de output en het tokenverbruik (`resp.usage`).

```python
import json, time

def log_call(sid, step, prompt, result, version=None, usage=None):
    with open("logs/calls.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps({"t": time.time(), "session": sid, "version": version, "step": step,
                            "model": MODEL, "prompt": prompt, "output": result.model_dump(),
                            "usage": usage}, ensure_ascii=False) + "\n")
```

**Privacy**

- Onder de [commerciële voorwaarden](https://www.anthropic.com/legal/commercial-terms) van de API mag Anthropic niet trainen op onze invoer of output. Klanten in de EER contracteren met Anthropic Ireland.
- Ons PRET-dossier vermeldt verwerking buiten de EU en geen persoonsgegevens. Een API van een Amerikaanse aanbieder past daarbij.
- Zet in het formulier expliciet: “Vul geen namen of herkenbare details van de ontvanger in.” Gebruik zoveel mogelijk keuzevelden in plaats van vrije tekst.
- Bewaar de logs alleen op een KU Leuven-schijf of een lokale machine, niet in de publieke GitHub-repository.

**Methodesectie:** vermeld model, versie-ID, datum, de systeemprompts (als bijlage) en de gewichtsregels (−20 tot +20, 0 tot 100, 10 vragen).

## Testplan en open punten

Voor de eerste echte deelnemer testen we de AI op vaste profielen, en leggen we daarna model en prompts vast.

**Testplan**

- [ ] Maak 5 verzonnen ontvangers met heel verschillende profielen (bv. sportieve twintiger, kookliefhebber van 60, gamer, tuinier met klein budget, iemand zonder duidelijke hobby).
- [ ] Doorloop elk profiel 2 keer met dezelfde antwoorden. Is de eind-top 3 grotendeels dezelfde?
- [ ] Controleer per stap: verwijzen de redenen naar het juiste antwoord, en schuiven de gewichten in de logische richting?
- [ ] Controleer de vragen: geen herhalingen, opties kort en echt verschillend, geen productnamen.
- [ ] Lees alle uitleg na op correct Nederlands en op verzonnen productkenmerken.
- [ ] Meet de wachttijd per klik in de live-versie (versie A). Voelt die te lang, toon dan eerst de vraag en laad de top 3 erna.
- [ ] Doe een pilot met 2 mensen buiten het team, met beide versies.
- [ ] Leg daarna model, prompts en parameters vast in een git-tag, bv. `studie-v1`.

**Open punten voor het team**

- In welke taal en welk framework is de webtool gebouwd? Ik kon de repository niet openen (privé), dus de code hierboven is Python met FastAPI.
- Welke velden heeft het formulier precies, en in welke vorm komen budget en interesses binnen?
- Zijn de this-or-that-opties abstracte voorkeuren of concrete producten?
- Hoeveel vragen per sessie: 10, of minder?
- Wie beheert de API-sleutel en het tegoed?
- De gebruiksvoorwaarden van de cadeaudataset zijn nog na te kijken.
