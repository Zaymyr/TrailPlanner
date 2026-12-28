import type { Route } from "next";
import Link from "next/link";

import { getRelatedArticleSlugs } from "../../../lib/race-related-articles";

/** Server-rendered links from a format page to the carbohydrate calculator and the blog guides matching its distance. */
export async function RaceRelatedArticles({ distanceKm }: { distanceKm: number | null }) {
  // Lazy import: the blog loader uses React cache and the filesystem, which format-page
  // unit tests and edge bundles must not load eagerly.
  const posts = await import("../../../lib/blog/posts").then((blog) => blog.getAllPostMetadata()).catch(() => []);
  // Match on the public canonical path: file names (e.g. accents, underscores) differ from URLs.
  const bySlug = new Map(posts.map((post) => [post.canonicalPath.replace("/blog/", ""), post]));
  const articles = getRelatedArticleSlugs(distanceKm)
    .map((slug) => bySlug.get(slug))
    .filter((post): post is NonNullable<typeof post> => Boolean(post));
  const links = [
    { key: "carbs", href: "/calculateur-glucides-trail", title: "Combien de glucides par heure ? Calcule ton objectif" },
    ...articles.map((post) => ({ key: post.slug, href: post.canonicalPath, title: post.title })),
  ];

  return (
    <section className="space-y-1 rounded-2xl border border-border bg-card p-4 sm:p-6" aria-labelledby="related-guides-heading">
      <h2 id="related-guides-heading" className="text-xl font-bold text-foreground sm:text-2xl">Pour préparer cette course</h2>
      <ul className="divide-y divide-border">
        {links.map((link) => (
          <li key={link.key}>
            <Link href={link.href as Route} className="flex min-h-11 items-center justify-between gap-3 py-2.5 text-sm font-semibold text-foreground transition hover:text-brand">
              {link.title}
              <span aria-hidden="true" className="text-lg text-brand">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
