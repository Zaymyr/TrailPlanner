/** Longest time a cold start waits for an update before opening the installed version. */
export const STARTUP_UPDATE_BUDGET_MS = 2_500;

export type StartupUpdateResolution =
  | 'upToDate'
  /** Downloaded in time: the app can reload into it. */
  | 'updateReady'
  /** The server asks to go back to the embedded version (seen at check time). */
  | 'rollbackFound'
  /** Same directive, downloaded. */
  | 'rollbackReady'
  /** Too slow: open the installed version, the download goes on in the background. */
  | 'expired';

type StartupUpdateOptions = {
  check: () => Promise<{ isAvailable: boolean; isRollBackToEmbedded: boolean }>;
  download: () => Promise<{ isNew: boolean; isRollBackToEmbedded: boolean }>;
  onDownloading: () => void;
  /** Called once the background work of an expired start ends, with its error if it failed. */
  onBackgroundSettled: (error: unknown | null) => void;
  budgetMs?: number;
};

/**
 * Check and download share one budget. An error within it rejects; after it, the result only reaches
 * `onBackgroundSettled`, so a late answer can never reload the app while the runner uses it.
 */
export async function resolveStartupUpdate({
  check,
  download,
  onDownloading,
  onBackgroundSettled,
  budgetMs = STARTUP_UPDATE_BUDGET_MS,
}: StartupUpdateOptions): Promise<StartupUpdateResolution> {
  let expired = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const work = (async (): Promise<StartupUpdateResolution> => {
    const found = await check();
    if (found.isRollBackToEmbedded) {
      // Late, the directive still has to be stored for the next cold start.
      if (expired) await download();
      return 'rollbackFound';
    }
    if (!found.isAvailable) return 'upToDate';
    if (!expired) onDownloading();
    const downloaded = await download();
    if (downloaded.isRollBackToEmbedded) return 'rollbackReady';
    return downloaded.isNew ? 'updateReady' : 'upToDate';
  })();

  const budget = new Promise<StartupUpdateResolution>((resolve) => {
    timer = setTimeout(() => {
      expired = true;
      resolve('expired');
    }, budgetMs);
  });

  try {
    const resolution = await Promise.race([work, budget]);
    if (resolution === 'expired') {
      void work.then(() => onBackgroundSettled(null), onBackgroundSettled);
    }
    return resolution;
  } finally {
    clearTimeout(timer);
  }
}
