import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '@/auth/AuthContext';
import { colors } from '@/constants/theme';
import { useAppFlags } from '@/context/AppFlags';
import { EmailAuthScreen } from '@/screens/EmailAuthScreen';
import { ForgotPasswordScreen } from '@/screens/ForgotPasswordScreen';
import { VerifyEmailScreen } from '@/screens/VerifyEmailScreen';
import { NotificationPrimerScreen } from '@/screens/NotificationPrimerScreen';
import { FirstTimeWelcomeScreen } from '@/screens/FirstTimeWelcomeScreen';
import { ProfileCompletionScreen } from '@/screens/ProfileCompletionScreen';
import { NotificationSettingsScreen } from '@/screens/NotificationSettingsScreen';
import { NotificationsScreen } from '@/screens/NotificationsScreen';
import { MessagesScreen } from '@/screens/MessagesScreen';
import { ConversationScreen } from '@/screens/ConversationScreen';
import { ProfileScreen } from '@/screens/ProfileScreen';
import { MyTopScreen } from '@/screens/MyTopScreen';
import { SearchScreen } from '@/screens/SearchScreen';
import { AssistantScreen } from '@/screens/AssistantScreen';
import { ShareTestimonyScreen } from '@/screens/ShareTestimonyScreen';
import { SponsorScreen } from '@/screens/SponsorScreen';
import { TestimonyDetailsScreen } from '@/screens/TestimonyDetailsScreen';
import { WelcomeScreen } from '@/screens/WelcomeScreen';
import { AdotopocScreen } from '@/screens/AdotopocScreen';
import { PromotionsScreen } from '@/screens/PromotionsScreen';
import { ArticlesScreen } from '@/screens/ArticlesScreen';
import { ArticleDetailsScreen } from '@/screens/ArticleDetailsScreen';
import { AudioTestimonyScreen } from '@/screens/AudioTestimonyScreen';
import { WrittenTestimoniesScreen } from '@/screens/WrittenTestimoniesScreen';
import { WrittenTestimonyScreen } from '@/screens/WrittenTestimonyScreen';
import { LoveworldSingersScreen } from '@/screens/LoveworldSingersScreen';
import { LoveworldSingerVideoScreen } from '@/screens/LoveworldSingerVideoScreen';
import { ChoirFeatureScreen } from '@/screens/ChoirFeatureScreen';
import { FeaturedChoirsScreen } from '@/screens/FeaturedChoirsScreen';
import { FeaturedChoirScreen } from '@/screens/FeaturedChoirScreen';
import { ChoirRequestScreen } from '@/screens/ChoirRequestScreen';
import { ChoirRequestSentScreen } from '@/screens/ChoirRequestSentScreen';
import { LyricalAnalysisScreen } from '@/screens/LyricalAnalysisScreen';
import { LyricalAnalysisVideoScreen } from '@/screens/LyricalAnalysisVideoScreen';
import { FeedbackScreen } from '@/screens/FeedbackScreen';
import { ReferralDashboardScreen } from '@/screens/ReferralDashboardScreen';
import { PraxiomMemoryScreen } from '@/screens/PraxiomMemoryScreen';
import { TabNavigator } from './TabNavigator';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { user, isSessionVerified, isNewAccount, needsProfile } = useAuth();
  const { primerSeen } = useAppFlags();

  const pendingWelcome = Boolean(user && isSessionVerified && isNewAccount);

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      {!user ? (
        <Stack.Group>
          <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ animation: 'fade' }} />
          <Stack.Screen name="EmailAuth" component={EmailAuthScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        </Stack.Group>
      ) : !isSessionVerified ? (
        <Stack.Screen
          name="VerifyEmail"
          component={VerifyEmailScreen}
          options={{ animation: 'fade' }}
        />
      ) : needsProfile ? (
        <Stack.Screen
          name="ProfileCompletion"
          component={ProfileCompletionScreen}
          options={{ animation: 'fade' }}
        />
      ) : pendingWelcome ? (
        <Stack.Screen
          name="FirstTimeWelcome"
          component={FirstTimeWelcomeScreen}
          options={{ animation: 'fade' }}
        />
      ) : !primerSeen ? (
        <Stack.Screen
          name="NotificationPrimer"
          component={NotificationPrimerScreen}
          options={{ animation: 'fade' }}
        />
      ) : (
        <Stack.Group>
          <Stack.Screen name="Tabs" component={TabNavigator} options={{ animation: 'fade' }} />
          <Stack.Screen name="TestimonyDetails" component={TestimonyDetailsScreen} />
          <Stack.Screen
            name="ShareTestimony"
            component={ShareTestimonyScreen}
            options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
          />
          <Stack.Screen
            name="Sponsor"
            component={SponsorScreen}
            options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
          />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
          <Stack.Screen name="Messages" component={MessagesScreen} />
          <Stack.Screen name="Conversation" component={ConversationScreen} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
          <Stack.Screen name="MyTop" component={MyTopScreen} />
          <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
          <Stack.Screen name="Search" component={SearchScreen} options={{ animation: 'fade' }} />
          <Stack.Screen name="Assistant" component={AssistantScreen} />
          <Stack.Screen name="Adotopoc" component={AdotopocScreen} />
          <Stack.Screen name="Promotions" component={PromotionsScreen} />
          <Stack.Screen name="Articles" component={ArticlesScreen} />
          <Stack.Screen name="ArticleDetails" component={ArticleDetailsScreen} />
          <Stack.Screen name="AudioTestimony" component={AudioTestimonyScreen} />
          <Stack.Screen name="WrittenTestimonies" component={WrittenTestimoniesScreen} />
          <Stack.Screen name="WrittenTestimony" component={WrittenTestimonyScreen} />
          <Stack.Screen name="LoveworldSingers" component={LoveworldSingersScreen} />
          <Stack.Screen name="LoveworldSingerVideo" component={LoveworldSingerVideoScreen} />
          <Stack.Screen name="ChoirFeature" component={ChoirFeatureScreen} />
          <Stack.Screen name="ChoirShowcase" component={FeaturedChoirsScreen} />
          <Stack.Screen name="FeaturedChoir" component={FeaturedChoirScreen} />
          <Stack.Screen name="ChoirRequest" component={ChoirRequestScreen} />
          <Stack.Screen name="LyricalAnalysis" component={LyricalAnalysisScreen} />
          <Stack.Screen name="LyricalAnalysisVideo" component={LyricalAnalysisVideoScreen} />
          <Stack.Screen name="ChoirRequestSent" component={ChoirRequestSentScreen} options={{ gestureEnabled: false }} />
          <Stack.Screen name="Feedback" component={FeedbackScreen} />
          <Stack.Screen name="ReferralDashboard" component={ReferralDashboardScreen} />
          <Stack.Screen name="PraxiomMemory" component={PraxiomMemoryScreen} />
        </Stack.Group>
      )}
    </Stack.Navigator>
  );
}
