import { planDisplayFont, planMonoFont } from "../../fonts/brand-fonts";

/** Brand faces scoped to the race plan (the rest of the site keeps its stack). */
export { planDisplayFont, planMonoFont };
export const planFontVariables = `${planDisplayFont.variable} ${planMonoFont.variable}`;
