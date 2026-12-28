import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BlogLayout } from "../../../components/BlogLayout";
import { CourseDiscoveryLinks } from "../../courses/_components/CourseDiscoveryLinks";
import { getAllPostMetadata, getPostBySlug, type PostMeta } from "../../../lib/blog/posts";
import { localeToLanguageTag, localeToOgLocale, SITE_URL } from "../../seo";

type PageProps = {
  params: {
    slug?: string[];
  };
};

export const dynamic = "force-static";

const buildCanonicalUrl = (meta: PostMeta): string => new URL(meta.canonicalPath, SITE_URL).toString();

const normalizeSlugParam = (slug?: string[]): string | undefined =>
  Array.isArray(slug) && slug.length > 0 ? slug.join("/") : undefined;

export async function generateStaticParams() {
  const metas = await getAllPostMetadata();
  const slugSet = new Set<string>();

  metas.forEach((meta) => {
    const canonicalSlug = meta.canonicalPath.replace(/^\/blog\//, "");
    slugSet.add(canonicalSlug);

    if (meta.slug !== canonicalSlug) {
      slugSet.add(meta.slug);
    }
  });

  return Array.from(slugSet).map((slug) => ({
    slug: slug.split("/"),
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const slug = normalizeSlugParam(params.slug);
  if (!slug) {
    return {};
  }

  const post = await getPostBySlug(slug);

  if (!post) {
    return {};
  }

  const canonicalUrl = buildCanonicalUrl(post.meta);
  const title = post.meta.seoTitle ?? post.meta.title;
  const description = post.meta.seoDescription ?? post.meta.description ??
    (post.meta.locale === "fr"
      ? "Conseils de l’équipe Pace Yourself pour préparer votre prochaine course de trail."
      : "Insights from the Pace Yourself team.");
  const ogImage = post.meta.image ? new URL(post.meta.image, SITE_URL).toString() : undefined;
  const locale = post.meta.locale;

  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      languages: {
        [localeToLanguageTag(locale)]: canonicalUrl,
      },
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "Pace Yourself",
      locale: localeToOgLocale(locale),
      type: "article",
      publishedTime: post.meta.date,
      modifiedTime: post.meta.updatedAt ?? post.meta.date,
      tags: post.meta.tags,
      images: ogImage
        ? [
            {
              url: ogImage,
              alt: post.meta.imageAlt ?? title,
            },
          ]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

// Mapping slug d'article → UUID dans race_catalog
// Permet de pré-charger la course dans le planner depuis un article de blog
// Articles about a specific race link to its public event page (permanent hub or current edition).
const ARTICLE_EVENT_LINKS: Record<string, Array<{ href: string; label: string }>> = {
  "trail-des-templiers": [{ href: "/courses/evenements/hoka-les-templiers", label: "Les Templiers : dates, formats et ravitos" }],
  "marathon-mont-blanc-preparation": [{ href: "/courses/evenements/marathon-du-mont-blanc", label: "Marathon du Mont-Blanc : dates, formats et ravitos" }],
};

const CATALOG_RACE_MAP: Record<string, string> = {
  // 42 km 2027 format (the undated legacy 42K was unpublished on 2026-11-23).
  "marathon-mont-blanc-preparation": "39b772c3-56fa-43e4-bb83-bd22cfd2ab14",
};

export default async function BlogPostPage({ params }: PageProps) {
  const slug = normalizeSlugParam(params.slug);
  if (!slug) {
    notFound();
  }

  const post = await getPostBySlug(slug);
  if (!post) {
    notFound();
  }

  const canonicalUrl = buildCanonicalUrl(post.meta);
  const catalogRaceId = CATALOG_RACE_MAP[post.meta.slug];

  return (
    <>
      <BlogLayout
        post={post}
        canonicalUrl={canonicalUrl}
        catalogRaceId={catalogRaceId}
      />
      <div className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6 lg:px-8">
        <CourseDiscoveryLinks title="Prépare ta prochaine course" featured={ARTICLE_EVENT_LINKS[post.meta.canonicalPath.replace("/blog/", "")] ?? []} />
      </div>
    </>
  );
}
