import { supportEmail } from "../../support/copy";
import { buildLegalMetadata } from "../metadata";

export const metadata = buildLegalMetadata({
  path: "/legal/privacy",
  title: "Politique de confidentialité | Pace Yourself",
  description: "Informations sur la collecte, l’utilisation, la conservation et la protection des données.",
});

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <header className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand">Pace Yourself</p>
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">Politique de confidentialité</h1>
          <p className="max-w-3xl text-lg leading-8 text-muted-foreground">
            Détails sur la collecte, l&apos;utilisation et la protection de vos données personnelles lors de l&apos;usage
            de Pace Yourself.
          </p>
        </div>
      </header>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Responsable du traitement</h2>
        <p className="leading-7 text-muted-foreground">
          Le responsable du traitement est Faustin Bertrand, éditeur de Pace Yourself. Il peut être contacté à
          {" "}{supportEmail}.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Données collectées</h2>
        <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Données de compte : e-mail, langue préférée et informations fournies lors de l&apos;inscription.</li>
          <li>Données d&apos;usage : interactions avec les pages, préférences de planification et métriques de performance.</li>
          <li>Résultats de course : temps que vous saisissez vous-même après une course, visible par vous seul dans l&apos;application.</li>
          <li>Données techniques : type de navigateur, adresse IP tronquée et identifiants de session nécessaires.</li>
          <li>
            Position approximative : uniquement si vous cliquez sur « Près de moi » dans le calendrier des courses. Elle est
            arrondie à environ 10 km dans votre navigateur avant de servir à trier les courses, et n&apos;est pas enregistrée
            dans votre compte.
          </li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Finalités et bases légales</h2>
        <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Fourniture du service et personnalisation des recommandations (exécution du contrat).</li>
          <li>Sécurisation des comptes, prévention des fraudes et maintien de la disponibilité (intérêt légitime).</li>
          <li>
            Envoi par e-mail des nouveautés de Pace Yourself et de ses nouveaux partenariats (courses, marques, offres),
            uniquement après consentement explicite (case à cocher à l&apos;inscription ou réglage du profil). Ce consentement
            est daté et peut être retiré à tout moment depuis votre profil ou via le lien de désinscription de chaque e-mail.
          </li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Partage et hébergement des données</h2>
        <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Données confiées uniquement aux prestataires techniques nécessaires au fonctionnement du service.</li>
          <li>Accès restreint aux prestataires nécessaires au fonctionnement du service.</li>
          <li>Aucun transfert à des tiers non autorisés sans votre consentement préalable.</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Durée de conservation</h2>
        <p className="leading-7 text-muted-foreground">
          Les données sont conservées pendant la durée de votre utilisation du service, puis archivées ou supprimées
          conformément aux obligations légales et aux bonnes pratiques de sécurité.
        </p>
        <p className="leading-7 text-muted-foreground">
          Un compte invité (sans e-mail) qui ne contient ni plan, ni favori, ni autre contenu est supprimé
          automatiquement après 6 mois sans utilisation.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Vos droits</h2>
        <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Droit d&apos;accès, de rectification, d&apos;effacement et de limitation du traitement.</li>
          <li>Droit d&apos;opposition pour motifs légitimes et droit à la portabilité de vos données.</li>
          <li>Droit d&apos;introduire une réclamation auprès de l&apos;autorité compétente.</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Contact</h2>
        <p className="leading-7 text-muted-foreground">
          Pour exercer vos droits ou poser une question sur la gestion des données, écrivez à {supportEmail}.
        </p>
      </section>
    </div>
  );
}
