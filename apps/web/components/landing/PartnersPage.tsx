"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type SVGProps } from "react";

import type { Locale, PartnersPageTranslations } from "../../locales/types";

type PartnersPageProps = {
  copy: PartnersPageTranslations;
  locale: Locale;
};

type IconProps = SVGProps<SVGSVGElement>;

type BrandLogo = { src: string; width: number; height: number; frameClassName: string };

type CatalogBrand = {
  name: string;
  productCount: string;
  description: string;
  href: string;
  cta: string;
  /** Hosted in /public/landing. Without a logo, the brand name is shown in its place. */
  logo?: BrandLogo;
};

const MULEBAR_LOGO: BrandLogo = {
  src: "/landing/mulebar-logo.jpg",
  width: 300,
  height: 500,
  frameClassName: "bg-[#d9222a]",
};
// Dark lettering on a transparent background: the frame stays white in dark mode.
const DEFY_LOGO: BrandLogo = { src: "/landing/1defy-logo.png", width: 338, height: 207, frameClassName: "bg-white" };
const BAOUW_LOGO: BrandLogo = { src: "/landing/baouw-logo.svg", width: 144, height: 68, frameClassName: "bg-white" };
const MELTONIC_LOGO: BrandLogo = {
  src: "/landing/meltonic-logo.png",
  width: 1141,
  height: 776,
  frameClassName: "bg-white",
};

const STAT_LOGO: BrandLogo = { src: "/landing/stat-logo.webp", width: 336, height: 120, frameClassName: "bg-white" };

// Product counts are the live official products of each brand in `products`.
const catalogBrandsByLocale: Record<Locale, CatalogBrand[]> = {
  fr: [
    {
      name: "Mulebar",
      productCount: "25 produits",
      description: "Gels, barres, boissons d'effort, électrolytes et vrais aliments.",
      href: "https://mulebar.com",
      cta: "Découvrir Mulebar",
      logo: MULEBAR_LOGO,
    },
    {
      name: "1DEFY",
      productCount: "28 produits",
      description: "Nutrition sportive made in Bourgogne : gels, boissons d'effort et barre énergétique.",
      href: "https://www.1defy.fr",
      cta: "Découvrir 1DEFY",
      logo: DEFY_LOGO,
    },
    {
      name: "Baouw",
      productCount: "26 produits",
      description: "Nutrition bio : purées sucrées et salées, barres, gels, boissons et pastilles d'électrolytes.",
      href: "https://www.baouw-organic-nutrition.com",
      cta: "Découvrir Baouw",
      logo: BAOUW_LOGO,
    },
    {
      name: "Meltonic",
      productCount: "15 produits",
      description: "Gels au miel, boissons énergétiques, purées salées, barre et électrolytes.",
      href: "https://www.meltonic.com/fr/",
      cta: "Découvrir Meltonic",
      logo: MELTONIC_LOGO,
    },
    {
      name: "STAT",
      productCount: "3 produits",
      description: "Barres protéinées caféinées : 100 mg de caféine par barre.",
      href: "https://statbar.com",
      cta: "Découvrir STAT",
      logo: STAT_LOGO,
    },
  ],
  en: [
    {
      name: "Mulebar",
      productCount: "25 products",
      description: "Gels, bars, drink mixes, electrolytes and real food.",
      href: "https://mulebar.com",
      cta: "Visit Mulebar",
      logo: MULEBAR_LOGO,
    },
    {
      name: "1DEFY",
      productCount: "28 products",
      description: "Sports nutrition made in Burgundy, France: gels, effort drinks and an energy bar.",
      href: "https://www.1defy.fr",
      cta: "Visit 1DEFY",
      logo: DEFY_LOGO,
    },
    {
      name: "Baouw",
      productCount: "26 products",
      description: "Organic nutrition: sweet and savoury purées, bars, gels, drinks and electrolyte tablets.",
      href: "https://www.baouw-organic-nutrition.com",
      cta: "Visit Baouw",
      logo: BAOUW_LOGO,
    },
    {
      name: "Meltonic",
      productCount: "15 products",
      description: "Honey-based gels, energy drinks, savoury purées, a bar and electrolytes.",
      href: "https://www.meltonic.com/fr/",
      cta: "Visit Meltonic",
      logo: MELTONIC_LOGO,
    },
    {
      name: "STAT",
      productCount: "3 products",
      description: "Caffeinated protein bars: 100 mg caffeine per bar.",
      href: "https://statbar.com",
      cta: "Visit STAT",
      logo: STAT_LOGO,
    },
  ],
};

const brandSlotByLocale: Record<Locale, { title: string; description: string; cta: string }> = {
  fr: {
    title: "Et ta marque ?",
    description: "Tes produits dans les plans de course des traileurs.",
    cta: "Nous écrire",
  },
  en: {
    title: "Your brand here?",
    description: "Your products in trail runners' race plans.",
    cta: "Write to us",
  },
};

const PRODUCT_DETAIL_IMAGE_BY_LOCALE: Record<Locale, string> = {
  fr: "/landing/partners-product-detail-fr.svg",
  en: "/landing/partners-product-detail-en.svg",
};

const mailtoByLocale: Record<Locale, string> = {
  fr: "mailto:faustin@pace-yourself.com?subject=Referencement%20produits%20-%20%5BNom%20de%20votre%20marque%5D",
  en: "mailto:faustin@pace-yourself.com?subject=Product%20listing%20-%20%5BYour%20brand%20name%5D",
};

const IconArrowRight = (props: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable="false" {...props}>
    <path
      d="M5 12h14M13 6l6 6-6 6"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
    />
  </svg>
);

const IconEye = (props: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable="false" {...props}>
    <path
      d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
    />
    <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth={2} />
  </svg>
);

const IconShieldCheck = (props: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable="false" {...props}>
    <path
      d="M12 3 20 6v6c0 5-3.4 8.2-8 9-4.6-.8-8-4-8-9V6l8-3Z"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
    />
    <path
      d="m8.5 12.5 2.2 2.2 4.8-5.2"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
    />
  </svg>
);

const IconSettings = (props: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable="false" {...props}>
    <path
      d="M12 15.5A3.5 3.5 0 1 0 12 8a3.5 3.5 0 0 0 0 7.5Z"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
    />
    <path
      d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 1 1.5h.1a1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1h.2a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.5 1Z"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
    />
  </svg>
);

const IconCheck = (props: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable="false" {...props}>
    <path
      d="M5 12.5 10 17l9-10"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
    />
    <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth={2} />
  </svg>
);

const productDetailShowcaseByLocale = {
  fr: {
    eyebrow: "DÉTAIL DU PRODUIT",
    title: "Barre énergétique bio et vegan Mulebar 40g / Abricot Pécan",
    subtitle: "Valeurs par unité / portion",
    fields: [
      { label: "Marque", value: "Mulebar" },
      { label: "Type", value: "Barre" },
    ],
    metrics: [
      { label: "Glucides", value: "22.8 g" },
      { label: "Sodium", value: "12 mg" },
      { label: "Calories", value: "129 kcal" },
      { label: "Protéines", value: "2 g" },
      { label: "Lipides", value: "2.3 g" },
      { label: "Eau", value: "0 ml" },
    ],
    cta: "Acheter ce produit",
    imageAlt: "Visuel de la barre Mulebar Abricot Pécan",
    imageFallback: "Mulebar",
  },
  en: {
    eyebrow: "PRODUCT DETAIL",
    title: "Organic vegan Mulebar energy bar 40g / Apricot Pecan",
    subtitle: "Values per unit / serving",
    fields: [
      { label: "Brand", value: "Mulebar" },
      { label: "Type", value: "Bar" },
    ],
    metrics: [
      { label: "Carbs", value: "22.8 g" },
      { label: "Sodium", value: "12 mg" },
      { label: "Calories", value: "129 kcal" },
      { label: "Protein", value: "2 g" },
      { label: "Fat", value: "2.3 g" },
      { label: "Water", value: "0 ml" },
    ],
    cta: "Buy this product",
    imageAlt: "Apricot Pecan Mulebar energy bar visual",
    imageFallback: "Mulebar",
  },
} satisfies Record<
  Locale,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    fields: { label: string; value: string }[];
    metrics: { label: string; value: string }[];
    cta: string;
    imageAlt: string;
    imageFallback: string;
  }
>;

type ImagePlaceholderProps = {
  src: string;
  label: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  imageClassName?: string;
  priority?: boolean;
};

function ImagePlaceholder({
  src,
  label,
  alt,
  width,
  height,
  className = "",
  imageClassName = "object-cover",
  priority,
}: ImagePlaceholderProps) {
  const [hasError, setHasError] = useState(false);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-border/80 bg-card/80 shadow-2xl shadow-[rgba(45,80,22,0.10)] dark:shadow-emerald-500/10 ${className}`}
    >
      {hasError ? (
        <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_top_left,hsl(var(--brand-surface)),transparent_34%),linear-gradient(135deg,hsl(var(--muted)),hsl(var(--background)))] p-6 text-center">
          <span className="rounded-full border border-border bg-background/80 px-4 py-2 text-sm font-semibold text-muted-foreground shadow-sm backdrop-blur">
            {label}
          </span>
        </div>
      ) : (
        <Image
          src={src}
          alt={alt}
          width={width}
          height={height}
          priority={priority}
          sizes="(min-width: 1024px) 520px, 100vw"
          className={`h-full w-full ${imageClassName}`}
          onError={() => setHasError(true)}
        />
      )}
    </div>
  );
}

type ProductDetailShowcaseProps = {
  locale: Locale;
  className?: string;
};

function ProductDetailShowcase({ locale, className = "" }: ProductDetailShowcaseProps) {
  const copy = productDetailShowcaseByLocale[locale];

  return (
    <ImagePlaceholder
      src={PRODUCT_DETAIL_IMAGE_BY_LOCALE[locale]}
      alt={copy.imageAlt}
      label={copy.imageFallback}
      width={800}
      height={517}
      className={className}
      imageClassName="object-contain"
    />
  );
}

export function PartnersPage({ copy, locale }: PartnersPageProps) {
  const mailtoHref = mailtoByLocale[locale];
  const catalogBrands = catalogBrandsByLocale[locale];
  const brandSlot = brandSlotByLocale[locale];
  const pillars = [
    {
      Icon: IconEye,
      title: copy.why.pillar1Title,
      description: copy.why.pillar1Description,
    },
    {
      Icon: IconShieldCheck,
      title: copy.why.pillar2Title,
      description: copy.why.pillar2Description,
    },
    {
      Icon: IconSettings,
      title: copy.why.pillar3Title,
      description: copy.why.pillar3Description,
    },
  ];
  const steps = [
    {
      title: copy.process.step1Title,
      description: copy.process.step1Description,
    },
    {
      title: copy.process.step2Title,
      description: copy.process.step2Description,
    },
    {
      title: copy.process.step3Title,
      description: copy.process.step3Description,
    },
  ];
  const faqItems = [
    {
      question: copy.faq.q1Question,
      answer: copy.faq.q1Answer,
    },
    {
      question: copy.faq.q2Question,
      answer: copy.faq.q2Answer,
    },
    {
      question: copy.faq.q3Question,
      answer: copy.faq.q3Answer,
    },
    {
      question: copy.faq.q4Question,
      answer: copy.faq.q4Answer,
    },
  ];

  return (
    <div lang={locale} className="mx-auto max-w-6xl space-y-12 pb-16">
      <section className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-card via-card/90 to-muted p-6 shadow-[0_24px_70px_rgba(45,80,22,0.10)] sm:p-10 lg:p-12">
        <div className="absolute inset-x-8 top-8 h-40 rounded-full bg-brand-surface/80 blur-3xl dark:bg-emerald-500/10" aria-hidden />
        <div className="relative max-w-4xl space-y-6">
          <div className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-foreground dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-100">
            Pace Yourself
          </div>
          <div className="space-y-4">
            <h1 className="text-4xl font-semibold leading-tight text-foreground sm:text-5xl">{copy.hero.title}</h1>
            <p className="max-w-3xl text-lg leading-relaxed text-muted-foreground sm:text-xl">{copy.hero.subtitle}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <a
              href={mailtoHref}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-5 py-3 text-sm font-semibold text-brand-foreground shadow-lg shadow-[rgba(45,80,22,0.18)] transition hover:-translate-y-[1px] hover:bg-brand-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:bg-emerald-400 dark:text-foreground dark:hover:bg-emerald-300 dark:focus-visible:outline-emerald-400"
            >
              {copy.hero.ctaPrimary}
              <IconArrowRight className="h-4 w-4" />
            </a>
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-lg border border-border bg-card/80 px-5 py-3 text-sm font-semibold text-foreground transition hover:border-brand-border hover:bg-brand-surface hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:hover:border-emerald-300 dark:hover:text-emerald-100 dark:focus-visible:outline-emerald-300"
            >
              {copy.hero.ctaSecondary}
            </Link>
          </div>
        </div>
      </section>

      <section className="space-y-6 rounded-3xl border border-border bg-card/70 p-4 sm:p-10">
        <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">{copy.brands.title}</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {catalogBrands.map((brand) => (
            <article
              key={brand.name}
              className="flex flex-col overflow-hidden rounded-2xl border border-brand-border bg-card shadow-sm dark:border-emerald-400/30"
            >
              <div className={`flex h-24 items-center justify-center p-4 sm:h-40 sm:p-6 ${brand.logo?.frameClassName ?? "bg-brand-surface"}`}>
                {brand.logo ? (
                  <Image
                    src={brand.logo.src}
                    alt={`${brand.name} logo`}
                    width={brand.logo.width}
                    height={brand.logo.height}
                    sizes="240px"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span aria-hidden className="text-4xl font-black tracking-[0.12em] text-foreground">
                    {brand.name}
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-2 border-t border-brand-border p-3 sm:gap-3 sm:p-5 dark:border-emerald-400/30">
                <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                  <h3 className="text-base sm:text-lg font-semibold text-foreground">{brand.name}</h3>
                  <span className="shrink-0 rounded-full border border-border bg-background px-2 py-0.5 text-xs font-semibold text-muted-foreground sm:px-3 sm:py-1">
                    {brand.productCount}
                  </span>
                </div>
                <p className="hidden flex-1 text-sm leading-relaxed text-muted-foreground sm:block">{brand.description}</p>
                <a
                  href={brand.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-brand transition hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:text-emerald-200"
                >
                  {brand.cta}
                  <IconArrowRight className="h-4 w-4" />
                </a>
              </div>
            </article>
          ))}
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-brand-border p-3 sm:p-6 text-center">
            <h3 className="text-base font-semibold text-foreground sm:text-lg">{brandSlot.title}</h3>
            <p className="text-sm text-muted-foreground">{brandSlot.description}</p>
            <a
              href={mailtoHref}
              className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-brand transition hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:text-emerald-200"
            >
              {brandSlot.cta}
              <IconArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-muted/70 p-6 shadow-inner sm:p-10">
        <div className="space-y-6">
          <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">{copy.why.title}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {pillars.map(({ Icon, title, description }) => (
              <article
                key={title}
                className="h-full rounded-2xl border border-border/80 bg-card/85 p-5 shadow-sm transition hover:-translate-y-[1px] hover:border-brand-border"
              >
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-brand-surface text-brand dark:bg-emerald-400/10 dark:text-emerald-200">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="space-y-6 rounded-3xl border border-border bg-card/70 p-6 sm:p-10">
        <div className="space-y-2">
          <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">{copy.appearance.title}</h2>
          <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">{copy.appearance.subtitle}</p>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <ProductDetailShowcase
            locale={locale}
            className="aspect-[667/431] bg-muted p-3"
          />
          <ImagePlaceholder
            src="/landing/partners-aid-station.jpeg"
            alt={copy.appearance.imageAidStationLabel}
            label={copy.appearance.imageAidStationLabel}
            width={600}
            height={800}
            className="aspect-[3/4]"
          />
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-muted/70 p-6 shadow-inner sm:p-10">
        <div className="space-y-6">
          <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">{copy.process.title}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {steps.map((step, index) => (
              <article
                key={step.title}
                className="rounded-2xl border border-border/80 bg-card/85 p-5 shadow-sm transition hover:-translate-y-[1px] hover:border-brand-border"
              >
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-brand text-sm font-bold text-brand-foreground shadow-lg shadow-[rgba(45,80,22,0.18)] dark:bg-emerald-400 dark:text-slate-950 dark:shadow-emerald-500/20">
                  {index + 1}
                </div>
                <h3 className="text-lg font-semibold text-foreground">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-card/70 p-6 sm:p-10">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
          <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">{copy.requirements.title}</h2>
          <div className="space-y-5">
            <ul className="grid gap-3 sm:grid-cols-2">
              {copy.requirements.items.map((item) => (
                <li key={item} className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card/60 p-4">
                  <IconCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand dark:text-emerald-300" />
                  <span className="text-sm text-muted-foreground">{item}</span>
                </li>
              ))}
            </ul>
            <p className="text-sm italic leading-relaxed text-muted-foreground">{copy.requirements.reassurance}</p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-muted/70 p-6 shadow-inner sm:p-10">
        <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
          <ImagePlaceholder
            src="/landing/faustin-trail.jpeg"
            alt={copy.about.photoAlt}
            label={copy.about.photoAlt}
            width={600}
            height={800}
            className="aspect-[3/4]"
          />
          <div className="space-y-5">
            <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">{copy.about.title}</h2>
            <div className="space-y-4 text-base leading-relaxed text-muted-foreground">
              <p>{copy.about.paragraph1}</p>
              <p>{copy.about.paragraph2}</p>
              <p>{copy.about.paragraph3}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-6 rounded-3xl border border-border bg-card/70 p-6 sm:p-10">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand dark:text-emerald-200">FAQ</p>
          <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">{copy.faq.title}</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {faqItems.map((item) => (
            <details
              key={item.question}
              className="group rounded-2xl border border-border/70 bg-card/85 p-5 shadow-sm transition hover:-translate-y-[1px] hover:border-brand-border"
            >
              <summary className="cursor-pointer list-none text-base font-semibold text-foreground marker:hidden">
                <span className="flex items-center justify-between gap-4">
                  {item.question}
                  <span className="text-brand transition group-open:rotate-45 dark:text-emerald-300">+</span>
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-brand-border bg-brand-surface p-6 text-center shadow-2xl shadow-[rgba(45,80,22,0.10)] sm:p-10 dark:border-emerald-400/30 dark:bg-emerald-400/5 dark:shadow-emerald-500/10">
        <div className="mx-auto max-w-2xl space-y-5">
          <h2 className="text-3xl font-semibold text-foreground sm:text-4xl">{copy.finalCta.title}</h2>
          <p className="text-base text-muted-foreground sm:text-lg">{copy.finalCta.subtitle}</p>
          <a
            href={mailtoHref}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-brand-foreground shadow-lg shadow-[rgba(45,80,22,0.18)] transition hover:-translate-y-[1px] hover:bg-brand-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:bg-emerald-400 dark:text-foreground dark:hover:bg-emerald-300 dark:focus-visible:outline-emerald-400"
          >
            {copy.finalCta.button}
            <IconArrowRight className="h-4 w-4" />
          </a>
        </div>
      </section>
    </div>
  );
}
