// The post-race calculations live in packages/shared/src/race-result.ts. They are imported by relative
// path, like the other shared modules, so Metro bundles them without a workspace dependency.
export * from '../../../packages/shared/src/race-result';
