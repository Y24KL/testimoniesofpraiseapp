import { useCallback, useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { useToast } from '../components/feedback';
import { EmptyState, ErrorState, FilterTabs, GlassCard, LoadingList, PageHeader, SectionHeader, StatCard, StatusBadge, type Metric } from '../components/ui';
import {
  BADGE_ICONS,
  downloadCsv,
  fetchAllReferrals,
  loadAuditLog,
  referralAdmin,
  referralsCsv,
  type AuditEntry,
  type BadgeDef,
  type Cursor,
  type ListFilter,
  type Metrics,
  type ReferralRow,
} from '../referrals';

/**
 * Growth > Referrals. Reads come from the Worker's admin endpoints (and the audit log through the Firestore
 * rules); every change goes through the Worker, which re-checks that the caller is an admin, validates it and
 * records it in referralAuditLog with the reason given here. Nothing on this page writes Firestore directly.
 */
type Tab = 'overview' | 'records' | 'top' | 'controls' | 'audit';
const when = (ms: number | null) => (ms ? new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const SOURCE_LABEL: Record<string, string> = { deep_link: 'Invitation link', manual_code: 'Code entered' };

export function Referrals() {
  const [tab, setTab] = useState<Tab>('overview');
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [metricsErr, setMetricsErr] = useState('');
  const [reasonAsk, setReasonAsk] = useState<null | { title: string; detail: string; confirm: string; danger?: boolean; run: (reason: string) => Promise<void> }>(null);

  const loadMetrics = useCallback(async () => {
    setMetricsErr('');
    try {
      setMetrics(await referralAdmin.metrics(30));
    } catch (e) {
      setMetricsErr((e as Error).message);
    }
  }, []);
  useEffect(() => void loadMetrics(), [loadMetrics]);

  const metric = (v: number | undefined): Metric => (metricsErr ? { state: 'error', message: metricsErr } : v === undefined ? { state: 'loading' } : { state: 'ready', value: v });

  return (
    <>
      <PageHeader
        eyebrow="Growth"
        title="Referrals"
        sub="Members invite friends with a permanent code. New, verified accounts are attributed to them and earn recognition badges. There are no cash rewards or points."
        actions={
          <>
            {metrics ? <StatusBadge kind={metrics.program.enabled ? 'ok' : 'warn'}>{metrics.program.enabled ? 'Programme on' : 'Programme paused'}</StatusBadge> : null}
            <button type="button" className="btn ghost" onClick={() => void loadMetrics()}><Icon name="refresh" size={16} />Refresh</button>
          </>
        }
      />
      <div className="toolbar">
        <FilterTabs
          label="Referral sections"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'overview', label: 'Overview' },
            { id: 'records', label: 'Referral records' },
            { id: 'top', label: 'Top referrers' },
            { id: 'controls', label: 'Controls' },
            { id: 'audit', label: 'Audit history' },
          ]}
        />
      </div>

      {tab === 'overview' ? (
        <>
          <div className="stat-grid">
            <StatCard icon="userPlus" label="Successful referrals" metric={metric(metrics?.totals.totalReferrals)} note="New accounts attributed" gold />
            <StatCard icon="users" label="Active referring members" metric={metric(metrics?.totals.activeReferrers)} note="With at least one referral" />
            <StatCard icon="star" label="Badges awarded" metric={metric(metrics?.totals.badgesAwarded)} note="Across all members" />
            <StatCard icon="link" label="Codes issued" metric={metric(metrics?.totals.codesIssued)} note="Members who opened Invite Friends" />
          </div>
          <GlassCard>
            <SectionHeader icon="trendingUp" title="Referrals per day" hint={metrics ? `Last ${metrics.trend.days} days (UTC)${metrics.trend.truncated ? ' · showing the first 5,000 referrals only' : ''}` : undefined} />
            {metricsErr ? <ErrorState title="Couldn’t load referral metrics" message={metricsErr} onRetry={() => void loadMetrics()} /> : !metrics ? <LoadingList rows={2} /> : <Trend points={metrics.trend.points} />}
          </GlassCard>
          {metrics ? (
            <GlassCard>
              <SectionHeader icon="sparkles" title="Programme" />
              <dl className="kv">
                <dt>Status</dt><dd>{metrics.program.enabled ? 'On: new codes and claims are accepted' : 'Paused: no new codes or claims'}</dd>
                <dt>Eligibility window</dt><dd>{metrics.program.eligibilityDays} days after the new account is created</dd>
                <dt>Badges</dt><dd>{metrics.program.badges.map((b) => `${b.name} (${b.threshold})`).join(' · ')}</dd>
              </dl>
            </GlassCard>
          ) : null}
        </>
      ) : null}

      {tab === 'records' ? <Records /> : null}
      {tab === 'top' ? <TopReferrers metrics={metrics} error={metricsErr} onRetry={() => void loadMetrics()} askReason={setReasonAsk} reload={loadMetrics} /> : null}
      {tab === 'controls' ? <Controls metrics={metrics} askReason={setReasonAsk} reload={loadMetrics} /> : null}
      {tab === 'audit' ? <Audit /> : null}

      {reasonAsk ? <ReasonDialog {...reasonAsk} onClose={() => setReasonAsk(null)} /> : null}
    </>
  );
}

function Trend({ points }: { points: { day: string; count: number }[] }) {
  const max = Math.max(1, ...points.map((p) => p.count));
  const total = points.reduce((n, p) => n + p.count, 0);
  if (total === 0) return <EmptyState icon="trendingUp" title="No referrals in this period">Referrals appear here as invited members join.</EmptyState>;
  return (
    <div>
      <div className="trend" role="img" aria-label={`${total} referrals in ${points.length} days`}>
        {points.map((p) => (
          <div key={p.day} className="trend-col" title={`${p.day}: ${p.count}`}>
            <span className="trend-bar" style={{ height: `${Math.max(p.count ? 6 : 0, (p.count / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="trend-axis small muted">
        <span>{points[0]?.day}</span>
        <span>{total.toLocaleString()} in total</span>
        <span>{points.at(-1)?.day}</span>
      </div>
    </div>
  );
}

type FilterField = 'referrerUid' | 'referredUid' | 'referralCode' | 'attributionSource';
const FIELD_LABEL: Record<FilterField, string> = { referrerUid: 'Referrer UID', referredUid: 'New member UID', referralCode: 'Referral code', attributionSource: 'Attribution source' };

function Records() {
  const toast = useToast();
  const [field, setField] = useState<FilterField>('referrerUid');
  const [value, setValue] = useState('');
  const [applied, setApplied] = useState<ListFilter>({});
  const [rows, setRows] = useState<ReferralRow[] | null>(null);
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async (filter: ListFilter, after: Cursor | null) => {
    setBusy(true);
    setErr('');
    try {
      const page = await referralAdmin.list(filter, after, 50);
      setRows((cur) => (after ? [...(cur ?? []), ...page.rows] : page.rows));
      setCursor(page.nextCursor);
    } catch (e) {
      setErr((e as Error).message);
      if (!after) setRows([]);
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => void load({}, null), [load]);

  const search = () => {
    const v = value.trim();
    const filter: ListFilter = v ? { [field]: v } : {};
    setApplied(filter);
    void load(filter, null);
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const { rows: all, capped } = await fetchAllReferrals(applied);
      downloadCsv(referralsCsv(all), `top-referrals-${new Date().toISOString().slice(0, 10)}.csv`);
      toast.ok(`Exported ${all.length.toLocaleString()} referral records${capped ? ' (first 10,000)' : ''}.`);
    } catch (e) {
      toast.err(`Export failed: ${(e as Error).message}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <GlassCard className="table-card">
      <div style={{ padding: '20px 24px 0' }}>
        <SectionHeader
          icon="layers"
          title="Referral records"
          hint="Newest first. Search one field at a time."
          actions={<button type="button" className="btn ghost small" disabled={exporting || !rows?.length} onClick={() => void exportCsv()}><Icon name="download" size={14} />{exporting ? 'Exporting…' : 'Export CSV'}</button>}
        />
        <form className="toolbar" onSubmit={(e) => { e.preventDefault(); search(); }}>
          <select value={field} onChange={(e) => { setField(e.target.value as FilterField); setValue(''); }} aria-label="Search field" style={{ width: 'auto' }}>
            {(Object.keys(FIELD_LABEL) as FilterField[]).map((f) => <option key={f} value={f}>{FIELD_LABEL[f]}</option>)}
          </select>
          {field === 'attributionSource' ? (
            <select value={value} onChange={(e) => setValue(e.target.value)} aria-label="Attribution source" style={{ width: 'auto' }}>
              <option value="">Any</option>
              <option value="deep_link">Invitation link</option>
              <option value="manual_code">Code entered</option>
            </select>
          ) : (
            <div className="input-with-icon grow">
              <Icon name="search" size={16} />
              <input type="search" value={value} onChange={(e) => setValue(e.target.value)} placeholder={field === 'referralCode' ? 'TOP-7K9M2QX' : 'User ID'} aria-label={FIELD_LABEL[field]} />
            </div>
          )}
          <button type="submit" className="btn primary small" disabled={busy}><Icon name="search" size={14} />Search</button>
          {Object.keys(applied).length ? <button type="button" className="btn ghost small" onClick={() => { setValue(''); setApplied({}); void load({}, null); }}><Icon name="x" size={14} />Clear</button> : null}
        </form>
      </div>
      {err ? <div style={{ padding: '0 24px' }}><ErrorState title="Couldn’t load referrals" message={err} onRetry={() => void load(applied, null)} /></div> : null}
      {rows === null ? (
        <div style={{ padding: 20 }}><LoadingList rows={4} /></div>
      ) : rows.length === 0 && !err ? (
        <EmptyState icon="userPlus" title={Object.keys(applied).length ? 'No referrals match' : 'No referrals yet'}>{Object.keys(applied).length ? 'Check the value, or search another field.' : 'Records appear when invited members qualify.'}</EmptyState>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Referrer UID</th><th>New member UID</th><th>Code</th><th>Source</th><th>Qualified</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><code className="wrap-anywhere">{r.referrerUid}</code></td>
                  <td><code className="wrap-anywhere">{r.referredUid}</code></td>
                  <td className="nowrap"><code>{r.referralCode}</code></td>
                  <td className="small">{SOURCE_LABEL[r.attributionSource] ?? r.attributionSource}</td>
                  <td className="small muted nowrap">{when(r.qualifiedAt)}</td>
                  <td><StatusBadge kind="ok">{r.status}</StatusBadge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {cursor ? <div className="load-more"><button type="button" className="btn ghost" disabled={busy} onClick={() => void load(applied, cursor)}>{busy ? 'Loading…' : 'Load 50 more'}</button></div> : null}
    </GlassCard>
  );
}

type AskReason = (ask: { title: string; detail: string; confirm: string; danger?: boolean; run: (reason: string) => Promise<void> }) => void;

function TopReferrers({ metrics, error, onRetry, askReason, reload }: { metrics: Metrics | null; error: string; onRetry: () => void; askReason: AskReason; reload: () => Promise<void> }) {
  const toast = useToast();
  const act = (code: string, action: 'deactivate' | 'reactivate' | 'reissue') =>
    askReason({
      title: action === 'deactivate' ? `Deactivate ${code}?` : action === 'reactivate' ? `Reactivate ${code}?` : `Reissue ${code}?`,
      detail:
        action === 'deactivate'
          ? 'The code stops working at once. Referrals already counted stay counted.'
          : action === 'reactivate'
            ? 'The code works again for new members.'
            : 'The member gets a new code; this one stops working. Their count and badges are kept.',
      confirm: action === 'deactivate' ? 'Deactivate code' : action === 'reactivate' ? 'Reactivate code' : 'Issue new code',
      danger: action !== 'reactivate',
      run: async (reason) => {
        const out = await referralAdmin.manageCode(code, action, reason);
        toast.ok(out.replacedBy ? `New code ${out.replacedBy} issued.` : out.changed ? 'Code updated.' : 'No change was needed.');
        await reload();
      },
    });

  if (error) return <ErrorState title="Couldn’t load top referrers" message={error} onRetry={onRetry} />;
  if (!metrics) return <GlassCard><LoadingList rows={4} /></GlassCard>;
  return (
    <GlassCard className="table-card">
      <div style={{ padding: '20px 24px 0' }}><SectionHeader icon="star" title="Top referrers" hint="Ranked by successful referrals (top 25)." /></div>
      {metrics.topReferrers.length === 0 ? (
        <EmptyState icon="users" title="No referrers yet">Members appear here after their first successful referral.</EmptyState>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>#</th><th>Member UID</th><th>Code</th><th>Referrals</th><th>Badges</th><th>Status</th><th aria-label="Actions"></th></tr></thead>
            <tbody>
              {metrics.topReferrers.map((r, i) => (
                <tr key={r.uid}>
                  <td><span className="rank-no">{i + 1}</span></td>
                  <td><code className="wrap-anywhere">{r.uid}</code></td>
                  <td className="nowrap"><code>{r.referralCode}</code></td>
                  <td className="tabular"><b>{r.successfulReferrals.toLocaleString()}</b></td>
                  <td className="tabular">{r.badgesEarned}</td>
                  <td><StatusBadge kind={r.status === 'active' ? 'ok' : 'bad'}>{r.status}</StatusBadge></td>
                  <td>
                    <div className="row-actions">
                      {r.status === 'active' ? (
                        <button type="button" className="btn small ghost" onClick={() => act(r.referralCode, 'deactivate')}><Icon name="lock" size={14} />Deactivate</button>
                      ) : (
                        <button type="button" className="btn small success" onClick={() => act(r.referralCode, 'reactivate')}><Icon name="check" size={14} />Reactivate</button>
                      )}
                      <button type="button" className="btn small ghost" onClick={() => act(r.referralCode, 'reissue')}><Icon name="refresh" size={14} />Reissue</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </GlassCard>
  );
}

function Controls({ metrics, askReason, reload }: { metrics: Metrics | null; askReason: AskReason; reload: () => Promise<void> }) {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [days, setDays] = useState<number | null>(null);
  const [badges, setBadges] = useState<BadgeDef[] | null>(null);
  useEffect(() => {
    if (!metrics) return;
    setDays(metrics.program.eligibilityDays);
    setBadges(metrics.program.badges.map((b) => ({ ...b })));
  }, [metrics]);
  if (!metrics || !badges || days === null) return <GlassCard><LoadingList rows={4} /></GlassCard>;
  const program = metrics.program;

  const toggle = () =>
    askReason({
      title: program.enabled ? 'Pause the referral programme?' : 'Resume the referral programme?',
      detail: program.enabled ? 'New codes and claims are refused while paused. Existing codes, counts and badges are kept.' : 'Members can share codes and new accounts can claim them again.',
      confirm: program.enabled ? 'Pause programme' : 'Resume programme',
      danger: program.enabled,
      run: async (reason) => {
        await referralAdmin.manageProgram({ enabled: !program.enabled, reason });
        toast.ok(program.enabled ? 'Programme paused.' : 'Programme resumed.');
        await reload();
      },
    });

  const saveSettings = () =>
    askReason({
      title: 'Save programme settings?',
      detail: 'New thresholds apply from the next successful referral. Badges already awarded are never removed or awarded twice.',
      confirm: 'Save settings',
      run: async (reason) => {
        const out = await referralAdmin.manageProgram({ eligibilityDays: days, badges, reason });
        toast.ok(out.changed.length ? `Saved: ${out.changed.join(', ')}.` : 'Nothing changed.');
        await reload();
      },
    });

  const manage = (action: 'deactivate' | 'reactivate' | 'reissue') => {
    const c = code.trim().toUpperCase();
    if (!c) return toast.err('Enter a code first.');
    askReason({
      title: `${action === 'deactivate' ? 'Deactivate' : action === 'reactivate' ? 'Reactivate' : 'Reissue'} ${c}?`,
      detail: action === 'deactivate' ? 'The code stops working at once. Referrals already counted stay counted.' : action === 'reactivate' ? 'The code works again for new members.' : 'The member gets a new code and this one stops working. Count and badges are kept.',
      confirm: action === 'deactivate' ? 'Deactivate code' : action === 'reactivate' ? 'Reactivate code' : 'Issue new code',
      danger: action !== 'reactivate',
      run: async (reason) => {
        const out = await referralAdmin.manageCode(c, action, reason);
        toast.ok(out.replacedBy ? `New code ${out.replacedBy} issued.` : out.changed ? 'Code updated.' : 'No change was needed.');
        await reload();
      },
    });
  };

  const patch = (i: number, p: Partial<BadgeDef>) => setBadges(badges.map((b, k) => (k === i ? { ...b, ...p } : b)));

  return (
    <>
      <div className="split">
        <GlassCard className={program.enabled ? '' : 'danger-zone'}>
          <SectionHeader icon={program.enabled ? 'zap' : 'alert'} title="Programme availability" />
          <p className="small muted" style={{ marginTop: 0 }}>{program.enabled ? 'The programme is on: members can get codes and new accounts can claim them.' : 'The programme is paused: no new codes or claims. Existing data is kept.'}</p>
          <button type="button" className={`btn ${program.enabled ? 'danger' : 'success'}`} onClick={toggle}><Icon name={program.enabled ? 'x' : 'check'} size={16} />{program.enabled ? 'Pause programme' : 'Resume programme'}</button>
        </GlassCard>
        <GlassCard>
          <SectionHeader icon="lock" title="Manage a referral code" hint="Deactivate a compromised code, turn it back on, or give the member a new one." />
          <div className="input-row" style={{ marginBottom: 12 }}>
            <input type="text" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="TOP-7K9M2QX" aria-label="Referral code" />
          </div>
          <div className="row">
            <button type="button" className="btn small danger" onClick={() => manage('deactivate')}><Icon name="lock" size={14} />Deactivate</button>
            <button type="button" className="btn small success" onClick={() => manage('reactivate')}><Icon name="check" size={14} />Reactivate</button>
            <button type="button" className="btn small ghost" onClick={() => manage('reissue')}><Icon name="refresh" size={14} />Reissue</button>
          </div>
        </GlassCard>
      </div>

      <GlassCard>
        <SectionHeader icon="star" title="Eligibility and badges" hint="Badges are recognition only. Changes reach the app without an update." />
        <label className="f" style={{ maxWidth: 260 }}>
          <span>Eligibility window (days)</span>
          <input type="number" min={1} max={30} value={days} onChange={(e) => setDays(Number(e.target.value))} />
          <span className="f-hint">How long after creating an account a new member can be attributed (1–30).</span>
        </label>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Threshold</th><th>Badge id</th><th>Name</th><th>Description</th><th>Icon</th><th aria-label="Remove"></th></tr></thead>
            <tbody>
              {badges.map((b, i) => (
                <tr key={i}>
                  <td style={{ width: 110 }}><input type="number" min={1} value={b.threshold} onChange={(e) => patch(i, { threshold: Number(e.target.value) })} aria-label={`${b.name} threshold`} /></td>
                  <td style={{ width: 190 }}><input type="text" value={b.id} onChange={(e) => patch(i, { id: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })} aria-label="Badge id" /></td>
                  <td><input type="text" value={b.name} maxLength={40} onChange={(e) => patch(i, { name: e.target.value })} aria-label="Badge name" /></td>
                  <td><input type="text" value={b.description} maxLength={160} onChange={(e) => patch(i, { description: e.target.value })} aria-label="Badge description" /></td>
                  <td style={{ width: 140 }}>
                    <select value={b.icon} onChange={(e) => patch(i, { icon: e.target.value })} aria-label="Badge icon">
                      {BADGE_ICONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
                    </select>
                  </td>
                  <td><button type="button" className="btn small danger" aria-label={`Remove ${b.name}`} disabled={badges.length <= 1} onClick={() => setBadges(badges.filter((_, k) => k !== i))}><Icon name="trash" size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="form-actions">
          <button type="button" className="btn ghost small" disabled={badges.length >= 20} onClick={() => setBadges([...badges, { id: `badge_${badges.length + 1}`, name: '', description: '', threshold: (badges.at(-1)?.threshold ?? 0) + 25, icon: 'ribbon' }])}><Icon name="plus" size={14} />Add badge</button>
          <button type="button" className="btn primary" onClick={saveSettings}><Icon name="check" size={16} />Save settings</button>
        </div>
      </GlassCard>
    </>
  );
}

function Audit() {
  const [rows, setRows] = useState<AuditEntry[] | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    setErr('');
    loadAuditLog(100).then(setRows, (e: Error) => setErr(e.message));
  }, []);
  useEffect(load, [load]);
  if (err) return <ErrorState title="Couldn’t load the audit history" message={err} onRetry={load} />;
  return (
    <GlassCard className="table-card">
      <div style={{ padding: '20px 24px 0' }}><SectionHeader icon="shield" title="Audit history" hint="Every administrative change to the programme, newest first (latest 100)." /></div>
      {!rows ? (
        <div style={{ padding: 20 }}><LoadingList rows={4} /></div>
      ) : rows.length === 0 ? (
        <EmptyState icon="shield" title="No administrative changes yet">Pausing the programme, changing badges and managing codes are recorded here.</EmptyState>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>When (server time)</th><th>Administrator UID</th><th>Action</th><th>Target</th><th>Reason</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="small muted nowrap">{r.createdAt ? r.createdAt.toLocaleString() : '—'}</td>
                  <td><code className="wrap-anywhere">{r.adminUid}</code></td>
                  <td className="nowrap"><span className="tag">{r.action}</span></td>
                  <td><code className="wrap-anywhere">{r.target}</code>{r.details?.replacedBy ? <div className="small muted">→ {String(r.details.replacedBy)}</div> : null}</td>
                  <td className="small">{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </GlassCard>
  );
}

/** Asks for the audit-log reason, then runs the change; errors stay in the dialog. */
function ReasonDialog({ title, detail, confirm, danger, run, onClose }: { title: string; detail: string; confirm: string; danger?: boolean; run: (reason: string) => Promise<void>; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);
  const go = async () => {
    if (reason.trim().length < 3) return setErr('Give a short reason for the audit log (at least 3 characters).');
    setBusy(true);
    setErr('');
    try {
      await run(reason.trim());
      onClose();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className={`modal ${danger ? 'danger' : ''}`} role="dialog" aria-modal="true" aria-labelledby="reason-title">
        <div className="modal-ic"><Icon name={danger ? 'alert' : 'info'} size={22} /></div>
        <h2 id="reason-title">{title}</h2>
        <div className="modal-body">{detail}</div>
        <label className="f">
          <span>Reason (saved in the audit history)</span>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={3} autoFocus placeholder="e.g. Code shared in a spam group" />
        </label>
        {err ? <div className="msg err" role="alert"><Icon name="alert" size={18} /><div>{err}</div></div> : null}
        <div className="modal-actions">
          <button type="button" className="btn ghost" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className={`btn ${danger ? 'danger' : 'primary'}`} disabled={busy} onClick={() => void go()}>{busy ? 'Saving…' : confirm}</button>
        </div>
      </div>
    </div>
  );
}
