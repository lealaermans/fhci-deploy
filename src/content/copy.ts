/**
 * All user-facing text lives here, so wording can be tuned (or translated)
 * without touching components.
 */
export const copy = {
  appName: 'Cadeauzoeker',

  home: {
    title: 'Cadeauzoeker: onderzoeksversies',
    intro: 'Kies welke versie van de app je wilt openen. Deelnemers starten op de startpagina (/).',
    study: 'Studieflow voor deelnemers (twee rondes)',
    live: 'Live versie: de aanbevelingen veranderen na elk antwoord',
    static: 'Statische versie: de aanbevelingen verschijnen pas op het einde',
  },

  intro: {
    title: 'Vind het perfecte cadeau voor iemand anders',
    lead: 'Beantwoord 10 korte vragen over de persoon voor wie je een cadeau zoekt. Wij stellen cadeaus voor die bij die persoon passen.',
    steps: [
      'Vertel ons voor wie het cadeau is.',
      'Kies bij elke vraag de optie die het best bij die persoon past. Het gaat over hen, niet over jou!',
      'Krijg je top 3 cadeaus, met de redenen waarom we ze kozen.',
    ],
    modeHint: {
      live: 'Je top 3 staat naast de vragen en verandert na elk antwoord.',
      static: 'Je ziet je top 3 na de laatste vraag.',
    },
    nameLabel: 'Voor wie is het cadeau?',
    namePlaceholder: 'bv. Emma',
    start: 'Starten',
    fallbackName: 'deze persoon',
  },

  about: {
    eyebrow: 'Even kennismaken',
    title: (name: string) => `Vertel ons wat meer over ${name}`,
    lead: 'Zo stellen we alleen cadeaus voor die passen.',
    ageLabel: (name: string) => `Hoe oud is ${name}?`,
    hobbiesLabel: (name: string) => `Wat doet ${name} graag?`,
    hobbiesHint: 'Kies er zoveel je wilt (mag ook geen).',
    budgetLabel: 'Hoeveel wil je ongeveer uitgeven?',
    budgetValue: (max: number | null) => (max === null ? 'Maakt niet uit' : `€ ${max}`),
    next: 'Verder naar de vragen',
    missing: 'Kies nog een leeftijd.',
  },

  quiz: {
    progress: (current: number, total: number) => `VRAAG ${current}/${total}`,
    forWhom: (name: string) => `Je kiest voor ${name}`,
    previous: 'Vorige',
    previousLimit: 'Je kunt maar één vraag teruggaan',
    info: 'Meer info',
    flipBack: 'Terug',
    choose: 'Kies dit',
    tapHint: 'Tik op een kaart om te kiezen',
  },

  live: {
    title: 'Je top 3 tot nu toe',
    subtitle: 'ter info',
    empty: 'Beantwoord de eerste vraag om hier je eerste suggesties te zien.',
  },

  gift: {
    openDetails: (name: string) => `Bekijk ${name}`,
    info: (name: string) => `Meer informatie over ${name}`,
    closeDetails: 'Sluiten',
    noMatches: 'Er zijn geen passende cadeaus binnen deze voorkeuren en dit budget.',
    match: (percent: number) => `${percent}% match`,
    matchHint: 'Hoe goed dit cadeau bij de persoon past',
    compositionLabel: 'Waar dit cadeau over gaat',
    because: (label: string) => `Omdat je “${label}” koos`,
    price: (price: number) =>
      new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' }).format(price),
    movement: {
      up: 'Gestegen',
      down: 'Gedaald',
      new: 'Nieuw',
      same: 'Zelfde plaats',
    },
  },

  results: {
    title: (name: string, count: number) => count === 3 ? `Top 3 cadeaus voor ${name}` : `Cadeaus voor ${name}`,
    profileTitle: (name: string) => `Waar ${name} van houdt`,
    profileHint: 'Op basis van je antwoorden: hoe groter het stuk, hoe sterker de interesse.',
    profileInfo: 'Wat betekent deze grafiek?',
    profileCenter: 'Interesses',
    restart: 'Opnieuw beginnen',
    back: 'Vorige',
    downloadLog: 'Sessielog downloaden (onderzoek)',
  },

  access: {
    title: 'Cadeauzoeker',
    lead: 'Deze app hoort bij een onderzoek van KU Leuven. Vul de toegangscode in die je van de onderzoekers kreeg.',
    label: 'Toegangscode',
    submit: 'Verder',
    checking: 'Even controleren…',
    wrong: 'Deze code klopt niet. Kijk ze na en probeer opnieuw.',
    error: 'De code kon niet gecontroleerd worden. Probeer het straks opnieuw.',
  },

  study: {
    start: {
      title: 'Cadeauzoeker',
      lead: 'Vul deze gegevens in voor je begint.',
      participantLabel: 'Persoonsnummer',
      participantPlaceholder: 'bv. P07',
      versionLabel: 'Versienummer',
      versionPlaceholder: '1, 2, 3 of 4',
      name1Label: 'Voornaam van persoon 1',
      name2Label: 'Voornaam van persoon 2',
      namePlaceholder: 'bv. Emma',
      submit: 'Starten',
      errors: {
        participant: 'Vul een geldig persoonsnummer in: P01 tot en met P40 (of P00 om te testen).',
        version: 'Vul een geldig versienummer in: 1, 2, 3 of 4.',
        name1: 'Vul de voornaam van persoon 1 in.',
        name2: 'Vul de voornaam van persoon 2 in.',
      },
    },
    readRecommendations: 'Ik heb de aanbevelingen gelezen',
    questionnaire: {
      instruction: 'Vul nu de bevraging in die je krijgt van de onderzoeker. Sluit dit scherm niet.',
      participant: 'Je persoonsnummer:',
      code: 'Vul in bij versie:',
      next: 'Ik heb de bevraging ingevuld, ga verder',
      finish: 'Ik heb de bevraging ingevuld, afronden',
      confirm: 'Heb je de bevraging helemaal ingevuld? Daarna kun je niet meer terug naar dit scherm.',
      confirmYes: 'Ja, ga verder',
      confirmNo: 'Nee, nog niet',
      reviewRecommendations: 'De cadeau-aanbevelingen nog eens bekijken',
      backToQuestionnaire: 'Terug naar de bevraging',
    },
    thanks: {
      title: 'Bedankt voor je deelname!',
      lead: 'Je bent klaar. Geef het toestel terug aan de onderzoeker.',
      newParticipant: 'Nieuwe deelnemer',
    },
  },

  claude: {
    starting: 'Even nadenken over passende cadeaus…',
    loading: {
      label: 'Cadeaus zoeken',
      messages: [
        'We zoeken cadeaus die bij {name} passen.',
        'We kiezen de beste ideeën uit de hele lijst.',
        'We leggen per cadeau uit waarom het past.',
        'We bedenken je eerste vraag.',
      ],
      late: 'Het duurt wat langer dan gewoonlijk. Nog even geduld.',
    },
    thinking: 'Even denken…',
    error: 'Er ging iets mis bij het ophalen van de aanbevelingen.',
    retry: 'Opnieuw proberen',
  },

  status: {
    loading: 'Cadeaus laden…',
    error: 'De cadeaus konden niet geladen worden.',
    noGifts: 'Er staan nog geen cadeaus in de databank.',
  },

  notFound: 'Deze pagina bestaat niet.',
  notFoundHome: 'Naar de startpagina',
  or: 'OF',
} as const;
