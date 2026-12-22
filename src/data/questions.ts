import type { Question } from '../types';
import { productPreferences as labels } from './productPreferences.js';

/**
 * The 10 "this or that" questions. Each option pushes the recipient profile
 * towards one or more categories (see `effects`). Weights are relative.
 */
export const questions: Question[] = [
  {
    id: 'q-free-time',
    prompt: 'Wat doet {name} liever op een vrije namiddag?',
    options: [
      { id: 'outside', label: 'Naar buiten gaan', emoji: '🌳', info: 'Wandelen, fietsen, sporten: alles wat buiten gebeurt.', productLabels: labels.outdoors, effects: { active: 3 } },
      { id: 'indoors', label: 'Een gezellige dag binnen', emoji: '🛋️', info: 'Dekentjes, snacks en het rustig aan doen thuis.', productLabels: labels.indoors, effects: { cozy: 3 } },
    ],
  },
  {
    id: 'q-make-or-play',
    prompt: 'Wat vindt {name} leuker?',
    options: [
      { id: 'making', label: 'Iets maken', emoji: '✂️', info: 'Zelf iets tekenen, knutselen, bouwen of versieren.', productLabels: labels.making, effects: { creative: 3 } },
      { id: 'gaming', label: 'Een spelletje spelen', emoji: '🎮', info: 'Videogames, apps of andere spelletjes op een scherm.', productLabels: labels.gaming, effects: { tech: 3 } },
    ],
  },
  {
    id: 'q-evening',
    prompt: 'Hoe brengt {name} liever de avond door?',
    options: [
      { id: 'book', label: 'Een boek lezen', emoji: '📚', info: 'Opgaan in een verhaal of strip.', productLabels: labels.reading, effects: { reading: 3 } },
      { id: 'music', label: 'Naar muziek luisteren', emoji: '🎧', info: 'Favoriete liedjes opzetten en meezingen.', productLabels: labels.listening, effects: { music: 3 } },
    ],
  },
  {
    id: 'q-holiday',
    prompt: 'Welke vakantie past het best bij {name}?',
    options: [
      { id: 'adventure', label: 'Een avontuurlijke reis', emoji: '🏕️', info: 'Wandelen, kamperen en nieuwe plekken ontdekken.', productLabels: labels.adventure, effects: { active: 2, reading: 1 } },
      { id: 'beach', label: 'Ontspannen op het strand', emoji: '🏖️', info: 'Zon, zand en helemaal niets doen.', productLabels: labels.beach, effects: { cozy: 2, music: 1 } },
    ],
  },
  {
    id: 'q-school',
    prompt: 'Welke les zou {name} kiezen?',
    options: [
      { id: 'science', label: 'Wetenschappelijke proefjes', emoji: '🧪', info: 'Ontdekken hoe dingen werken.', productLabels: labels.science, effects: { tech: 2, reading: 1 } },
      { id: 'art', label: 'Knutselen & tekenen', emoji: '🎨', info: 'Schilderen, klei, collages…', productLabels: labels.drawing, effects: { creative: 3 } },
    ],
  },
  {
    id: 'q-games',
    prompt: 'Welk soort spel vindt {name} leuker?',
    options: [
      { id: 'video', label: 'Videogames', emoji: '🕹️', info: 'Spelletjes op een console, computer of tablet.', productLabels: labels.gaming, effects: { tech: 3 } },
      { id: 'board', label: 'Bordspellen & puzzels', emoji: '🧩', info: 'Spellen aan tafel, puzzels, kaartspellen.', productLabels: labels.boardGames, effects: { cozy: 2, reading: 1 } },
    ],
  },
  {
    id: 'q-party',
    prompt: 'Op een feestje is {name} waarschijnlijk…',
    options: [
      { id: 'dancing', label: 'Aan het dansen', emoji: '💃', info: 'De hele avond op de dansvloer.', productLabels: labels.listening, effects: { music: 2, active: 1 } },
      { id: 'movie', label: 'Een film aan het kijken', emoji: '🍿', info: 'Met popcorn in de zetel.', productLabels: labels.movie, effects: { cozy: 2, tech: 1 } },
    ],
  },
  {
    id: 'q-curious',
    prompt: 'Waar wordt {name} het gelukkigst van?',
    options: [
      { id: 'facts', label: 'Nieuwe weetjes leren', emoji: '🦕', info: 'Alles weten over dieren, de ruimte, geschiedenis…', productLabels: labels.facts, effects: { reading: 3 } },
      { id: 'building', label: 'Dingen bouwen', emoji: '🧱', info: 'Bouwen met blokken, bouwpakketten of gereedschap.', productLabels: labels.building, effects: { creative: 2, tech: 1 } },
    ],
  },
  {
    id: 'q-hobby',
    prompt: 'Welke hobby past beter bij {name}?',
    options: [
      { id: 'team-sport', label: 'Een teamsport', emoji: '⚽', info: 'Voetbal, hockey, basketbal…', productLabels: labels.teamSport, effects: { active: 3 } },
      { id: 'instrument', label: 'Een instrument bespelen', emoji: '🎸', info: 'Gitaar, piano, drums…', productLabels: labels.instrument, effects: { music: 3 } },
    ],
  },
  {
    id: 'q-gift-style',
    prompt: 'Welk soort cadeau zou {name} liever krijgen?',
    options: [
      { id: 'useful', label: 'Iets nuttigs', emoji: '🧰', info: 'Een cadeau dat vaak gebruikt zal worden.', effects: { reading: 1, tech: 1 } },
      { id: 'fun', label: 'Iets leuks', emoji: '🎉', info: 'Een cadeau dat vooral om plezier draait.', effects: { creative: 1, music: 1, active: 1 } },
    ],
  },
];
