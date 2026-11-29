import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIRS = ['app', 'components', 'hooks', 'lib'];
const FORBIDDEN = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)['"](react-native-reanimated|react-native-worklets)(?:\/[^'"]*)?['"]/;

function collect(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) collect(full, out);
    else if (/\.(ts|tsx|js|jsx)$/.test(name) && !/noReanimatedImport\.test\.ts$/.test(name)) out.push(full);
  }
}

describe('Reanimated stays out of the bundle', () => {
  it('no app source imports react-native-reanimated or react-native-worklets', () => {
    const files: string[] = [];
    for (const dir of SOURCE_DIRS) collect(join(appRoot, dir), files);
    expect(files.length).toBeGreaterThan(0);

    const offenders = files
      .filter((file) => FORBIDDEN.test(readFileSync(file, 'utf8')))
      .map((file) => relative(appRoot, file));

    expect(
      offenders,
      'Reanimated cannot be bundled yet. metro.config.js sets disableHierarchicalLookup with ' +
        'nodeModulesPaths = [apps/mobile/node_modules, <root>/node_modules]. The root has semver 6.3.1 ' +
        '(no semver/functions/satisfies) while Reanimated 4.1 needs semver ^7.7.2, installed in ' +
        'react-native-reanimated/node_modules/semver, which Metro does not see. Importing it fails the ' +
        'Metro export ("Unable to resolve module semver/functions/satisfies from ' +
        'react-native-reanimated/scripts/validate-worklets-version.js") and so the OTA publication. ' +
        'Use the built-in Animated API from react-native instead.',
    ).toEqual([]);
  });
});
