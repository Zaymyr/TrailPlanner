/**
 * Session replay options for the mobile PostHog client.
 *
 * Replay depends on the native `posthog-react-native-session-replay` module, which only
 * exists in binaries built after it was added. The same JavaScript bundle also reaches older
 * binaries of the same runtime through OTA, so replay is enabled only when the native module
 * is actually linked: older binaries keep analytics exactly as before and never touch replay.
 *
 * Privacy: every text input, every image and every sandboxed view (WebView maps, web content)
 * is masked; password fields are always masked by the SDK. Android console logs are not
 * captured because they can contain technical identifiers. Screens that render personal values
 * as plain text wrap them in `PostHogMaskView`.
 */
export const SESSION_REPLAY_NATIVE_MODULE = 'PosthogReactNativeSessionReplay';

export type MobileSessionReplayOptions = {
  enableSessionReplay: boolean;
  sessionReplayConfig?: {
    maskAllTextInputs: boolean;
    maskAllImages: boolean;
    maskAllSandboxedViews: boolean;
    captureLog: boolean;
    captureNetworkTelemetry: boolean;
    throttleDelayMs: number;
  };
};

export function isSessionReplayNativeModuleLinked(
  nativeModules: Record<string, unknown> | null | undefined,
) {
  return Boolean(nativeModules && nativeModules[SESSION_REPLAY_NATIVE_MODULE]);
}

export function buildMobileSessionReplayOptions(input: {
  analyticsEnabled: boolean;
  nativeModuleLinked: boolean;
  platform: string;
}): MobileSessionReplayOptions {
  const supportedPlatform = input.platform === 'ios' || input.platform === 'android';

  if (!input.analyticsEnabled || !input.nativeModuleLinked || !supportedPlatform) {
    return { enableSessionReplay: false };
  }

  return {
    enableSessionReplay: true,
    sessionReplayConfig: {
      maskAllTextInputs: true,
      maskAllImages: true,
      maskAllSandboxedViews: true,
      captureLog: false,
      captureNetworkTelemetry: true,
      throttleDelayMs: 1000,
    },
  };
}
