import type { Metadata } from "next";

import { SITE_URL } from "../seo";
import { RunnerLandingPage } from "./runner-landing-page";

const canonicalPath = "/coureurs";
const title = "Coureurs : les infos officielles de ta course et ton plan perso";
const description =
  "Retrouve le Livret coureur publié par l’organisation, puis prépare ton temps estimé, tes passages aux ravitos et ton plan nutrition sur le même parcours.";
const ogImage = new URL("/landing/organisateurs/tst-course-ravitos.jpeg", SITE_URL).toString();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  alternates: { canonical: canonicalPath },
  openGraph: {
    title,
    description,
    url: new URL(canonicalPath, SITE_URL).toString(),
    siteName: "Pace Yourself",
    locale: "fr_FR",
    type: "website",
    images: [{ url: ogImage, alt: "Livret coureur affichant les horaires, barrières et ravitaillements d’une course" }],
  },
  twitter: { card: "summary_large_image", title, description, images: [ogImage] },
  robots: { index: true, follow: true },
};

/** Runner landing page, the runner side of the home page fork (the organizer side is /organisateurs). */
export default function RunnersPage() {
  const url = new URL(canonicalPath, SITE_URL).toString();
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: title,
        description,
        inLanguage: "fr-FR",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": `${SITE_URL}/#app` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Accueil", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Coureurs", item: url },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <RunnerLandingPage />
    </>
  );
}
