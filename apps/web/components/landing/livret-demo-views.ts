export type LivretDemoView = {
  key: "course" | "dossards" | "materiel" | "acces";
  label: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
};

/** Real screens of the Trail TST demo Livret coureur, shared by the organizer and runner pages. */
export const livretDemoViews: LivretDemoView[] = [
  {
    key: "course",
    label: "Parcours & ravitos",
    title: "Le parcours et ses points clés",
    description: "Trace, profil, horaires, barrières et ravitaillements restent réunis dans une vue conçue pour le jour de course.",
    image: "/landing/organisateurs/tst-course-ravitos.jpeg",
    imageAlt: "Livret coureur TST affichant les ravitaillements, passages prévus et barrières horaires du parcours Ultra des Cimes",
  },
  {
    key: "dossards",
    label: "Dossards & horaires",
    title: "Les informations à retrouver avant le départ",
    description: "Adresses, créneaux de retrait, documents et horaires sont accessibles sans rechercher un ancien email ou un PDF.",
    image: "/landing/organisateurs/tst-dossards.jpeg",
    imageAlt: "Livret coureur TST affichant les lieux, horaires et documents nécessaires au retrait du dossard",
  },
  {
    key: "materiel",
    label: "Matériel",
    title: "Le matériel obligatoire clairement identifié",
    description: "Chaque équipement obligatoire ou conseillé reste facile à vérifier avant de préparer son sac.",
    image: "/landing/organisateurs/tst-materiel.jpeg",
    imageAlt: "Livret coureur TST affichant la liste à cocher du matériel obligatoire pour l’Ultra des Cimes",
  },
  {
    key: "acces",
    label: "Accès & navettes",
    title: "Les accès et transports réunis au même endroit",
    description: "Départ, arrivée, parkings, navettes et restrictions sont consultables directement depuis le Livret coureur.",
    image: "/landing/organisateurs/tst-acces.jpeg",
    imageAlt: "Livret coureur TST affichant les lieux de départ et d’arrivée, parkings, navettes et restrictions d’accès",
  },
];
