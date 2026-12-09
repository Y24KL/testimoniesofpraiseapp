import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, configured, db } from './firebase';
import type { Route } from './types';
import { Layout } from './components/Layout';
import { FeedbackProvider } from './components/feedback';
import { Icon } from './components/Icon';
import { PendingCountsProvider } from './hooks/usePendingCounts';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Testimonies } from './pages/Testimonies';
import { TestimonyEditor } from './pages/TestimonyEditor';
import { Live } from './pages/Live';
import { Submissions } from './pages/Submissions';
import { Announcements } from './pages/Announcements';
import { Sponsorships } from './pages/Sponsorships';
import { DataSettings } from './pages/DataSettings';
import { AppUpdates } from './pages/AppUpdates';
import { Referrals } from './pages/Referrals';
import { Promotions } from './pages/Promotions';
import { Articles } from './pages/Articles';
import { ArticleEditor } from './pages/ArticleEditor';
import { Radio } from './pages/Radio';
import { AdotopocConfig } from './pages/AdotopocConfig';
import { MediaManager } from './pages/MediaManager';
import { Comments } from './pages/Comments';
import { WrittenTestimonies } from './pages/WrittenTestimonies';
import { WrittenTestimonyEditor } from './pages/WrittenTestimonyEditor';
import { LoveworldSingers } from './pages/LoveworldSingers';
import { FeaturedChoirs } from './pages/FeaturedChoirs';
import { ChoirRequests } from './pages/ChoirRequests';
import { LyricalAnalysis } from './pages/LyricalAnalysis';
import { UserFeedback } from './pages/UserFeedback';
import { NotificationCentre } from './pages/NotificationCentre';
import { UserCommunication } from './pages/UserCommunication';
import { Editorial } from './pages/Editorial';
import { Reports } from './pages/Reports';

type Gate = { state: 'loading' } | { state: 'out' } | { state: 'denied'; user: User } | { state: 'admin'; user: User };

export default function App() {
  const [gate, setGate] = useState<Gate>({ state: 'loading' });
  const [route, setRoute] = useState<Route>({ name: 'dashboard' });

  useEffect(() => {
    if (!configured) return;
    return onAuthStateChanged(auth, async (user) => {
      if (!user) return setGate({ state: 'out' });
      setGate({ state: 'loading' });
      try {
        // Admins are the users that have a document at admins/{uid}
        const snap = await getDoc(doc(db, 'admins', user.uid));
        setGate(snap.exists() ? { state: 'admin', user } : { state: 'denied', user });
      } catch {
        setGate({ state: 'denied', user });
      }
    });
  }, []);

  if (!configured) {
    return (
      <div className="auth-screen">
        <div className="card system-card">
          <div className="state-ic warn"><Icon name="alert" size={22} /></div>
          <h2>Firebase isn’t configured</h2>
          <p className="muted">Copy <code>.env.example</code> to <code>.env</code>, fill in the Firebase web config, then run <code>npm run dev</code> again.</p>
        </div>
      </div>
    );
  }
  if (gate.state === 'loading') {
    return (
      <div className="auth-screen">
        <div className="loader" role="status" aria-live="polite">
          <img src="/logo.png" alt="" />
          <span className="spin" aria-hidden="true" />
          <span className="small">Opening the Admin Control Centre…</span>
        </div>
      </div>
    );
  }
  if (gate.state === 'out') return <Login />;
  if (gate.state === 'denied') {
    return (
      <div className="auth-screen">
        <div className="card system-card">
          <div className="state-ic bad"><Icon name="lock" size={22} /></div>
          <h2>Not authorised</h2>
          <p className="muted">{gate.user.email} is signed in but isn’t an admin. Ask an existing admin to add your user ID to the admins list:</p>
          <p><code className="wrap-anywhere">{gate.user.uid}</code></p>
          <button className="btn ghost" onClick={() => void signOut(auth)}><Icon name="logOut" size={16} />Sign out</button>
        </div>
      </div>
    );
  }

  return (
    <FeedbackProvider>
    <PendingCountsProvider>
    <Layout route={route} go={setRoute}>
      {route.name === 'dashboard' && <Dashboard go={setRoute} />}
      {route.name === 'testimonies' && <Testimonies go={setRoute} />}
      {route.name === 'editor' && <TestimonyEditor key={route.id ?? 'new'} id={route.id} prefill={route.prefill} go={setRoute} />}
      {route.name === 'live' && <Live />}
      {route.name === 'radio' && <Radio />}
      {route.name === 'articles' && <Articles go={setRoute} />}
      {route.name === 'articleEditor' && <ArticleEditor id={route.id} go={setRoute} />}
      {route.name === 'promotions' && <Promotions />}
      {route.name === 'adotopoc' && <AdotopocConfig />}
      {route.name === 'media' && <MediaManager />}
      {route.name === 'submissions' && <Submissions go={setRoute} />}
      {route.name === 'comments' && <Comments go={setRoute} />}
      {route.name === 'written' && <WrittenTestimonies go={setRoute} />}
      {route.name === 'writtenEditor' && <WrittenTestimonyEditor key={route.id ?? 'new'} id={route.id} prefill={route.prefill} go={setRoute} />}
      {route.name === 'singers' && <LoveworldSingers />}
      {route.name === 'featuredChoirs' && <FeaturedChoirs />}
      {route.name === 'choirRequests' && <ChoirRequests go={setRoute} />}
      {route.name === 'lyrical' && <LyricalAnalysis />}
      {route.name === 'userFeedback' && <UserFeedback />}
      {route.name === 'announcements' && <Announcements />}
      {route.name === 'notifications' && <NotificationCentre />}
      {route.name === 'messages' && <UserCommunication key={route.threadId ?? route.uid ?? 'all'} threadId={route.threadId} uid={route.uid} go={setRoute} />}
      {route.name === 'editorial' && <Editorial />}
      {route.name === 'reports' && <Reports />}
      {route.name === 'sponsorships' && <Sponsorships />}
      {route.name === 'referrals' && <Referrals />}
      {route.name === 'appUpdates' && <AppUpdates />}
      {route.name === 'data' && <DataSettings />}
    </Layout>
    </PendingCountsProvider>
    </FeedbackProvider>
  );
}
