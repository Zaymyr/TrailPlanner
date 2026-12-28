const loadMdxPlugin = async () => {
  try {
    // Ensure both packages are available before enabling MDX.
    await import('@mdx-js/loader');
    const { default: createMDX } = await import('@next/mdx');

    return {
      mdxEnabled: true,
      withMDX: createMDX({
        extension: /\.mdx?$/,
      }),
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn('MDX support disabled because @next/mdx or @mdx-js/loader is missing.', reason);
    return {
      mdxEnabled: false,
      withMDX: (config) => config,
    };
  }
};

const browserSecurityHeaders = [
  {
    key: 'Content-Security-Policy-Report-Only',
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "img-src 'self' data: blob: https://*.supabase.co https://res.cloudinary.com https://*.posthog.com",
      "font-src 'self' data:",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://*.posthog.com https://js.stripe.com",
      "connect-src 'self' https://storage.googleapis.com https://*.supabase.co wss://*.supabase.co https://*.posthog.com https://www.google-analytics.com https://region1.google-analytics.com https://api.stripe.com",
      "frame-src https://js.stripe.com https://hooks.stripe.com",
      "form-action 'self' https://checkout.stripe.com",
      "upgrade-insecure-requests",
    ].join('; '),
  },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self), payment=(self "https://js.stripe.com")' },
];

// `/embed/*` pages are framed by third-party sites (see lib/carb-calculator-embed.ts):
// same headers, minus the frame ban.
const embeddableSecurityHeaders = browserSecurityHeaders
  .filter(({ key }) => key !== 'X-Frame-Options')
  .map((header) =>
    header.key === 'Content-Security-Policy-Report-Only'
      ? { ...header, value: header.value.replace("frame-ancestors 'none'", 'frame-ancestors *') }
      : header,
  );

// Permanent path redirects, applied by Vercel's router without running any
// function. They used to live in `middleware.ts`, which executed on every page
// view and was billed as Fluid compute. The source of truth stays in
// `lib/legacy-redirects.ts` and `lib/blog/redirects.ts`; `redirect-integrity.test.ts`
// fails if this list drifts from them.
export const staticPathRedirects = [
  // lib/legacy-redirects.ts
  ['/trail-nutrition-planner', '/race-planner'],
  ['/ultra-trail-fueling', '/blog/quelle-nutrition-pour-un-trail'],
  ['/ravitaillement-trail', '/blog/ravitaillement-trail'],
  ['/hydration-trail-running', '/blog/hydration-for-trail-running'],
  // lib/blog/redirects.ts
  ['/blog/60g-par-heure', '/blog/60g-glucide-par-heure'],
  ['/blog/quoi-manger-trail-50k', '/blog/nutrition-trail-30-50-km'],
  ['/blog/trail-des-templier', '/blog/trail-des-templiers'],
  ['/blog/soduim-heure', '/blog/sodium-par-heure'],
  ['/blog/probl-mes-digestifs-ultra', '/blog/problemes-digestifs-ultra'],
];

// Permanent redirects for catalogue hub slugs retired by a data merge (dynamic targets,
// so they are kept out of the static legacy/blog redirect integrity map).
export const catalogSlugRedirects = [
  // Duplicate Marathon du Mont-Blanc events merged on 2026-11-23 (migration 20261123200000).
  ['/courses/evenements/marathon-du-mont-blanc-08a81d9c', '/courses/evenements/marathon-du-mont-blanc'],
  ['/courses/evenements/marathon-du-mont-blanc-d1472716', '/courses/evenements/marathon-du-mont-blanc'],
  // Undated legacy Marathon du Mont-Blanc formats unpublished on 2026-11-23 (migration 20261123210000).
  ['/courses/marathon-du-mont-blanc-90k-lunr', '/courses/marathon-mont-blanc-90km-2027'],
  ['/courses/marathon-du-mont-blanc-qonc', '/courses/marathon-mont-blanc-42km-2027'],
];

// Temporary redirects: the bare `/en` has no page (only /en/links and /en/partners exist).
export const temporaryPathRedirects = [
  ['/en', '/'],
];

// Short links written by the mobile app in the « Demander le Livret coureur » mail
// (apps/mobile/lib/racebookRequest.ts). Mails already sent keep these URLs forever: change the
// destination if needed, never remove the sources. Temporary, so the destination can move.
const racebookRequestDestination =
  '/organisateurs?utm_source=app&utm_medium=email&utm_campaign=demande-livret';

export const racebookRequestRedirects = [
  ['/livret', racebookRequestDestination],
  ['/livret/:slug', `${racebookRequestDestination}&utm_content=:slug`],
];

/** @type {() => Promise<import('next').NextConfig>} */
const createConfig = async () => {
  const { mdxEnabled, withMDX } = await loadMdxPlugin();

  /** @type {import('next').NextConfig} */
  const nextConfig = {
    experimental: {
      typedRoutes: true,
      // The blog loader reads MDX from content/blog at runtime (ISR regeneration of / and /blog,
      // related guides on course pages). Without this, Vercel functions do not bundle the folder
      // and every regeneration failed with "Unable to locate the blog content directory".
      outputFileTracingIncludes: {
        "/**": ["./content/blog/**/*"],
      },
    },
    eslint: {
      ignoreDuringBuilds: true,
    },
    // Vercel bills build CPU minutes, and `next build`'s type check took about 110 s of a
    // 3-minute build. GitHub CI already runs `npm run typecheck` on every PR and on main,
    // so Vercel builds (VERCEL=1) skip it. Local and CI `next build` still type-check.
    typescript: {
      ignoreBuildErrors: process.env.VERCEL === '1',
    },
    transpilePackages: ['@trailplanner/shared', '@pace-yourself/design-system'],
    pageExtensions: ['ts', 'tsx', ...(mdxEnabled ? ['mdx'] : [])],
    async redirects() {
      return [
        ...staticPathRedirects.map(([source, destination]) => ({ source, destination, permanent: true })),
        ...catalogSlugRedirects.map(([source, destination]) => ({ source, destination, permanent: true })),
        ...temporaryPathRedirects.map(([source, destination]) => ({ source, destination, permanent: false })),
        ...racebookRequestRedirects.map(([source, destination]) => ({ source, destination, permanent: false })),
      ];
    },
    async headers() {
      return [
        {
          source: '/.well-known/apple-app-site-association',
          headers: [{ key: 'Content-Type', value: 'application/json' }],
        },
        {
          // Every page except the embeddable widgets, which third-party sites frame.
          source: '/((?!embed/).*)',
          headers: browserSecurityHeaders,
        },
        {
          source: '/embed/:path*',
          headers: embeddableSecurityHeaders,
        },
        {
          source: '/en/:path*',
          headers: [{ key: 'Content-Language', value: 'en' }],
        },
      ];
    },
    webpack(config) {
      const fileLoaderRule = config.module.rules.find((rule) => rule.test?.test?.('.svg'));

      if (fileLoaderRule) {
        config.module.rules.push(
          {
            ...fileLoaderRule,
            test: /\.svg$/i,
            resourceQuery: /url/,
          },
          {
            test: /\.svg$/i,
            issuer: fileLoaderRule.issuer,
            resourceQuery: { not: [...(fileLoaderRule.resourceQuery?.not ?? []), /url/] },
            use: ['@svgr/webpack'],
          },
        );

        fileLoaderRule.exclude = /\.svg$/i;
      }

      return config;
    },
  };

  return withMDX(nextConfig);
};

export default createConfig;
