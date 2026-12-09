import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  Home: undefined;
  Testimonies: undefined;
  Live: undefined;
  Listen: undefined;
  Assistant: undefined;
  Downloads: undefined;
};

export type RootStackParamList = {
  // Auth
  Welcome: undefined;
  EmailAuth: { mode?: 'signin' | 'signup' } | undefined;
  ForgotPassword: undefined;
  VerifyEmail: { email?: string; isNewAccount?: boolean } | undefined;
  // Onboarding
  NotificationPrimer: undefined;
  FirstTimeWelcome: undefined;
  ProfileCompletion: undefined;
  // Main
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  TestimonyDetails: { id: string; startAt?: number };
  ShareTestimony: undefined;
  Sponsor: undefined;
  Notifications: undefined;
  // Private messages from the support team (supportThreads)
  Messages: undefined;
  Conversation: { threadId: string };
  Profile: undefined;
  MyTop: undefined;
  NotificationSettings: undefined;
  Search: undefined;
  Assistant: undefined;
  // Upgrade Features
  Adotopoc: undefined;
  Promotions: undefined;
  Articles: undefined;
  ArticleDetails: { id: string };
  AudioTestimony: { id: string };
  WrittenTestimonies: undefined;
  WrittenTestimony: { id: string };
  // Worship with your LoveWorld Singers
  LoveworldSingers: undefined;
  LoveworldSingerVideo: { id: string };
  // Feature your choir/group on T.O.P
  ChoirFeature: undefined;
  ChoirShowcase: undefined;
  FeaturedChoir: { id: string };
  ChoirRequest: undefined;
  ChoirRequestSent: undefined;
  // Lyrical Analysis
  LyricalAnalysis: undefined;
  LyricalAnalysisVideo: { id: string };
  // Feedback & Suggestions
  Feedback: undefined;
  // Profile > Invite Friends (referral programme)
  ReferralDashboard: undefined;
  PraxiomMemory: undefined;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
