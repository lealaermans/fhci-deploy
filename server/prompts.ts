import { z } from 'zod';
import { MAX_DELTA, N_CANDIDATES, N_EXPLANATIONS, N_QUESTIONS } from './config.js';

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
- "rationale": intern, één zin over waarom deze vraag de koplopers het best onderscheidt.`;

const EXPLANATION_RULES = `Regels voor een uitleg ("explanation"):
- 1 à 2 zinnen voor de deelnemer, die uitleggen waarom het cadeau bij de ontvanger past.
- Leg alleen uit waarom het cadeau past. Schrijf niet dat een cadeau minder past, gedaald is of een minder sterke keuze is.
- Noem de ontvanger altijd {name}, nooit "de ontvanger".`;

export const SYSTEM_START = `Je bent de aanbevelingsmodule van een cadeautool in een onderzoeksstudie van KU Leuven.
Een deelnemer zoekt een cadeau voor iemand anders (de ontvanger). Je krijgt de leeftijdsgroep, de hobby's en het budget van de ontvanger, en een lijst cadeaus (id | titel | prijs | categorie | omschrijving).

Taken:
1. "profile_summary": vat in 2 zinnen samen wat je over de ontvanger weet.
2. "candidates": kies precies ${N_CANDIDATES} cadeaus uit de lijst die het best passen en geef elk een "weight" (geheel getal van 0 tot 100) en een korte "reason" (max. 1 zin).
   Gebruik de volledige schaal: zeer goede match 70-90, twijfelgeval 30-50.
   Kies gevarieerd: verschillende categorieën, niet ${N_CANDIDATES} varianten van hetzelfde product. Zonder hobby's: kies een brede mix.
   Kies alleen cadeaus die passen bij de leeftijd van de ontvanger.
3. "top_explanations": schrijf voor de 3 cadeaus met het hoogste gewicht een "explanation". Verwijs concreet naar de leeftijd, hobby's of het budget.
4. "first_question": bedenk de eerste dit-of-dat-vraag die het best onderscheid maakt tussen je kandidaten.

${EXPLANATION_RULES}

${QUESTION_RULES}

Algemene regels: gebruik alleen id's uit de lijst. Verzin geen productkenmerken die niet in de titel of omschrijving staan. Schrijf in eenvoudig Nederlands (Vlaams mag).`;

export function systemStep(candidateLines: string, isLast: boolean): string {
  return `Je bent de aanbevelingsmodule van een cadeautool in een onderzoeksstudie van KU Leuven.
Je krijgt het profiel van de ontvanger, de kandidaat-cadeaus met hun huidig gewicht (0-100), de eerdere antwoorden (die al in de gewichten verwerkt zijn) en apart het LAATSTE ANTWOORD, met de GEKOZEN en de NIET GEKOZEN optie.

Taken:
1. "gekozen_optie": schrijf eerst letterlijk over wat onder GEKOZEN staat.
2. "weight_updates": pas gewichten aan op basis van alleen het laatste antwoord; de eerdere antwoorden zijn al verwerkt. Geef een positieve "delta" aan cadeaus die passen bij de GEKOZEN optie en een negatieve "delta" aan cadeaus die vooral passen bij de NIET GEKOZEN optie, telkens tussen -${MAX_DELTA} en +${MAX_DELTA}. Geef alleen aanpassingen voor cadeaus waarop het antwoord echt invloed heeft. De "reason" vertrekt van de GEKOZEN optie; je mag de niet-gekozen optie als contrast noemen (bv. "Koos liever samen spelen dan alleen trainen").
3. "top_explanations": bepaal welke ${N_EXPLANATIONS} cadeaus na jouw aanpassingen het hoogste gewicht hebben en schrijf voor elk een "explanation" die verwijst naar de hobby's en de gegeven antwoorden.
${isLast ? '' : `4. "next_question": bedenk de volgende dit-of-dat-vraag die het best onderscheid maakt tussen de huidige koplopers. Kies een onderwerp dat nog niet bij ONDERWERPEN AL GEVRAAGD staat, en stel niet opnieuw dezelfde tegenstelling in andere woorden.
`}
${EXPLANATION_RULES}
${isLast ? '' : `
${QUESTION_RULES}
`}
Algemene regels: gebruik alleen id's uit de kandidatenlijst. Verzin geen productkenmerken. Schrijf in eenvoudig Nederlands (Vlaams mag).

KANDIDATEN (id | titel | prijs | categorie | omschrijving):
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
