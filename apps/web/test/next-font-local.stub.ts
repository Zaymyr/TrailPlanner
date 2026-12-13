/**
 * Vitest stand-in for `next/font/local` (the real loader only runs inside the Next.js compiler). Every
 * font returns the shape components read: a class name, a CSS variable class and a style.
 */
type LocalFontOptions = { variable?: string };

export default function localFont(options: LocalFontOptions = {}) {
  return {
    className: "next-font-stub",
    variable: options.variable ? `next-font-stub-${options.variable.replace(/^--/, "")}` : "next-font-stub",
    style: { fontFamily: "system-ui" },
  };
}
