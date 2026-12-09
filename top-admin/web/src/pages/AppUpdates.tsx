import { useEffect, useState } from 'react';
import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Field, Message } from '../components/Field';
import { Icon } from '../components/Icon';
import { useConfirm, useToast } from '../components/feedback';
import { GlassCard, PageHeader, SectionHeader } from '../components/ui';

/** The app's default download page (the website's /download page, with the LoveWorld AppStore badge). */
const DEFAULT_URL = 'https://testimoniesofpraiseapp.com/#/download';
const VERSION = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;
const MAX_MESSAGE = 300;

const compare = (a: string, b: string) => {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
};

/**
 * System → App Updates. Writes settings/appUpdate, which the app checks when it opens (src/update/ in the app).
 * People on an older version than "Latest" see "Update available"; older than "Minimum" see "Update required".
 * Only app versions 2.3.0 and later have this check.
 */
export function AppUpdates() {
  const toast = useToast();
  const confirm = useConfirm();
  const ref = doc(db, 'settings', 'appUpdate');
  const [loaded, setLoaded] = useState(false);
  const [exists, setExists] = useState(false);
  const [latest, setLatest] = useState('');
  const [minimum, setMinimum] = useState('');
  const [message, setMessage] = useState('');
  const [url, setUrl] = useState(DEFAULT_URL);
  const [busy, setBusy] = useState(false);

  useEffect(
    () =>
      onSnapshot(
        ref,
        (snap) => {
          const d = snap.data() ?? {};
          setExists(snap.exists());
          setLatest(typeof d.latestVersion === 'string' ? d.latestVersion : '');
          setMinimum(typeof d.minVersion === 'string' ? d.minVersion : '');
          setMessage(typeof d.message === 'string' ? d.message : '');
          setUrl(typeof d.downloadUrl === 'string' && d.downloadUrl ? d.downloadUrl : DEFAULT_URL);
          setLoaded(true);
        },
        () => setLoaded(true),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const errors: string[] = [];
  if (!VERSION.test(latest.trim())) errors.push('Latest version must look like 2.4.0.');
  if (minimum.trim() && !VERSION.test(minimum.trim())) errors.push('Minimum version must look like 2.3.0, or be left empty.');
  if (VERSION.test(latest.trim()) && VERSION.test(minimum.trim()) && compare(minimum.trim(), latest.trim()) > 0) errors.push('Minimum version cannot be newer than the latest version.');
  if (message.length > MAX_MESSAGE) errors.push(`Keep the message under ${MAX_MESSAGE} characters.`);
  if (!/^https:\/\/\S{1,490}$/i.test(url.trim())) errors.push('The download link must start with https://');

  const save = async () => {
    if (errors.length) return;
    if (minimum.trim()) {
      const ok = await confirm({
        title: `Require version ${minimum.trim()}?`,
        message: `Anyone on an older version will see a full screen asking them to update and cannot use the app until they install it. Use this only when old versions must stop working.`,
        confirmLabel: 'Require update',
        danger: true,
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      await setDoc(ref, { latestVersion: latest.trim(), minVersion: minimum.trim(), message: message.trim(), downloadUrl: url.trim(), updatedAt: serverTimestamp() });
      toast.ok('Update prompt saved. Phones check when the app opens.');
    } catch (e) {
      toast.err(`Could not save: ${(e as Error).message}`);
    }
    setBusy(false);
  };

  const turnOff = async () => {
    const ok = await confirm({ title: 'Turn off the update prompt?', message: 'Nobody will be asked to update until you set it again.', confirmLabel: 'Turn off' });
    if (!ok) return;
    setBusy(true);
    try {
      await deleteDoc(ref);
      toast.ok('Update prompt turned off.');
    } catch (e) {
      toast.err(`Could not turn it off: ${(e as Error).message}`);
    }
    setBusy(false);
  };

  return (
    <>
      <PageHeader eyebrow="System" title="App Updates" sub="Tell people who installed the APK directly that a new version is out. The app checks this when it opens." />

      <div className="split">
        <GlassCard>
          <SectionHeader icon="smartphone" title="Update prompt" hint={loaded ? (exists ? 'On' : 'Off') : 'Loading…'} />
          <Field label="Latest version" hint="The version of the new APK, e.g. 2.4.0. Older versions see “Update available” and can choose Later.">
            <input type="text" inputMode="decimal" value={latest} onChange={(e) => setLatest(e.target.value)} placeholder="2.4.0" />
          </Field>
          <Field label="Minimum version (optional)" hint="Older versions must update before they can continue. Leave empty unless old versions must stop working.">
            <input type="text" inputMode="decimal" value={minimum} onChange={(e) => setMinimum(e.target.value)} placeholder="Leave empty" />
          </Field>
          <Field label="Message (optional)" hint={`${message.length}/${MAX_MESSAGE}. For example: “Talk to Praxiom by voice, and new written testimonies.”`}>
            <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="What is new in this version" />
          </Field>
          <Field label="Download link" hint="Where “Update now” opens. The website download page shows the APK and the LoveWorld AppStore.">
            <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} />
          </Field>
          {loaded && errors.length && latest ? <Message kind="warn">{errors.join(' ')}</Message> : null}
          <div className="row gap">
            <button type="button" className="btn primary" disabled={!loaded || busy || errors.length > 0} onClick={() => void save()}>
              {busy ? <span className="spin sm" aria-hidden="true" /> : <Icon name="check" size={16} />}Save
            </button>
            {exists ? (
              <button type="button" className="btn ghost" disabled={busy} onClick={() => void turnOff()}>
                Turn off
              </button>
            ) : null}
          </div>
        </GlassCard>

        <GlassCard>
          <SectionHeader icon="info" title="How it works" />
          <ol className="small" style={{ paddingLeft: 18, marginTop: 0, display: 'grid', gap: 8 }}>
            <li>Build and upload the new APK, and make sure the download link serves it.</li>
            <li>Set <b>Latest version</b> to the new APK’s version and save.</li>
            <li>When people open the app, those on an older version see <b>Update available</b> with <b>Update now</b> and <b>Later</b>. Later hides it until you publish a newer version.</li>
            <li>Only if old versions must stop working, set a <b>Minimum version</b>: anyone older sees <b>Update required</b> and cannot continue until they update.</li>
          </ol>
          <Message kind="warn">The prompt is built into version 2.3.0 and later. People on older versions will not see it, so tell them once with a push notification or your usual channels.</Message>
        </GlassCard>
      </div>
    </>
  );
}
