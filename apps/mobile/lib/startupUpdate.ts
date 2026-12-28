/** Longest time a cold start waits for the answer « is there an update? ». */
export const STARTUP_UPDATE_CHECK_BUDGET_MS = 2_500;
/** Download time after which the launch screen offers to open the installed version. */
export const STARTUP_UPDATE_SKIP_DELAY_MS = 5_000;

export type StartupUpdateResolution =
  | 'upToDate'
  /** Downloaded: the app can reload into it. */
  | 'updateReady'
  /** The server asks to go back to the embedded version (seen at check time). */
  | 'rollbackFound'
  /** Same directive, downloaded. */
  | 'rollbackReady'
  /** No answer in time, or the runner chose not to wait: the work goes on in the background. */
  | 'deferred';

type StartupUpdateOptions = {
  check: () => Promise<{ isAvailable: boolean; isRollBackToEmbedded: boolean }>;
  download: () => Promise<{ isNew: boolean; isRollBackToEmbedded: boolean }>;
  onDownloading: () => void;
  /** Resolves when the runner asks to open the app without waiting for the download. */
  skipped: Promise<void>;
  /** Called once the background work of a deferred start ends, with its error if it failed. */
  onBackgroundSettled: (error: unknown | null) => void;
  checkBudgetMs?: number;
};

/**
 * Only the check has a time limit: once an update is found, the screen says so and waits for it,
 * unless the runner skips. An error before the app opens rejects; after it, the result only reaches
 * `onBackgroundSettled`, so a late answer can never reload the app while the runner uses it.
 */
export async function resolveStartupUpdate({
  check,
  download,
  onDownloading,
  skipped,
  onBackgroundSettled,
  checkBudgetMs = STARTUP_UPDATE_CHECK_BUDGET_MS,
}: StartupUpdateOptions): Promise<StartupUpdateResolution> {
  let deferred = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const work = (async (): Promise<StartupUpdateResolution> => {
    const found = await check();
    clearTimeout(timer);
    if (found.isRollBackToEmbedded) {
      // Late, the directive still has to be stored for the next cold start.
      if (deferred) await download();
      return 'rollbackFound';
    }
    if (!found.isAvailable) return 'upToDate';
    if (!deferred) onDownloading();
    const downloaded = await download();
    if (downloaded.isRollBackToEmbedded) return 'rollbackReady';
    return downloaded.isNew ? 'updateReady' : 'upToDate';
  })();

  const openWithoutWaiting = new Promise<StartupUpdateResolution>((resolve) => {
    const defer = () => {
      deferred = true;
      resolve('deferred');
    };
    timer = setTimeout(defer, checkBudgetMs);
    void skipped.then(defer);
  });

  try {
    const resolution = await Promise.race([work, openWithoutWaiting]);
    if (resolution === 'deferred') {
      void work.then(() => onBackgroundSettled(null), onBackgroundSettled);
    }
    return resolution;
  } finally {
    clearTimeout(timer);
  }
}
