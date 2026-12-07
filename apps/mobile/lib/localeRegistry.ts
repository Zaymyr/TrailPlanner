// Language registry shared with the web: supported languages, validation of a
// stored choice, phone-language matching and dictionary fallback.
// Source of truth: packages/shared/src/locales.ts. It is imported by relative
// path, like the plan-timeline module: the mobile pre-check rejects the shared
// package name under app/ and lib/.
export * from '../../../packages/shared/src/locales';
