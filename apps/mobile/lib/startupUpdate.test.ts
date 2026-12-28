import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resolveStartupUpdate, STARTUP_UPDATE_CHECK_BUDGET_MS } from './startupUpdate';

const after = <T>(ms: number, value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));
const failAfter = (ms: number, error: Error) => new Promise<never>((_resolve, reject) => setTimeout(() => reject(error), ms));

const available = { isAvailable: true, isRollBackToEmbedded: false };
const upToDate = { isAvailable: false, isRollBackToEmbedded: false };
const rollback = { isAvailable: false, isRollBackToEmbedded: true };
const downloaded = { isNew: true, isRollBackToEmbedded: false };

describe('resolveStartupUpdate', () => {
  const onDownloading = vi.fn();
  const onBackgroundSettled = vi.fn();
  let skip: () => void;
  const start = (check: () => Promise<typeof available>, download = vi.fn(async () => downloaded)) => ({
    download,
    result: resolveStartupUpdate({ check, download, onDownloading, onBackgroundSettled, skipped: new Promise<void>((resolve) => { skip = resolve; }) }),
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens at once when there is no update', async () => {
    const { download, result } = start(async () => upToDate);
    await expect(result).resolves.toBe('upToDate');
    expect(download).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('announces an update found in time and waits for its whole download', async () => {
    const { result } = start(() => after(500, available), vi.fn(() => after(20_000, downloaded)));
    await vi.advanceTimersByTimeAsync(20_500);
    await expect(result).resolves.toBe('updateReady');
    expect(onDownloading).toHaveBeenCalledTimes(1);
    expect(onBackgroundSettled).not.toHaveBeenCalled();
  });

  it('opens the installed version when the check never answers', async () => {
    const { result } = start(() => new Promise(() => undefined));
    await vi.advanceTimersByTimeAsync(STARTUP_UPDATE_CHECK_BUDGET_MS);
    await expect(result).resolves.toBe('deferred');
    expect(onBackgroundSettled).not.toHaveBeenCalled();
  });

  it('opens the app when the runner skips, then finishes the download in the background', async () => {
    const { result } = start(async () => available, vi.fn(() => after(20_000, downloaded)));
    await vi.advanceTimersByTimeAsync(6_000);
    skip();
    await expect(result).resolves.toBe('deferred');
    expect(onBackgroundSettled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(14_000);
    expect(onBackgroundSettled).toHaveBeenCalledTimes(1);
    expect(onBackgroundSettled).toHaveBeenCalledWith(null);
  });

  it('downloads after a late check without showing the download screen', async () => {
    const { download, result } = start(() => after(4_000, available));
    await vi.advanceTimersByTimeAsync(4_000);
    await expect(result).resolves.toBe('deferred');
    expect(download).toHaveBeenCalledTimes(1);
    expect(onDownloading).not.toHaveBeenCalled();
  });

  it('rejects an error within the budget', async () => {
    const { result } = start(async () => { throw new Error('manifest'); });
    await expect(result).rejects.toThrow('manifest');
    expect(onBackgroundSettled).not.toHaveBeenCalled();
  });

  it('only reports a late error', async () => {
    const error = new Error('network lost');
    const { result } = start(() => failAfter(3_000, error));
    await vi.advanceTimersByTimeAsync(3_000);
    await expect(result).resolves.toBe('deferred');
    expect(onBackgroundSettled).toHaveBeenCalledTimes(1);
    expect(onBackgroundSettled).toHaveBeenCalledWith(error);
  });

  it('returns a rollback within the budget and stores a late one for the next start', async () => {
    const early = start(async () => rollback);
    await expect(early.result).resolves.toBe('rollbackFound');
    expect(early.download).not.toHaveBeenCalled();

    const late = start(() => after(3_000, rollback));
    await vi.advanceTimersByTimeAsync(3_000);
    await expect(late.result).resolves.toBe('deferred');
    expect(late.download).toHaveBeenCalledTimes(1);
  });
});
