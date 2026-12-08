import { supportEmail } from "../../support/copy";
import { buildLegalMetadata } from "../metadata";

export const metadata = buildLegalMetadata({
  path: "/legal/cgv",
  title: "Conditions générales de vente | Pace Yourself",
  description: "Conditions applicables aux offres payantes, à la facturation et à la résiliation de Pace Yourself.",
});

export default function ConditionsVentePage() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <header className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand">Pace Yourself</p>
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Conditions Générales de Vente (CGV)
          </h1>
          <p className="max-w-3xl text-lg leading-8 text-muted-foreground">
            Modalités applicables aux offres payantes, facturation et conditions de résiliation.
          </p>
        </div>
      </header>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Offre et prix</h2>
        <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Présentation des fonctionnalités payantes et de leurs limitations.</li>
          <li>Tarifs indiqués en euros, taxes comprises sauf mention contraire.</li>
          <li>L&apos;éditeur se réserve le droit d&apos;ajuster les prix avec un préavis raisonnable.</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Commande et paiement</h2>
        <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Processus de souscription détaillé et confirmation par e-mail.</li>
          <li>Facturation automatisée avec moyen de paiement sécurisé.</li>
          <li>Contact facturation : {supportEmail}.</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Durée, résiliation et remboursement</h2>
        <ul className="list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Accès mensuel ou annuel renouvelé automatiquement sauf résiliation.</li>
          <li>Droit de rétractation selon la réglementation applicable lorsque pertinent.</li>
          <li>Conditions de remboursement en cas d&apos;interruption ou d&apos;incident de service.</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-foreground">Service client</h2>
        <p className="leading-7 text-muted-foreground">
          Pour toute question sur la facturation ou pour exercer vos droits, écrivez à {supportEmail}.
        </p>
      </section>
    </div>
  );
}
