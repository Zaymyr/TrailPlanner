import { renderMonoFont, renderSansFont } from "../../../fonts/brand-fonts";

import { primaryFontFamily } from "../../render/carousel/[id]/carousel-styles";

// Self-hosted (apps/web/fonts): same origin, so html-to-image can embed them in every captured frame.
const bricolage = renderSansFont;
const jetbrains = renderMonoFont;

/** Sets `--font-bricolage` and `--font-jetbrains` for a « course du lundi » frame. */
export const lundiFontClassName = `${bricolage.variable} ${jetbrains.variable}`;

const LOGO_SRC = "/branding/pace-yourself-logo-mark-white-transparent.png";

/**
 * Resolves once every font weight the reel draws and the end-card logo are loaded, so the first
 * captured frame is already right. Rejects with the missing faces (the render then fails clearly).
 */
export const waitForLundiAssets = async () => {
  const families = [bricolage.style.fontFamily, jetbrains.style.fontFamily].map(primaryFontFamily);
  const checks = families.flatMap((family) => ["700", "800"].map((weight) => `${weight} 40px ${family}`));
  await Promise.all(checks.map((font) => document.fonts.load(font).catch(() => [])));
  await document.fonts.ready;
  const missing = checks.filter((font) => !document.fonts.check(font));
  if (missing.length) throw new Error(`Polices non chargées : ${missing.join(", ")}.`);
  const logo = new Image();
  logo.src = LOGO_SRC;
  await logo.decode().catch(() => undefined);
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
};
