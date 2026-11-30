import type { LandingPageTranslations } from "../../locales/types";

/**
 * Marketing copy of the mixed home page and of the runner page /coureurs (scroll narrative, 2026-11-29;
 * CRO pass 2026-11-22). hero, doors and flow belong to the home page; runner, howItWorks and faq
 * are read by /coureurs.
 *
 * TODO: fold these strings back into `locales/fr.ts` / `locales/en.ts` once the
 * locale files are free of parallel claims; they are layered over `t.landing` so
 * the locale files stay untouched until then.
 */
export type AudienceDoorCopy = { label: string; title: string; points: string[]; cta: string };

export type HomeLandingCopy = LandingPageTranslations & {
  hero: LandingPageTranslations["hero"] & { runnerLabel: string; organizerLabel: string; organizerCta: string; appNote: string };
  doors: { closingTitle: string; runner: AudienceDoorCopy; organizer: AudienceDoorCopy };
  flow: {
    kicker: string;
    title: string;
    steps: string[];
    sourceTitle: string;
    sourceItems: string[];
    runnerTarget: { name: string; access: string; imageAlt: string };
    supporterTarget: { name: string; access: string };
  };
  runner: {
    kicker: string;
    heading: string;
    subheading: string;
    primaryCta: string;
    findRaceCta: string;
    livretKicker: string;
    livretTitle: string;
    livretIntro: string;
    planKicker: string;
    planTitle: string;
    planIntro: string;
    planStations: Array<{ name: string; km: string; time: string; intake: string }>;
    planGauges: Array<{ label: string; value: string; target: string }>;
    planNote: string;
    planStart: string;
    planFinish: string;
    supporterKicker: string;
    supporterTitle: string;
    supporterText: string;
    supporterCta: string;
    priceKicker: string;
    priceTitle: string;
    priceFree: { title: string; text: string };
    priceFull: { title: string; text: string; cta: string };
    finalTitle: string;
  };
  faq: LandingPageTranslations["faq"] & { ctaEyebrow: string };
  proofStrip: { label: string; readers: string; opens: string; link: string };
};

const fr = {
  hero: {
    heading: "Le jour de la course, tout le monde a la même information",
    subheading:
      "L’organisation publie ses informations une fois. Les coureurs les retrouvent dans leur Livret coureur, leurs proches dans le Livret supporter. Pour le trail, la route et toutes les courses à pied.",
    bullets: [
      "Livret coureur : parcours, horaires, ravitos, dossards et matériel publiés par l’organisation",
      "Livret supporter : programme et points de suivi pour tes proches, sans compte",
      "Plan perso : temps estimé et passages aux ravitos gratuits, plan nutrition adapté à ton parcours",
    ],
    heroImageAlt: "Aperçu du Livret coureur dans l’app mobile Pace Yourself.",
    runnerLabel: "Je suis coureur",
    organizerLabel: "Je suis organisateur",
    organizerCta: "Créer mon Livret coureur",
    appNote: "Application gratuite pour les coureurs, sur l’App Store et Google Play.",
  },
  doors: {
    closingTitle: "De quel côté de la ligne de départ êtes-vous ?",
    runner: {
      label: "Je suis coureur",
      title: "Les infos officielles de ta course et ton plan perso",
      points: [
        "Le Livret coureur publié par l’organisation, dans l’app",
        "Ton temps estimé et tes passages aux ravitos, gratuits",
        "Un plan nutrition adapté au parcours",
      ],
      cta: "Voir le côté coureur",
    },
    organizer: {
      label: "Je suis organisateur",
      title: "Vos Livrets coureur et supporter, publiés une seule fois",
      points: [
        "Parcours, horaires, ravitos, dossards, matériel et accès",
        "Un Livret supporter par lien ou QR code, sans compte",
        "Prix par édition, sans abonnement",
      ],
      cta: "Voir le côté organisateur",
    },
  },
  flow: {
    kicker: "Comment ça marche",
    title: "Une publication, deux livrets",
    steps: [
      "L’organisation renseigne ses informations une seule fois.",
      "Elles alimentent les deux livrets en même temps.",
      "Coureurs et proches les lisent sur leur téléphone.",
    ],
    sourceTitle: "L’événement, côté organisation",
    sourceItems: ["Parcours et GPX", "Horaires et barrières", "Ravitaillements", "Retrait des dossards", "Matériel obligatoire", "Accès et navettes"],
    runnerTarget: {
      name: "Livret coureur",
      access: "Dans l’app Pace Yourself",
      imageAlt: "Livret coureur d’une course affichant horaires, barrières et ravitaillements",
    },
    supporterTarget: { name: "Livret supporter", access: "Par lien ou QR code, sans compte" },
  },
  runner: {
    kicker: "Pour les coureurs",
    heading: "Les infos officielles de ta course et ton plan perso sur ce parcours",
    subheading:
      "Retrouve dans l’app le Livret coureur publié par l’organisation, puis prépare ton allure et ta nutrition sur le même tracé. Pour le trail, la route et toutes les courses à pied.",
    primaryCta: "Créer mon plan",
    findRaceCta: "Trouver ma course",
    livretKicker: "Le Livret coureur",
    livretTitle: "Tout ce que l’organisation a publié, dans ton téléphone",
    livretIntro: "Voici le Livret coureur de notre course de démonstration, tel que tu le lis dans l’app.",
    planKicker: "Ton plan perso",
    planTitle: "Ton plan se construit le long du parcours",
    planIntro: "Ton heure de passage à chaque ravito, puis ce que tu manges, bois et emportes, du départ à l’arrivée.",
    planStations: [
      { name: "Ravito 1", km: "km 11", time: "1 h 24", intake: "2 gels + 500 ml" },
      { name: "Ravito 2", km: "km 24", time: "3 h 10", intake: "1 barre + 750 ml" },
      { name: "Ravito 3", km: "km 38", time: "5 h 05", intake: "2 gels + 500 ml" },
    ],
    planGauges: [
      { label: "Glucides", value: "380 g", target: "cible 70 g/h" },
      { label: "Eau", value: "2 400 ml", target: "cible 450 ml/h" },
      { label: "Sodium", value: "2 000 mg", target: "cible 400 mg/h" },
    ],
    planNote: "Exemple illustratif pour un 50 km. Tes valeurs dépendent de ton allure, de ta nutrition et de ton parcours.",
    planStart: "Départ",
    planFinish: "Arrivée",
    supporterKicker: "Pour tes proches",
    supporterTitle: "Ils savent où et quand te voir passer",
    supporterText:
      "Le Livret supporter réunit le programme, les points de suivi et les accès. Il s’ouvre par lien ou QR code, sans compte ni application.",
    supporterCta: "Découvrir le Livret supporter",
    priceKicker: "Ce qui est gratuit, ce qui se débloque",
    priceTitle: "L’estimation est gratuite, le plan complet se débloque",
    priceFree: {
      title: "Gratuit",
      text: "Le Livret coureur de ta course, ton temps estimé et tes heures de passage aux ravitos.",
    },
    priceFull: {
      title: "Plan complet",
      text: "Le plan nutrition ravito par ravito et son export imprimable : 9,99 € TTC la course, ou 29,99 € TTC par an pour toutes les courses.",
      cta: "Voir le plan complet",
    },
    finalTitle: "Ton temps estimé en 30 secondes, gratuit et sans compte",
  },
  howItWorks: {
    title: "Comment ça marche",
    steps: [
      {
        title: "Retrouve le Livret coureur de ta course",
        description:
          "Quand l’organisation l’a publié, tu as parcours, horaires, ravitos, dossards et matériel réunis dans l’app, sur ton téléphone.",
      },
      {
        title: "Importe ou définis ton parcours",
        description:
          "Ajoute la distance, le D+ et ton allure, ou importe un GPX pour placer les ravitos automatiquement, puis fixe tes cibles de glucides, d’eau et de sodium.",
      },
      {
        title: "Débloque ton plan pour le jour J",
        description:
          "L’estimation reste gratuite. Le déblocage donne accès au plan nutrition complet et à son export imprimable.",
      },
    ],
  },
  faq: {
    subtitle: "Pensé pour les coureurs de trail, d’ultra et de route qui veulent un plan simple et fiable.",
    items: [
      {
        question: "Puis-je utiliser mes propres gels ou boisson énergétique ?",
        answer:
          "Oui. Ajoute tes produits dans Paramètres et le plan utilisera tes valeurs de glucides et sodium automatiquement.",
      },
      {
        question: "Est-ce que ça marche sans fichier GPX ?",
        answer:
          "Bien sûr. Indique la distance, le D+ et ton allure pour obtenir immédiatement les cibles par ravito.",
      },
      {
        question: "Comment gères-tu la chaleur et l’altitude ?",
        answer:
          "Ajuste la température et les cibles d’hydratation évoluent. Les entrées d’allure te permettent de modéliser les sections plus raides et lentes.",
      },
      {
        question: "Puis-je imprimer ou partager le plan ?",
        answer: "Oui. Après déblocage, exporte un plan propre et imprimable pour le jour J et partage-le avec ton assistance.",
      },
      {
        question: "Est-ce payant ?",
        answer:
          "L’estimation du temps et des passages aux ravitos est gratuite. Le plan complet et son export se débloquent à 9,99 € TTC la course, ou 29,99 € TTC par an pour toutes les courses. Les plans existants restent gratuits.",
      },
    ],
    ctaEyebrow: "Prêt à t’y mettre ?",
  },
  proofStrip: {
    label: "Utilisé en course",
    readers: "lecteurs uniques estimés",
    opens: "ouvertures du Livret",
    link: "Voir l’avis des organisateurs",
  },
};

const en = {
  hero: {
    heading: "On race day, everyone has the same information",
    subheading:
      "The organizer publishes the race information once. Runners find it in their Race Book, their supporters in the Supporter Guide. For trail, road and any running event.",
    bullets: [
      "Race Book: course, schedule, aid stations, bib pickup and gear published by the organizer",
      "Supporter Guide: schedule and cheering points for your supporters, no account needed",
      "Personal plan: free estimated time and aid-station passages, fueling plan adapted to your course",
    ],
    heroImageAlt: "Preview of the Race Book in the Pace Yourself mobile app.",
    runnerLabel: "I am a runner",
    organizerLabel: "I am an organizer",
    organizerCta: "Create my Race Book",
    appNote: "Free app for runners, on the App Store and Google Play.",
  },
  doors: {
    closingTitle: "Which side of the start line are you on?",
    runner: {
      label: "I am a runner",
      title: "Your race’s official info and your personal plan",
      points: [
        "The Race Book published by the organizer, in the app",
        "Your estimated time and aid-station passages, free",
        "A fueling plan adapted to the course",
      ],
      cta: "See the runner side",
    },
    organizer: {
      label: "I am an organizer",
      title: "Your Race Book and Supporter Guide, published once",
      points: [
        "Course, schedule, aid stations, bib pickup, gear and access",
        "A Supporter Guide by link or QR code, no account needed",
        "Price per edition, no subscription",
      ],
      cta: "See the organizer side",
    },
  },
  flow: {
    kicker: "How it works",
    title: "One publication, two guides",
    steps: [
      "The organizer enters the race information once.",
      "It feeds both guides at the same time.",
      "Runners and supporters read it on their phone.",
    ],
    sourceTitle: "The event, on the organizer side",
    sourceItems: ["Course and GPX", "Schedule and cut-offs", "Aid stations", "Bib pickup", "Mandatory gear", "Access and shuttles"],
    runnerTarget: {
      name: "Race Book",
      access: "In the Pace Yourself app",
      imageAlt: "Race Book of a race showing schedule, cut-offs and aid stations",
    },
    supporterTarget: { name: "Supporter Guide", access: "By link or QR code, no account" },
  },
  runner: {
    kicker: "For runners",
    heading: "Your race’s official info and your personal plan on this course",
    subheading:
      "Find the organizer’s Race Book in the app, then prepare your pacing and fueling on the same route. For trail, road and any running event.",
    primaryCta: "Create my plan",
    findRaceCta: "Find my race",
    livretKicker: "The Race Book",
    livretTitle: "Everything the organizer published, on your phone",
    livretIntro: "This is the Race Book of our demo race, as you read it in the app.",
    planKicker: "Your personal plan",
    planTitle: "Your plan builds up along the course",
    planIntro: "Your passage time at each aid station, then what you eat, drink and carry from start to finish.",
    planStations: [
      { name: "Aid station 1", km: "km 11", time: "1 h 24", intake: "2 gels + 500 ml" },
      { name: "Aid station 2", km: "km 24", time: "3 h 10", intake: "1 bar + 750 ml" },
      { name: "Aid station 3", km: "km 38", time: "5 h 05", intake: "2 gels + 500 ml" },
    ],
    planGauges: [
      { label: "Carbs", value: "380 g", target: "target 70 g/h" },
      { label: "Water", value: "2,400 ml", target: "target 450 ml/h" },
      { label: "Sodium", value: "2,000 mg", target: "target 400 mg/h" },
    ],
    planNote: "Illustrative example for a 50K. Your values depend on your pace, nutrition and course.",
    planStart: "Start",
    planFinish: "Finish",
    supporterKicker: "For your supporters",
    supporterTitle: "They know where and when to see you",
    supporterText:
      "The Supporter Guide gathers the schedule, the cheering points and the access. It opens by link or QR code, with no account and no app.",
    supporterCta: "Discover the Supporter Guide",
    priceKicker: "What is free, what unlocks",
    priceTitle: "The estimate is free, the full plan unlocks",
    priceFree: {
      title: "Free",
      text: "Your race’s Race Book, your estimated time and your passage times at aid stations.",
    },
    priceFull: {
      title: "Full plan",
      text: "The fueling plan station by station and its printable export: €9.99 incl. VAT per race, or €29.99 incl. VAT per year for all races.",
      cta: "See the full plan",
    },
    finalTitle: "Your estimated time in 30 seconds, free and without an account",
  },
  howItWorks: {
    title: "How it works",
    steps: [
      {
        title: "Find your race’s Race Book",
        description:
          "When the organizer has published it, course, schedule, aid stations, bib pickup and gear are together in the app on your phone.",
      },
      {
        title: "Import or set your course",
        description:
          "Add distance, elevation and pacing, or import a GPX to place aid stations automatically, then set your carb, water and sodium targets.",
      },
      {
        title: "Unlock your race-day plan",
        description: "The estimate stays free. Unlocking gives access to the full fueling plan and its printable export.",
      },
    ],
  },
  faq: {
    subtitle: "Built for trail, ultra and road runners who need a simple, accurate plan.",
    ctaEyebrow: "Ready to start?",
  },
  proofStrip: {
    label: "Used in races",
    readers: "estimated unique readers",
    opens: "Race Book opens",
    link: "See what organizers say",
  },
};

export function getHomeLandingCopy(locale: "fr" | "en", landing: LandingPageTranslations): HomeLandingCopy {
  const o = locale === "fr" ? fr : en;
  return {
    ...landing,
    hero: { ...landing.hero, ...o.hero } as HomeLandingCopy["hero"],
    howItWorks: { ...landing.howItWorks, ...o.howItWorks },
    faq: { ...landing.faq, ...o.faq, ctaEyebrow: o.faq.ctaEyebrow } as HomeLandingCopy["faq"],
    proofStrip: o.proofStrip,
    doors: o.doors,
    flow: o.flow,
    runner: o.runner,
  };
}
