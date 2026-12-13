import localFont from "next/font/local";

/**
 * Brand faces, self-hosted from the repository (variable woff2, latin subset, OFL licences beside
 * the files). They used to come from `next/font/google`, which downloads them at build time: Google
 * Fonts sometimes answers with font URLs without a file extension, which crashes the Next 14 loader
 * (`loader.js`, « Cannot read properties of null (reading '1') ») and failed CI builds. Local files
 * make the build independent of Google. One variable file covers every weight in use.
 *
 * next/font needs one literal call per instance, so every (variable name, display) pair the app uses
 * is declared here.
 */

/** Race plan (`components/race-planner/plan-fonts.ts`). */
export const planDisplayFont = localFont({
  src: "./BricolageGrotesque-latin-variable.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-plan-display",
  display: "swap",
});
export const planMonoFont = localFont({
  src: "./JetBrainsMono-latin-variable.woff2",
  weight: "100 800",
  style: "normal",
  variable: "--font-plan-mono",
  display: "swap",
});

/** Admin console shell. */
export const adminSansFont = localFont({
  src: "./BricolageGrotesque-latin-variable.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-admin-sans",
  display: "swap",
});
export const adminMonoFont = localFont({
  src: "./JetBrainsMono-latin-variable.woff2",
  weight: "100 800",
  style: "normal",
  variable: "--font-admin-mono",
  display: "swap",
});

/**
 * Captured renders (carousels, « La course du lundi »): `display: block` and same origin, so
 * html-to-image can embed the faces in every frame.
 */
export const renderSansFont = localFont({
  src: "./BricolageGrotesque-latin-variable.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-bricolage",
  display: "block",
});
export const renderMonoFont = localFont({
  src: "./JetBrainsMono-latin-variable.woff2",
  weight: "100 800",
  style: "normal",
  variable: "--font-jetbrains",
  display: "block",
});
