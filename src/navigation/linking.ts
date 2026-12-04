import * as Linking from 'expo-linking';
import type { LinkingOptions } from '@react-navigation/native';
import { captureReferralUrl } from '@/referrals/linkCapture';
import type { RootStackParamList } from './types';

/**
 * testimoniesofpraise://testimony/{id}
 * testimoniesofpraise://live
 * testimoniesofpraise://invite                      -> Invite Friends
 * https://testimoniesofpraiseapp.com/r/{code}       -> invitation (Android App Link / iOS Universal Link)
 * testimoniesofpraise://r/{code}                    -> invitation
 *
 * Invitation links are taken out before navigation and saved by the referral service (src/referrals), so
 * they survive being opened while signed out; navigation never sees them. Other links that arrive while
 * signed out are still dropped (the auth screens are shown instead).
 */
export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [
    'testimoniesofpraise://',
    Linking.createURL('/', { scheme: 'testimoniesofpraise' }),
    'https://testimoniesofpraiseapp.com',
    'https://www.testimoniesofpraiseapp.com',
  ],
  async getInitialURL() {
    const url = await Linking.getInitialURL();
    return (await captureReferralUrl(url)) === 'not_referral' ? url : null;
  },
  subscribe(listener) {
    const sub = Linking.addEventListener('url', ({ url }) => {
      void captureReferralUrl(url).then((r) => {
        if (r === 'not_referral') listener(url);
      });
    });
    return () => sub.remove();
  },
  config: {
    screens: {
      Tabs: { screens: { Live: 'live', Listen: 'radio' } },
      TestimonyDetails: 'testimony/:id',
      Adotopoc: 'adotopoc',
      Promotions: 'promotions',
      Articles: 'articles',
      ArticleDetails: 'article/:id',
      AudioTestimony: 'audio/:id',
      WrittenTestimonies: 'written',
      WrittenTestimony: 'written/:id',
      LoveworldSingers: 'singers',
      LoveworldSingerVideo: 'singers/:id',
      ChoirFeature: 'choir',
      ChoirShowcase: 'choir/showcase',
      FeaturedChoir: 'choir/:id',
      LyricalAnalysis: 'lyrical',
      LyricalAnalysisVideo: 'lyrical/:id',
      Feedback: 'feedback',
      Messages: 'messages',
      Conversation: 'messages/:threadId',
      ReferralDashboard: 'invite',
    },
  },
};
