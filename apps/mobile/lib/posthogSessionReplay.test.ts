import { describe, expect, it } from 'vitest';

import {
  buildMobileSessionReplayOptions,
  isSessionReplayNativeModuleLinked,
  SESSION_REPLAY_NATIVE_MODULE,
} from './posthogSessionReplay';

describe('isSessionReplayNativeModuleLinked', () => {
  it('detects the linked native replay module', () => {
    expect(isSessionReplayNativeModuleLinked({ [SESSION_REPLAY_NATIVE_MODULE]: {} })).toBe(true);
  });

  it('stays false on binaries built without the module', () => {
    expect(isSessionReplayNativeModuleLinked({})).toBe(false);
    expect(isSessionReplayNativeModuleLinked(undefined)).toBe(false);
    expect(isSessionReplayNativeModuleLinked({ [SESSION_REPLAY_NATIVE_MODULE]: null })).toBe(false);
  });
});

describe('buildMobileSessionReplayOptions', () => {
  it('enables masked replay on a native build that links the module', () => {
    const options = buildMobileSessionReplayOptions({
      analyticsEnabled: true,
      nativeModuleLinked: true,
      platform: 'ios',
    });

    expect(options.enableSessionReplay).toBe(true);
    expect(options.sessionReplayConfig).toMatchObject({
      maskAllTextInputs: true,
      maskAllImages: true,
      maskAllSandboxedViews: true,
      captureLog: false,
    });
  });

  it('keeps replay off for an OTA bundle running on an older binary', () => {
    expect(
      buildMobileSessionReplayOptions({
        analyticsEnabled: true,
        nativeModuleLinked: false,
        platform: 'android',
      }),
    ).toEqual({ enableSessionReplay: false });
  });

  it('keeps replay off when analytics is disabled or the platform is unsupported', () => {
    expect(
      buildMobileSessionReplayOptions({
        analyticsEnabled: false,
        nativeModuleLinked: true,
        platform: 'android',
      }),
    ).toEqual({ enableSessionReplay: false });
    expect(
      buildMobileSessionReplayOptions({
        analyticsEnabled: true,
        nativeModuleLinked: true,
        platform: 'web',
      }),
    ).toEqual({ enableSessionReplay: false });
  });
});
