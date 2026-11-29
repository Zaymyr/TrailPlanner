import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { DEMO_EVENT_ID, isDemoRaceEventId } from './demoRace';

describe('isDemoRaceEventId', () => {
  it('matches only the fixed Trail TST event id', () => {
    expect(isDemoRaceEventId(DEMO_EVENT_ID)).toBe(true);
    expect(isDemoRaceEventId('7a110000-0000-4000-8000-000000000002')).toBe(false);
    expect(isDemoRaceEventId(null)).toBe(false);
    expect(isDemoRaceEventId(undefined)).toBe(false);
  });

  it('stays aligned with the web constant', () => {
    const webSource = readFileSync(resolve(__dirname, '../../web/lib/demo-race.ts'), 'utf8');
    expect(webSource).toContain(`DEMO_EVENT_ID = "${DEMO_EVENT_ID}"`);
  });
});
