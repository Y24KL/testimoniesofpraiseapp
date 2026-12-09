import React, { useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AudioPlayerProvider } from '@/audio/AudioPlayerContext';
import { AuthProvider, useAuth } from '@/auth/AuthContext';
import { track } from '@/analytics';
import { LoadingPraise } from '@/components/LoadingPraise';
import { colors, fonts } from '@/constants/theme';
import { AppFlagsProvider, useAppFlags } from '@/context/AppFlags';
import { DownloadsProvider } from '@/downloads/DownloadsContext';
import { linking } from '@/navigation/linking';
import { navigationRef } from '@/navigation/ref';
import { AppDrawer } from '@/components/AppDrawer';
import { DrawerProvider } from '@/context/DrawerContext';
import { RootNavigator } from '@/navigation/RootNavigator';
import { usePushLifecycle } from '@/notifications/usePushLifecycle';
import { VoiceoverProvider, useVoiceover } from '@/voiceover/VoiceoverProvider';
import { TutorialOverlay } from '@/voiceover/TutorialOverlay';
import { ReferralCoordinator } from '@/referrals/ReferralCoordinator';
import { UpdatePrompt } from '@/update/UpdatePrompt';

void SplashScreen.preventAutoHideAsync();

// --- FORCES FOREGROUND DROP-DOWN NOTIFICATIONS ---
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    priority: Notifications.AndroidNotificationPriority.HIGH,
  }),
});
// -------------------------------------------------

const font = (fontWeight: '400' | '500' | '700' | '800') => ({ fontFamily: fonts.family, fontWeight });
const theme = {
  ...DarkTheme,
  fonts: { regular: font('400'), medium: font('500'), bold: font('700'), heavy: font('800') },
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.surface,
    primary: colors.accent,
    text: colors.text,
    border: colors.border,
  },
};

function Shell() {
  const { initializing, user, profileChecked } = useAuth();
  const { flagsReady } = useAppFlags();
  const ready = !initializing && flagsReady && profileChecked;
  usePushLifecycle();

  // The welcome line plays once each time the app opens (never again on re-renders).
  const { play: playVoiceover } = useVoiceover();
  const greeted = useRef(false);
  useEffect(() => {
    if (ready && !greeted.current) {
      greeted.current = true;
      playVoiceover('app.open');
    }
  }, [ready, playVoiceover]);

  useEffect(() => {
    // Hand over from the native splash to our animated loader immediately.
    void SplashScreen.hideAsync();
  }, []);

  useEffect(() => {
    if (ready) track('app_open', { signedIn: !!user });
  }, [ready, user]);

  // The referral coordinator runs from the first frame so invitation links are saved even while loading.
  if (!ready) {
    return (
      <>
        <LoadingPraise />
        <ReferralCoordinator ready={false} />
      </>
    );
  }
  return (
    <NavigationContainer ref={navigationRef} theme={theme} linking={linking}>
      <DrawerProvider>
        <RootNavigator />
        <AppDrawer />
        <TutorialOverlay />
        <ReferralCoordinator ready />
      </DrawerProvider>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AuthProvider>
        <AppFlagsProvider>
          <DownloadsProvider>
            <AudioPlayerProvider>
              <VoiceoverProvider>
                <Shell />
                {/* Above everything, signed in or not: tells people who installed the APK directly about new versions. */}
                <UpdatePrompt />
              </VoiceoverProvider>
            </AudioPlayerProvider>
          </DownloadsProvider>
        </AppFlagsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
