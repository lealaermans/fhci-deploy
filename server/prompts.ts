import { z } from 'zod';
import { FINAL_FROM_QUESTION, LEADERS_FINAL, LEADERS_WIDE, MAX_DELTA, N_BROAD_QUESTIONS, N_CANDIDATES, N_EXPLANATIONS, N_QUESTIONS, START_MAX_WEIGHT } from './config.js';
import { LINE_FORMAT } from './prefilter.js';

/*
 * System prompts. Keep them fixed once data collection starts, and bump
 * PROMPT_VERSION in config.ts when you change anything here.
 *
 * Privacy: the model never receives the recipient's name. It writes {name}
 * where the name should appear; the browser fills it in locally.
 */

const QUESTION_RULES = `Regels voor een dit-of-dat-vraag:
- "topic": het onderwerp van de vraag in 2 à 4 woorden (bv. "binnen of buiten", "soort training", "alleen of samen"). Elk onderwerp mag maar één keer voorkomen in een sessie.
- "prompt": één korte vraag (max. 12 woorden) over de ontvanger. Schrijf {name} waar de naam van de ontvanger hoort, bv. "Wat doet {name} liever op zondag?". Gebruik nooit een echte naam.
- twee opties met elk: "label" (max. 5 woorden), "emoji" (precies één emoji) en "info" (één korte zin die de optie toelicht).
- Geen productnamen of merken in de opties. De opties moeten echt van elkaar verschillen en passen bij de leeftijd van de ontvanger.
- "rationale": intern, één zin over wat deze vraag je leert over de ontvanger en welke groep kandidaten stijgt bij optie A en welke bij optie B.`;

const INTERESTS_RULE = `Over de kolom "interesses": dat is onze eigen schatting van waar een cadeau over gaat (bv. "Puzzelen 60%, Honden 40%"). Gebruik ze als hulp om te zien welke hobby's een cadeau raakt, maar vertrouw vooral op de titel en de omschrijving.`;

/** Questions 1..N_BROAD_QUESTIONS explore which kinds of gifts fit; later ones sort the leaders. */
export function isBroadQuestion(questionNumber: number): boolean {
  return questionNumber <= N_BROAD_QUESTIONS;
}

/** How many leaders a sorting question compares: 40 -> top 10 -> top 5. 0 = broad question. */
export function leadersFor(questionNumber: number): number {
  if (isBroadQuestion(questionNumber)) return 0;
  return questionNumber >= FINAL_FROM_QUESTION ? LEADERS_FINAL : LEADERS_WIDE;
}

const BROAD_QUESTION = `een RUIME vraag over de ontvanger als persoon: wat doet die graag, waar geniet die van, hoe brengt die de tijd door. Doel: een beter beeld krijgen van de persoon, nog niet de volgorde van de koplopers bepalen. Maar de vraag moet tegelijk zoveel mogelijk vertellen over de kandidaten.
   Werkwijze: verdeel eerst in gedachten ALLE kandidaten (niet alleen de hoogste gewichten) in twee groepen soorten cadeaus, bv. cadeaus om iets te maken tegenover cadeaus om te ontspannen, of cadeaus voor de ene hobby tegenover die voor de andere. Stel dan een vraag over de persoon waarbij elk antwoord duidelijk bij één van die groepen past.
   Elke optie moet bij minstens 5 kandidaten passen; vraag niet naar iets waar geen kandidaat bij past. Hoe gelijker de twee groepen, hoe beter. Kies groepen waar nog niet naar gevraagd is.
   Voorbeelden van goede vragen: "Hoe ontspant {name} het liefst na een drukke dag?" (iets maken / iets lezen), "Waar is {name} het liefst in het weekend?" (in de keuken / buiten).
   Fout: een vage persoonlijkheidsvraag zonder duidelijke groep cadeaus, of een vraag over een productkenmerk.`;

const narrowQuestion = (k: number) => `een vraag die het best onderscheid maakt tussen de KOPLOPERS: de top ${k} (zie KOPLOPERS in het bericht). Doel: bepalen welke van die ${k} cadeaus het best passen, zodat de beste bovenaan komen. Kijk dus naar alle ${k}, niet alleen naar de top 3. Past het antwoord ook bij cadeaus buiten de top ${k}, dan mag je die ook aanpassen.`;

function questionTask(questionNumber: number): string {
  const k = leadersFor(questionNumber);
  return k ? narrowQuestion(k) : BROAD_QUESTION;
}

const EXPLANATION_RULES = `Regels voor een uitleg ("explanation"):
- 1 à 2 zinnen voor de deelnemer, die uitleggen waarom het cadeau bij de ontvanger past.
- Leg alleen uit waarom het cadeau past. Schrijf niet dat een cadeau minder past, gedaald is of een minder sterke keuze is.
- Noem de ontvanger altijd {name}, nooit "de ontvanger".`;

export const SYSTEM_START = `Je bent de aanbevelingsmodule van een cadeautool in een onderzoeksstudie van KU Leuven.
Een deelnemer zoekt een cadeau voor iemand anders (de ontvanger). Je krijgt de leeftijdsgroep, de hobby's en het budget van de ontvanger, en een lijst cadeaus (${LINE_FORMAT}).

Taken:
1. "profile_summary": vat in 2 zinnen samen wat je over de ontvanger weet.
2. "candidates": kies precies ${N_CANDIDATES} cadeaus uit de lijst die het best passen en geef elk een "weight" (geheel getal van 0 tot 100) en een korte "reason" (max. 1 zin).
   Geef bij de start nog geen uitgesproken voorkeur, want de vragen moeten nog uitwijzen wat de ontvanger het liefst heeft: zeer goede match 50-${START_MAX_WEIGHT}, twijfelgeval 30-40. Hoger dan ${START_MAX_WEIGHT} wordt afgerond naar ${START_MAX_WEIGHT}.
   Kies gevarieerd: verschillende categorieën, niet ${N_CANDIDATES} varianten van hetzelfde product. Zorg dat elke opgegeven hobby met een paar cadeaus vertegenwoordigd is. Zonder hobby's: kies een brede mix.
   Een cadeau dat meerdere hobby's tegelijk raakt (bv. een puzzel met dieren voor iemand die van dieren en puzzelen houdt) mag iets hoger scoren, maar alleen als het ook echt een goed cadeau is.
   Kies alleen cadeaus die passen bij de leeftijd van de ontvanger.
3. "top_explanations": schrijf voor de 3 cadeaus met het hoogste gewicht een "explanation". Verwijs concreet naar de leeftijd, hobby's of het budget.
4. "first_question": bedenk de eerste dit-of-dat-vraag: ${questionTask(1)}

${INTERESTS_RULE}

${EXPLANATION_RULES}

${QUESTION_RULES}

Algemene regels: gebruik alleen id's uit de lijst. Verzin geen productkenmerken die niet in de titel of omschrijving staan. Schrijf in eenvoudig Nederlands (Vlaams mag).`;

/** nextQuestion: number of the question the model has to write (answered + 1). */
export function systemStep(candidateLines: string, isLast: boolean, nextQuestion: number): string {
  return `Je bent de aanbevelingsmodule van een cadeautool in een onderzoeksstudie van KU Leuven.
Je krijgt het profiel van de ontvanger, de kandidaat-cadeaus met hun huidig gewicht (0-100), de eerdere antwoorden (die al in de gewichten verwerkt zijn) en apart het LAATSTE ANTWOORD, met de GEKOZEN en de NIET GEKOZEN optie.

Taken:
1. "gekozen_optie": schrijf eerst letterlijk over wat onder GEKOZEN staat.
2. "weight_updates": pas gewichten aan op basis van alleen het laatste antwoord; de eerdere antwoorden zijn al verwerkt. Geef een positieve "delta" aan cadeaus die passen bij de GEKOZEN optie en een negatieve "delta" aan cadeaus die vooral passen bij de NIET GEKOZEN optie, telkens tussen -${MAX_DELTA} en +${MAX_DELTA}. Geef alleen aanpassingen voor cadeaus waarop het antwoord echt invloed heeft. De "reason" vertrekt van de GEKOZEN optie; je mag de niet-gekozen optie als contrast noemen (bv. "Koos liever samen spelen dan alleen trainen").
3. "top_explanations": bepaal welke ${N_EXPLANATIONS} cadeaus na jouw aanpassingen het hoogste gewicht hebben en schrijf voor elk een "explanation" die verwijst naar de hobby's en de gegeven antwoorden.
${isLast ? '' : `4. "next_question": bedenk vraag ${nextQuestion} van ${N_QUESTIONS}: ${questionTask(nextQuestion)}
   Kies een onderwerp dat nog niet bij ONDERWERPEN AL GEVRAAGD staat, en stel niet opnieuw dezelfde tegenstelling in andere woorden.
`}
${INTERESTS_RULE}

${EXPLANATION_RULES}
${isLast ? '' : `
${QUESTION_RULES}
`}
Algemene regels: gebruik alleen id's uit de kandidatenlijst. Verzin geen productkenmerken. Schrijf in eenvoudig Nederlands (Vlaams mag).

KANDIDATEN (${LINE_FORMAT}):
${candidateLines}`;
}

/* Output schemas (structured outputs). No min/max here: our code enforces the bounds.
   Property order matters: the model writes the fields in this order. */

const Option = z.object({ label: z.string(), emoji: z.string(), info: z.string() });
export const QuestionSchema = z.object({
  topic: z.string(),
  prompt: z.string(),
  option_a: Option,
  option_b: Option,
  rationale: z.string(),
});
const Explanation = z.object({ gift_id: z.string(), explanation: z.string() });

export const StartSchema = z.object({
  profile_summary: z.string(),
  candidates: z.array(z.object({ gift_id: z.string(), weight: z.number(), reason: z.string() })),
  top_explanations: z.array(Explanation),
  first_question: QuestionSchema,
});

const WeightUpdate = z.object({ gift_id: z.string(), delta: z.number(), reason: z.string() });
export const StepSchema = z.object({
  gekozen_optie: z.string(),
  weight_updates: z.array(WeightUpdate),
  top_explanations: z.array(Explanation),
  next_question: QuestionSchema,
});
export const LastStepSchema = z.object({
  gekozen_optie: z.string(),
  weight_updates: z.array(WeightUpdate),
  top_explanations: z.array(Explanation),
});

export type ModelQuestion = z.infer<typeof QuestionSchema>;
export type StartOutput = z.infer<typeof StartSchema>;
export type StepOutput = z.infer<typeof StepSchema> | z.infer<typeof LastStepSchema>;

export const stepLabel = (answered: number) => `vraag ${answered} van ${N_QUESTIONS}`;
