import { supportEmail } from "../../support/copy";
import { buildLegalMetadata } from "../metadata";

export const metadata = buildLegalMetadata({
  path: "/legal/cgu",
  title: "Conditions générales d’utilisation | Pace Yourself",
  description: "Conditions d’accès et d’utilisation du service de planification trail Pace Yourself.",
});

export default function ConditionsUtilisationPage() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <header className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand">Pace Yourself</p>
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Conditions Générales d&apos;Utilisation (CGU)
          </h1>
          <p className="max-w-3xl text-lg leading-8 text-muted-foreground">
            Règles d&apos;utilisation du service, responsabilités des utilisateurs et limites de garantie.
          </p>
        </div>
      </header>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Objet du service</h2>
        <p className="leading-7 text-muted-foreground">
          Pace Yourself aide les athlètes d&apos;ultra-trail à planifier leur ravitaillement et leur stratégie de course.
          Le service fournit des informations indicatives et ne remplace pas un avis médical ou professionnel.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Accès et inscription</h2>
        <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Création de compte avec une adresse e-mail valide.</li>
          <li>Responsabilité de maintenir des identifiants confidentiels.</li>
          <li>Suspension possible en cas d&apos;usage abusif ou frauduleux.</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Utilisation responsable</h2>
        <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Ne pas détourner le service, ni tenter d&apos;accéder à des données non autorisées.</li>
          <li>Vérifier l&apos;exactitude des données saisies pour obtenir des recommandations pertinentes.</li>
          <li>Respecter les droits d&apos;auteur et les licences liées aux contenus fournis.</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Limitation de responsabilité</h2>
        <p className="leading-7 text-muted-foreground">
          L&apos;éditeur ne garantit pas l&apos;absence d&apos;erreurs dans les données ou les calculs et décline toute
          responsabilité pour les conséquences d&apos;un entraînement ou d&apos;une course basés sur ces informations. Les
          utilisateurs doivent consulter un professionnel de santé avant toute adaptation majeure de leur pratique.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Contact</h2>
        <p className="leading-7 text-muted-foreground">
          Pour toute question relative aux conditions d&apos;utilisation, contactez-nous à {supportEmail}.
        </p>
      </section>
    </div>
  );
}
