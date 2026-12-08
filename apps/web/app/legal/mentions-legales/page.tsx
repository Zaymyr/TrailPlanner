import { supportEmail } from "../../support/copy";
import { buildLegalMetadata } from "../metadata";

export const metadata = buildLegalMetadata({
  path: "/legal/mentions-legales",
  title: "Mentions légales | Pace Yourself",
  description: "Informations sur l’éditeur, le contact et les responsabilités du service Pace Yourself.",
});

export default function MentionsLegalesPage() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <header className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand">Pace Yourself</p>
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">Mentions légales</h1>
          <p className="max-w-3xl text-lg leading-8 text-muted-foreground">
            Informations légales sur l&apos;éditeur du site, son hébergeur et les conditions d&apos;utilisation du service.
          </p>
        </div>
      </header>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Informations sur l&apos;éditeur</h2>
        <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Éditeur : Faustin Bertrand, entrepreneur individuel sous le régime de la micro-entreprise</li>
          <li>Nom commercial et service édité : Pace Yourself</li>
          <li>Adresse : 10 avenue Félix Faure, 69580 Sathonay-Camp, France</li>
          <li>SIREN : 109 903 757</li>
          <li>SIRET : 109 903 757 00010</li>
          <li>Immatriculation : RCS Lyon n° 109 903 757</li>
          <li>TVA non applicable, art. 293 B du CGI</li>
          <li>
            E-mail : <a className="font-semibold text-brand hover:underline" href={`mailto:${supportEmail}`}>{supportEmail}</a>
          </li>
          <li>
            Téléphone : <a className="font-semibold text-brand hover:underline" href="tel:+33623203657">06 23 20 36 57</a>
          </li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Directeur de la publication</h2>
        <p className="leading-7 text-muted-foreground">Faustin Bertrand</p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Hébergement</h2>
        <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Hébergeur : Vercel Inc.</li>
          <li>Adresse : 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis</li>
          <li>Téléphone : +1 559 288 7060</li>
          <li>
            Site : <a className="font-semibold text-brand hover:underline" href="https://vercel.com" rel="noreferrer">vercel.com</a>
          </li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Responsabilité</h2>
        <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Les informations fournies sur le site le sont à titre indicatif et peuvent évoluer.</li>
          <li>Les utilisateurs s&apos;engagent à vérifier la pertinence des conseils avant toute mise en pratique.</li>
          <li>L&apos;éditeur ne saurait être responsable des dommages directs ou indirects liés à l&apos;utilisation du site.</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Contact</h2>
        <p className="leading-7 text-muted-foreground">
          Pour toute question relative aux mentions légales ou pour signaler un contenu, écrivez à {supportEmail}.
        </p>
      </section>
    </div>
  );
}
