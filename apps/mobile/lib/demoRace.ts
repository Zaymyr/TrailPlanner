/**
 * Trail TST, the fixed demonstration event (printed brochure and business card
 * QR codes, in-app search). Copy of `DEMO_EVENT_ID` in `apps/web/lib/demo-race.ts`:
 * the mobile app does not import from the web workspace, so keep both in sync.
 */
export const DEMO_EVENT_ID = '7a110000-0000-4000-8000-000000000001';

/** True for the Trail TST demonstration event, which the catalog labels as a demo. */
export function isDemoRaceEventId(eventId: string | null | undefined): boolean {
  return eventId === DEMO_EVENT_ID;
}
