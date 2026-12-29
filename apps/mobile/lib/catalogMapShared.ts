// The catalogue radii, map framing and grouping live in packages/shared/src/catalog-map.ts so the web
// and the app find the same races. They are imported by relative path: the Mobile Pre-Check workflow
// rejects the package name here.
export * from '../../../packages/shared/src/catalog-map';
export { calculateDistanceKm } from '../../../packages/shared/src/geo-distance';
