/** True when every listed gear item is ticked (an empty list is never "complete"). */
export function isGearChecklistComplete(allItemKeys: readonly string[], checkedItemKeys: ReadonlySet<string>): boolean {
  return allItemKeys.length > 0 && allItemKeys.every((key) => checkedItemKeys.has(key));
}

const celebratedRaceIds = new Set<string>();

/**
 * One celebration per race and per app session: true the first time it is asked
 * for a race, false afterwards.
 */
export function claimGearCelebration(raceId: string): boolean {
  if (celebratedRaceIds.has(raceId)) return false;
  celebratedRaceIds.add(raceId);
  return true;
}

export function resetGearCelebrationsForTests(): void {
  celebratedRaceIds.clear();
}
