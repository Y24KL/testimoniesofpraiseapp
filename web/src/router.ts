import { useEffect, useState } from 'react';

/**
 * Tiny hash router. Every screen has a real URL (`/#/live`, `/#/testimony/abc`) so refresh, the
 * browser back button, bookmarks and shared links work on any static host with no rewrite rules.
 * Older links without the slash (`#live`, `#testimony/abc`, `#radio`) keep working.
 */
export type Route =
  | { name: 'home' }
  | { name: 'testimonies' }
  | { name: 'live' }
  | { name: 'listen' }
  | { name: 'downloads' }
  | { name: 'testimony'; id: string; startAt?: number }
  | { name: 'audio'; id: string }
  | { name: 'written' }
  | { name: 'writtenTestimony'; id: string }
  | { name: 'singers' }
  | { name: 'singer'; id: string }
  | { name: 'choir' }
  | { name: 'choirShowcase' }
  | { name: 'featuredChoir'; id: string }
  | { name: 'choirRequest' }
  | { name: 'choirRequestSent' }
  | { name: 'lyrical' }
  | { name: 'lyricalVideo'; id: string }
  | { name: 'share' }
  | { name: 'sponsor' }
  | { name: 'notifications' }
  | { name: 'messages'; threadId?: string }
  | { name: 'notificationSettings' }
  | { name: 'profile' }
  | { name: 'search' }
  | { name: 'promotions' }
  | { name: 'articles' }
  | { name: 'article'; id: string }
  | { name: 'adotopoc' }
  | { name: 'assistant' }
  | { name: 'feedback' }
  // Profile > Invite Friends (referral programme)
  | { name: 'invite' }
  // signed-out only
  | { name: 'signin' }
  | { name: 'signup' }
  | { name: 'forgot' }
  | { name: 'download' }
  // public invitation landing page (/r/{code}, see src/referral.ts)
  | { name: 'referral'; code: string };

export const TAB_ROUTES = new Set<Route['name']>(['home', 'testimonies', 'live', 'listen', 'assistant', 'downloads']);

const STATIC: Record<string, Route> = {
  '': { name: 'home' },
  home: { name: 'home' },
  testimonies: { name: 'testimonies' },
  live: { name: 'live' },
  listen: { name: 'listen' },
  radio: { name: 'listen' },
  downloads: { name: 'downloads' },
  share: { name: 'share' },
  sponsor: { name: 'sponsor' },
  notifications: { name: 'notifications' },
  messages: { name: 'messages' },
  'settings/notifications': { name: 'notificationSettings' },
  profile: { name: 'profile' },
  search: { name: 'search' },
  promotions: { name: 'promotions' },
  articles: { name: 'articles' },
  written: { name: 'written' },
  adotopoc: { name: 'adotopoc' },
  singers: { name: 'singers' },
  choir: { name: 'choir' },
  'choir/showcase': { name: 'choirShowcase' },
  'choir/request': { name: 'choirRequest' },
  'choir/sent': { name: 'choirRequestSent' },
  lyrical: { name: 'lyrical' },
  assistant: { name: 'assistant' },
  feedback: { name: 'feedback' },
  invite: { name: 'invite' },
  signin: { name: 'signin' },
  signup: { name: 'signup' },
  forgot: { name: 'forgot' },
  download: { name: 'download' },
};

export function parseHash(hash: string): Route {
  const full = decodeURIComponent(hash.replace(/^#\/?/, '').replace(/\/+$/, ''));
  // Links can carry a start time, e.g. #/testimony/abc?t=83 (a moment found by search).
  const [path, query = ''] = full.split('?');
  if (path in STATIC) return STATIC[path];
  const w = path.match(/^written\/([^/?#]+)$/);
  if (w) return { name: 'writtenTestimony', id: w[1] };
  const s = path.match(/^singers\/([^/?#]+)$/);
  if (s) return { name: 'singer', id: s[1] };
  const ly = path.match(/^lyrical\/([^/?#]+)$/);
  if (ly) return { name: 'lyricalVideo', id: ly[1] };
  const c = path.match(/^choir\/([^/?#]+)$/);
  if (c) return { name: 'featuredChoir', id: c[1] };
  const ref = path.match(/^r\/([^/?#]{1,40})$/);
  if (ref) return { name: 'referral', code: ref[1] };
  const msg = path.match(/^messages\/([A-Za-z0-9_-]{1,128})$/);
  if (msg) return { name: 'messages', threadId: msg[1] };
  const m = path.match(/^(testimony|audio|article)\/([^/?#]+)$/);
  if (m) {
    if (m[1] !== 'testimony') return m[1] === 'audio' ? { name: 'audio', id: m[2] } : { name: 'article', id: m[2] };
    const t = Number(new URLSearchParams(query).get('t'));
    return Number.isFinite(t) && t > 0 ? { name: 'testimony', id: m[2], startAt: t } : { name: 'testimony', id: m[2] };
  }
  return { name: 'home' };
}

export function pathFor(route: Route): string {
  switch (route.name) {
    case 'home':
      return '/';
    case 'testimony':
      return `/testimony/${encodeURIComponent(route.id)}${route.startAt ? `?t=${Math.floor(route.startAt)}` : ''}`;
    case 'audio':
      return `/audio/${encodeURIComponent(route.id)}`;
    case 'writtenTestimony':
      return `/written/${encodeURIComponent(route.id)}`;
    case 'singer':
      return `/singers/${encodeURIComponent(route.id)}`;
    case 'featuredChoir':
      return `/choir/${encodeURIComponent(route.id)}`;
    case 'choirShowcase':
      return '/choir/showcase';
    case 'choirRequest':
      return '/choir/request';
    case 'choirRequestSent':
      return '/choir/sent';
    case 'lyricalVideo':
      return `/lyrical/${encodeURIComponent(route.id)}`;
    case 'article':
      return `/article/${encodeURIComponent(route.id)}`;
    case 'notificationSettings':
      return '/settings/notifications';
    case 'referral':
      return `/r/${encodeURIComponent(route.code)}`;
    case 'messages':
      return route.threadId ? `/messages/${encodeURIComponent(route.threadId)}` : '/messages';
    default:
      return `/${route.name}`;
  }
}

// Each in-app navigation stores its depth in history.state, so "back" from a deep link that was
// opened directly goes to Home instead of leaving the site.
const depth = (): number => (window.history.state && typeof window.history.state.topIdx === 'number' ? window.history.state.topIdx : 0);

export function navigate(route: Route, opts: { replace?: boolean } = {}) {
  const target = `#${pathFor(route)}`;
  if (window.location.hash === target || (target === '#/' && !window.location.hash)) return;
  if (opts.replace) window.history.replaceState({ topIdx: depth() }, '', target);
  else window.history.pushState({ topIdx: depth() + 1 }, '', target);
  window.dispatchEvent(new Event('top:navigate'));
  window.scrollTo({ top: 0 });
}

export function goBack(fallback: Route = { name: 'home' }) {
  if (depth() > 0) window.history.back();
  else navigate(fallback, { replace: true });
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    const events = ['hashchange', 'popstate', 'top:navigate'];
    events.forEach((e) => window.addEventListener(e, onChange));
    return () => events.forEach((e) => window.removeEventListener(e, onChange));
  }, []);
  return route;
}
