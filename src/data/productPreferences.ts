import type { ProductLabelWeights } from '../types';

/**
 * Interests (see interests.json) that fit a particular choice. 1 is a direct match.
 * 'Overig' is deliberately never linked: those gifts fit no interest.
 */
export const productPreferences = {
  outdoors: {
    Kamperen: 1,
    Wandelen: 1,
    Fietsen: 1,
    Tuinieren: 0.6,
    'Buiten spelen': 0.6,
    'Vogels & natuur kijken': 0.6,
    'Strand & water': 0.6,
    'Planten & bloemen': 0.5,
  },
  adventure: {
    Kamperen: 1,
    Wandelen: 1,
    Reizen: 1,
    'Vogels & natuur kijken': 0.5,
  },
  sport: {
    'Balsport & teamsport': 1,
    'Hardlopen & cardio': 0.8,
    'Buiten spelen': 0.6,
    'Krachttraining & fitness': 0.8,
    Fietsen: 0.8,
    'Tafelvoetbal, tafeltennis & airhockey': 0.6,
    'Yoga & stretchen': 0.6,
  },
  teamSport: {
    'Balsport & teamsport': 1,
    'Buiten spelen': 0.5,
    'Tafelvoetbal, tafeltennis & airhockey': 0.2,
  },
  indoors: {
    Ontspannen: 1,
    'Wonen & kunst': 0.8,
    'Koffie & thee': 0.8,
    'Snoepen & lekkere drankjes': 0.8,
    'Geuren & parfum': 0.6,
    Puzzelen: 0.5,
  },
  drawing: {
    'Tekenen & schilderen': 1,
    'Knutselen & papier': 1,
    'Klei & boetseren': 0.8,
    'Naaien & borduren': 0.5,
    'Sieraden maken': 0.5,
  },
  making: {
    'Knutselen & papier': 1,
    'Tekenen & schilderen': 0.8,
    'Bouwen & modelbouw': 0.8,
    'Naaien & borduren': 0.8,
    'Breien, haken & weven': 0.8,
    'Klei & boetseren': 0.8,
    'Sieraden maken': 0.8,
    'Kaarsen maken': 0.6,
  },
  building: {
    'Bouwen & modelbouw': 1,
    Klussen: 0.4,
  },
  gaming: {
    Gamen: 1,
  },
  reading: {
    Lezen: 1,
    'Schrijven & mooie pennen': 0.15,
  },
  listening: {
    'Muziek luisteren': 1,
  },
  instrument: {
    'Instrument spelen': 1,
    'Drummen & ritme': 0.9,
  },
  beach: {
    'Strand & water': 1,
    Ontspannen: 0.6,
    'Buiten spelen': 0.3,
  },
  science: {
    'Wetenschap & ontdekken': 1,
    'Bouwen & modelbouw': 0.4,
  },
  facts: {
    'Wetenschap & ontdekken': 1,
    Lezen: 0.8,
  },
  nature: {
    'Vogels & natuur kijken': 1,
    Katten: 0.9,
    Honden: 0.9,
    'Planten & bloemen': 0.6,
    'Wetenschap & ontdekken': 0.3,
  },
  boardGames: {
    'Bord- & kaartspellen': 1,
    Puzzelen: 1,
    'Rollenspel & fantasywerelden': 0.6,
  },
  movie: {
    'Films, series & anime': 1,
    'Snoepen & lekkere drankjes': 0.5,
    'Muziek luisteren': 0.3,
  },
  cooking: {
    Koken: 1,
    Bakken: 1,
    Barbecueën: 0.8,
    'Gasten ontvangen': 0.5,
    'Koffie & thee': 0.3,
  },
} satisfies Record<string, ProductLabelWeights>;
