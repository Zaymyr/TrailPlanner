import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const isDevelopment = process.env.APP_VARIANT?.trim() === 'development';
  const runtimeVersion = process.env.EAS_UPDATE_RUNTIME_VERSION?.trim() || '1.1.2';
  const iosLatestBuild = process.env.EXPO_PUBLIC_IOS_LATEST_BUILD?.trim() || '18';
  const iosNativeUpdateUrl =
    process.env.EXPO_PUBLIC_IOS_NATIVE_UPDATE_URL?.trim() ||
    'https://apps.apple.com/app/id6772180071';
  const applicationId = isDevelopment
    ? 'com.paceyourself.app.dev'
    : 'com.paceyourself.app';
  const androidGoogleServicesFile = isDevelopment
    ? process.env.GOOGLE_SERVICES_JSON_DEV?.trim() ??
      process.env.EXPO_ANDROID_GOOGLE_SERVICES_FILE_DEV?.trim()
    : process.env.GOOGLE_SERVICES_JSON?.trim() ??
      process.env.EXPO_ANDROID_GOOGLE_SERVICES_FILE?.trim();
  const iosGoogleServicesFile = isDevelopment
    ? process.env.GOOGLE_SERVICE_INFO_PLIST_DEV?.trim() ??
      process.env.EXPO_IOS_GOOGLE_SERVICES_FILE_DEV?.trim()
    : process.env.GOOGLE_SERVICE_INFO_PLIST?.trim() ??
      process.env.EXPO_IOS_GOOGLE_SERVICES_FILE?.trim();

  return {
    ...config,
    name: isDevelopment ? 'Pace Yourself Dev' : 'Pace Yourself',
    slug: 'pace-yourself-app',
    owner: 'pace-yourself',
    scheme: 'paceyourself',
    version: '1.1.4',
    updates: {
      url: 'https://u.expo.dev/c713a8a0-cd94-4f6e-9468-063c9c20da6c',
    },
    // The light iOS appearance below changes native configuration, so the next iOS
    // binary and Android API 36 binary share the same, new OTA compatibility group.
    runtimeVersion,
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    splash: {
      image: './assets/splash.png',
      backgroundColor: '#f7efe8',
    },
    ios: {
      supportsTablet: false,
      bundleIdentifier: applicationId,
      // TODO(native-links): put the real Apple Team ID in the matching AASA file; never infer it here.
      associatedDomains: ['applinks:pace-yourself.com', 'applinks:www.pace-yourself.com'],
      ...(iosGoogleServicesFile ? { googleServicesFile: iosGoogleServicesFile } : {}),
      usesAppleSignIn: true,
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
        CFBundleAllowMixedLocalizations: true,
        // Languages listed on the App Store; keep aligned with packages/shared/src/locales.ts.
        CFBundleLocalizations: ['fr', 'en'],
        UIBackgroundModes: ['processing'],
      },
    },
    android: {
      runtimeVersion,
      versionCode: 1,
      playStoreUrl: 'https://play.google.com/store/apps/details?id=com.paceyourself.app',
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#f7efe8',
      },
      ...(androidGoogleServicesFile ? { googleServicesFile: androidGoogleServicesFile } : {}),
      package: applicationId,
      // TODO(native-links): put the real signing SHA-256 in assetlinks.json before release.
      intentFilters: [
        {
          action: 'VIEW',
          autoVerify: true,
          category: ['BROWSABLE', 'DEFAULT'],
          data: [
            { scheme: 'https', host: 'pace-yourself.com', pathPrefix: '/courses' },
            { scheme: 'https', host: 'pace-yourself.com', pathPrefix: '/race-planner' },
            { scheme: 'https', host: 'pace-yourself.com', pathPrefix: '/share/plan/' },
            { scheme: 'https', host: 'www.pace-yourself.com', pathPrefix: '/courses' },
            { scheme: 'https', host: 'www.pace-yourself.com', pathPrefix: '/race-planner' },
            { scheme: 'https', host: 'www.pace-yourself.com', pathPrefix: '/share/plan/' },
          ],
        },
      ],
      blockedPermissions: [
        'android.permission.ACCESS_COARSE_LOCATION',
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.ACCESS_BACKGROUND_LOCATION',
        'android.permission.FOREGROUND_SERVICE_LOCATION',
      ],
    },
    plugins: [
      'expo-router',
      'expo-apple-authentication',
      'expo-background-task',
      'expo-localization',
      'expo-secure-store',
      [
        'expo-build-properties',
        {
          android: {
            enableMinifyInReleaseBuilds: true,
            enableShrinkResourcesInReleaseBuilds: true,
          },
        },
      ],
      '@react-native-community/datetimepicker',
      './plugins/withOptionalScreenFeatures',
      [
        'expo-notifications',
        {
          icon: './assets/notification-icon.png',
          color: '#22c55e',
        },
      ],
    ],
    extra: {
      eas: {
        projectId: 'c713a8a0-cd94-4f6e-9468-063c9c20da6c',
      },
      nativeBuildUpdates: {
        ios: {
          latestBuild: iosLatestBuild,
          updateUrl: iosNativeUpdateUrl,
        },
      },
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
      supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    },
  };
};
