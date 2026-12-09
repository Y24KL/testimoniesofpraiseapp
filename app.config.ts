import { ExpoConfig, ConfigContext } from 'expo/config';
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Testimonies of Praise',
  slug: 'testimonies-of-praise',
  version: '2.2.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  // Deep-link and OAuth callback schemes:
  // 1. 'testimoniesofpraise': Canonical app deep-linking scheme.
  // 2. 'com.testimoniesofpraise.app': Default Android OAuth callback scheme for expo-auth-session.
  scheme: ['testimoniesofpraise', 'com.testimoniesofpraise.app'],
  splash: {
    image: './assets/splash.png',
    resizeMode: 'contain',
    backgroundColor: '#0a0a0a',
  },
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.testimoniesofpraise.app',
    buildNumber: '11',
    googleServicesFile: process.env.GOOGLE_SERVICE_INFO_PLIST || './GoogleService-Info.plist',
    // Universal Links for invitations (https://testimoniesofpraiseapp.com/r/{code}). The site must serve
    // /.well-known/apple-app-site-association for the Team ID + bundle id (docs/REFERRAL_SYSTEM.md).
    associatedDomains: ['applinks:testimoniesofpraiseapp.com', 'applinks:www.testimoniesofpraiseapp.com'],
    infoPlist: {
      // Scoped ATS: Allows HTTP for live media streams and web views without blanket exemption
      NSAppTransportSecurity: {
        NSAllowsArbitraryLoadsInWebContent: true,
        NSAllowsArbitraryLoadsForMedia: true,
      },
      // Lets the ADOTOPOC "Resource Center" button check for Chrome before falling back to Safari.
      LSApplicationQueriesSchemes: ['googlechromes', 'googlechrome'],
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#0a0a0a',
    },
    package: 'com.testimoniesofpraise.app',
    versionCode: 202,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON || './google-services.json',
    // Required for expo-notifications foreground banners on Android 13+
    permissions: ['android.permission.POST_NOTIFICATIONS', 'android.permission.VIBRATE'],
    // Verified App Links for invitations (https://testimoniesofpraiseapp.com/r/{code}). Verification needs
    // /.well-known/assetlinks.json with the release key's SHA-256 (docs/REFERRAL_SYSTEM.md); until then
    // Android shows a chooser or opens the website, which offers the code for manual entry.
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [
          { scheme: 'https', host: 'testimoniesofpraiseapp.com', pathPrefix: '/r/' },
          { scheme: 'https', host: 'www.testimoniesofpraiseapp.com', pathPrefix: '/r/' },
        ],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  plugins: [
    // Background audio for TOP Radio / audio testimonies: adds UIBackgroundModes=audio (iOS) and the
    // media-playback foreground service + permissions (Android) that expo-video needs to keep
    // playing with the screen locked and to show notification / lock-screen controls.
    ['expo-video', { supportsBackgroundPlayback: true, supportsPictureInPicture: true }],
    // Smaller Android release builds: R8 code shrinking/obfuscation + removal of unused resources.
    [
      'expo-build-properties',
      {
        android: {
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          // 32-bit and 64-bit ARM in one APK, so every Android phone (including older 32-bit-only ones that
          // installed 1.0.9) can update in place. x86/x86_64 (emulators, a few old tablets) are left out to save size.
          buildArchs: ['armeabi-v7a', 'arm64-v8a'],
        },
      },
    ],
    // The app's typeface (Plus Jakarta Sans, SIL OFL: assets/fonts/OFL.txt), embedded in the build so it never
    // waits on a download. Android gets one font family with real weights, so fontWeight picks the right file.
    [
      'expo-font',
      {
        android: {
          fonts: [
            {
              fontFamily: 'Plus Jakarta Sans',
              fontDefinitions: [
                { path: './assets/fonts/PlusJakartaSans_400Regular.ttf', weight: 400 },
                { path: './assets/fonts/PlusJakartaSans_500Medium.ttf', weight: 500 },
                { path: './assets/fonts/PlusJakartaSans_600SemiBold.ttf', weight: 600 },
                { path: './assets/fonts/PlusJakartaSans_700Bold.ttf', weight: 700 },
                { path: './assets/fonts/PlusJakartaSans_800ExtraBold.ttf', weight: 800 },
              ],
            },
          ],
        },
        ios: {
          fonts: [
            './assets/fonts/PlusJakartaSans_400Regular.ttf',
            './assets/fonts/PlusJakartaSans_500Medium.ttf',
            './assets/fonts/PlusJakartaSans_600SemiBold.ttf',
            './assets/fonts/PlusJakartaSans_700Bold.ttf',
            './assets/fonts/PlusJakartaSans_800ExtraBold.ttf',
          ],
        },
      },
    ],
    // Praxiom voice: the microphone (RECORD_AUDIO / NSMicrophoneUsageDescription) and speech recognition, used only
    // after the person taps the chat's mic button. Answers are read aloud with expo-speech (no permission needed).
    [
      'expo-speech-recognition',
      {
        microphonePermission: 'Testimonies of Praise uses the microphone only when you tap the mic to ask Praxiom a question by voice.',
        speechRecognitionPermission: 'Testimonies of Praise turns your spoken question into text for Praxiom. It listens only after you tap the mic.',
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/notification-icon.png',
        color: '#4B006E',
        sounds: [],
      },
    ],
  ],
  extra: {
    eas: {
      projectId: '8db79173-c7a8-4330-908b-df0bb54235dc',
    },
  },
});
