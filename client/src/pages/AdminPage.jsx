import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, ArrowLeft, CircleAlert, RefreshCw, ShieldCheck, Users, Film, DoorOpen, Database, Search, LogOut } from 'lucide-react';
import { SERVER_URL } from '../utils/apiUrl';

const number = (value) => new Intl.NumberFormat().format(Number(value) || 0);
const bytes = (value) => {
  const n = Number(value) || 0;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
};

export default function AdminPage({ onBack }) {
  const [pin, setPin] = useState('');
  const [adminToken, setAdminToken] = useState(() => sessionStorage.getItem('cypr_admin_session') || '');
  const [authorized, setAuthorized] = useState(Boolean(sessionStorage.getItem('cypr_admin_session')));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [streams, setStreams] = useState([]);
  const [events, setEvents] = useState([]);
  const [tab, setTab] = useState('overview');
  const [query, setQuery] = useState('');
  const [userPage, setUserPage] = useState(0);
  const [userTotal, setUserTotal] = useState(0);
  const [lastUpdated, setLastUpdated] = useState(null);

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${SERVER_URL}/api/admin${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}), ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Admin request failed (${response.status})`);
    return data;
  }, [adminToken]);

  const loadDashboard = useCallback(async () => {
    if (!adminToken) return;
    setLoading(true);
    setError('');
    try {
      const [overview, userData, paymentData, streamData, logData] = await Promise.all([
        request('/stats'), request(`/users?limit=100&offset=${userPage * 100}`), request('/payments'), request('/streams'), request('/logs?limit=200')
      ]);
      setStats(overview);
      setUsers(userData.users || []);
      setUserTotal(userData.total || 0);
      setPayments(paymentData.payments || []);
      setStreams(streamData.streams || []);
      setEvents(logData.events || []);
      setAuthorized(true);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message);
      if (/unauthorized|not configured/i.test(err.message)) {
        setAuthorized(false);
        sessionStorage.removeItem('cypr_admin_session');
        setAdminToken('');
      }
    } finally { setLoading(false); }
  }, [adminToken, request, userPage]);

  useEffect(() => { if (authorized && adminToken) loadDashboard(); }, [authorized, adminToken, loadDashboard]);
  useEffect(() => {
    if (!authorized) return undefined;
    const timer = setInterval(loadDashboard, 15000);
    return () => clearInterval(timer);
  }, [authorized, loadDashboard]);

  const filteredUsers = useMemo(() => users.filter((user) => user.id.toLowerCase().includes(query.toLowerCase())), [users, query]);

  const signIn = async (event) => {
    event.preventDefault(); setError(''); setLoading(true);
    try {
      const result = await request('/auth', { method: 'POST', body: JSON.stringify({ pin }) });
      sessionStorage.setItem('cypr_admin_session', result.token);
      setAdminToken(result.token);
      setPin('');
      setAuthorized(true);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const updateTier = async (user, tier) => {
    try {
      await request('/users/tier', { method: 'POST', body: JSON.stringify({ accountId: user.id, tier, durationDays: 30 }) });
      await loadDashboard();
    } catch (err) { setError(err.message); }
  };

  const updateStatus = async (user, status) => {
    try {
      await request('/users/status', { method: 'POST', body: JSON.stringify({ accountId: user.id, status }) });
      await loadDashboard();
    } catch (err) { setError(err.message); }
  };

  const reviewPayment = async (payment, action) => {
    try {
      await request(`/payments/${action}`, { method: 'POST', body: JSON.stringify({ paymentId: payment.id, reason: 'Reviewed in admin dashboard' }) });
      await loadDashboard();
    } catch (err) { setError(err.message); }
  };

  const purgeStream = async (stream) => {
    try {
      await request('/streams/purge', { method: 'POST', body: JSON.stringify({ streamId: stream.streamId }) });
      await loadDashboard();
    } catch (err) { setError(err.message); }
  };

  if (!authorized) return <main className="admin-page" style={{ position: 'relative' }}><div className="bg" aria-hidden="true"><i className="g"></i><i className="h"></i></div><section className="admin-login card">
    <div className="admin-brand"><ShieldCheck size={22} /><span>CYPR VIAM / Admin</span></div>
    <h1>Administrator access</h1><p>Enter the server configured admin PIN to open protected controls.</p>
    <form onSubmit={signIn}><label htmlFor="admin-pin">Admin PIN</label><input id="admin-pin" type="password" value={pin} onChange={(event) => setPin(event.target.value)} autoComplete="current-password" required />
      {error && <p className="admin-error" role="alert">{error}</p>}<button className="btn solid" disabled={loading}>{loading ? 'Checking access' : 'Sign in'}</button>{onBack && <button type="button" className="btn outline sm" style={{ marginTop: '12px' }} onClick={onBack}>Exit to CYPR VIAM</button>}</form>
  </section></main>;

  const metrics = [
    { label: 'Registered users', value: number(stats?.totalUsers), icon: Users },
    { label: 'Rooms created, 30 days', value: number(stats?.analytics?.totals?.roomsCreated), icon: DoorOpen },
    { label: 'Movies played, 30 days', value: number(stats?.analytics?.totals?.moviesPlayed), icon: Film },
    { label: 'Data streamed, 30 days', value: bytes(stats?.analytics?.totals?.streamedBytes), icon: Database },
    { label: 'People online', value: number(stats?.activeUsers), icon: Activity },
    { label: 'Active rooms', value: number(stats?.activeRooms), icon: DoorOpen },
    { label: 'API data in, 30 days', value: bytes(stats?.network?.incomingBytes), icon: Database },
    { label: 'API data out, 30 days', value: bytes(stats?.network?.outgoingBytes), icon: Database }
  ];
  return <main className="admin-page" style={{ position: 'relative' }}>
    <div className="bg" aria-hidden="true"><i className="g"></i><i className="h"></i></div>
    <header className="admin-top"><div><div className="admin-brand"><ShieldCheck size={22} /><span>CYPR VIAM / Admin</span></div><h1>Operations dashboard</h1><p>Live account, room, playback, stream and payment data.</p></div>
    <div className="admin-actions"><span className="admin-updated">{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Connecting'}</span>{onBack && <button className="btn outline sm" onClick={onBack}><ArrowLeft size={15} /> Exit to app</button>}<button className="btn outline sm" onClick={loadDashboard} disabled={loading}><RefreshCw size={15} /> Refresh</button><button className="btn outline sm" onClick={() => { sessionStorage.removeItem('cypr_admin_session'); sessionStorage.removeItem('cypr_admin_pin'); setAdminToken(''); setAuthorized(false); setPin(''); }}><LogOut size={15} /> Sign out</button></div>
    </header>
    {error && <div className="admin-alert" role="alert"><CircleAlert size={17} />{error}</div>}
    <div className="admin-metrics">{metrics.map(({ label, value, icon: Icon }) => <article className="card admin-metric" key={label}><div><span>{label}</span><b>{value}</b></div><Icon size={19} aria-hidden="true" /></article>)}</div>
    <nav className="admin-tabs" aria-label="Admin sections">{['overview', 'users', 'payments', 'streams', 'logs', 'analytics', 'gateway'].map((item) => <button key={item} aria-pressed={tab === item} onClick={() => setTab(item)}>{item === 'gateway' ? 'Payment gateway' : item[0].toUpperCase() + item.slice(1)}</button>)}</nav>
    {tab === 'overview' && <section className="admin-grid">
      <article className="card admin-panel"><h2>Live playback</h2>
        <p>{number(stats?.live?.watchingRooms)} rooms playing · {number(stats?.live?.watchingSeats)} members in those rooms</p>
      </article>
      <article className="card admin-panel"><h2>Video storage</h2>
        <p>{bytes(stats?.live?.localUploadBytes)} in local upload files</p>
        <p>{bytes(stats?.live?.storedVideoBytes)} in tracked object storage</p>
      </article>
      <article className="card admin-panel"><h2>AI conversations</h2>
        <p>{number(stats?.live?.aiChat?.today)} requests today (UTC)</p>
        <p>{number(stats?.live?.aiChat?.week)} requests in the last 7 calendar days (UTC)</p>
      </article>
      <article className="card admin-panel"><h2>Connected accounts</h2>
        {stats?.live?.accounts?.length ? <p style={{ overflowWrap: 'anywhere' }}>{stats.live.accounts.join(' · ')}</p> : <p>No connected accounts.</p>}
      </article>
      <article className="card admin-panel admin-wide"><h2>Active rooms</h2>
        <div className="admin-table-wrap"><table><thead><tr><th>Room ID</th><th>Members</th><th>Playback</th></tr></thead>
          <tbody>{stats?.live?.rooms?.map(room => <tr key={room.id}><td>{room.id}</td><td>{room.members}</td><td>{room.playing ? 'Playing' : 'Idle'}</td></tr>)}</tbody>
        </table></div>
        {!stats?.live?.rooms?.length && <p>No active rooms.</p>}
      </article>
      <article className="card admin-panel"><h2>Plan distribution</h2><div className="admin-plan-row"><span>Free</span><b>{number(stats?.tierBreakdown?.free)}</b></div><div className="admin-plan-row"><span>Pro</span><b>{number(stats?.tierBreakdown?.pro)}</b></div><div className="admin-plan-row"><span>Mega</span><b>{number(stats?.tierBreakdown?.mega)}</b></div></article>
      <article className="card admin-panel"><h2>Payment ledger</h2><div className="admin-plan-row"><span>Approved revenue</span><b>₹{number(stats?.totalRevenue)}</b></div><div className="admin-plan-row"><span>Awaiting review</span><b>{number(stats?.pendingCount)}</b></div><div className="admin-plan-row"><span>Rejected</span><b>{number(stats?.rejectedCount)}</b></div></article>
      <article className="card admin-panel admin-wide"><h2>Daily activity, last 30 days</h2>{stats?.analytics?.daily?.length ? <div className="admin-daily">{stats.analytics.daily.map((day) => <div key={day.date} title={`${day.date}: ${day.roomsCreated} rooms, ${day.moviesPlayed} movies`}><i style={{ height: `${Math.max(4, Math.min(100, (day.roomsCreated + day.moviesPlayed) * 4))}%` }} /><small>{day.date.slice(5)}</small></div>)}</div> : <p className="admin-empty">No recorded activity for this period yet.</p>}<p className="admin-note">Counters are recorded by the room creation, playback and byte streaming services.</p></article>
    </section>}
    {tab === 'users' && <section className="card admin-panel"><div className="admin-section-head"><h2>User accounts <span className="admin-muted-count">{number(userTotal)}</span></h2><label className="admin-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by account ID" /></label></div><div className="admin-table-wrap"><table><thead><tr><th>Account ID</th><th>Status</th><th>Plan</th><th>Uploads used</th><th>Joined</th><th>Account access</th><th>Change plan</th></tr></thead><tbody>{filteredUsers.map((user) => <tr key={user.id}><td>{user.id}</td><td>{user.status || 'ACTIVE'}</td><td>{user.tier || 'FREE'}</td><td>{number(user.weeklyUploadsUsed)}</td><td>{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Unknown'}</td><td><button className={`btn outline sm ${(user.status || 'ACTIVE') === 'ACTIVE' ? 'danger' : ''}`} onClick={() => updateStatus(user, (user.status || 'ACTIVE') === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE')}>{(user.status || 'ACTIVE') === 'ACTIVE' ? 'Suspend' : 'Restore'}</button></td><td><select value={user.tier || 'FREE'} onChange={(event) => updateTier(user, event.target.value)} aria-label={`Change plan for ${user.id}`}><option value="FREE">Free</option><option value="PRO">Pro</option><option value="MEGA">Mega</option></select></td></tr>)}</tbody></table>{!filteredUsers.length && <p className="admin-empty">No matching accounts on this page.</p>}</div><div className="admin-pagination"><button className="btn outline sm" disabled={userPage === 0} onClick={() => setUserPage((page) => Math.max(0, page - 1))}>Previous</button><span>Page {userPage + 1} of {Math.max(1, Math.ceil(userTotal / 100))}</span><button className="btn outline sm" disabled={(userPage + 1) * 100 >= userTotal} onClick={() => setUserPage((page) => page + 1)}>Next</button></div></section>}
    {tab === 'payments' && <section className="card admin-panel"><h2>Payment review</h2><div className="admin-table-wrap"><table><thead><tr><th>User</th><th>Plan</th><th>Amount</th><th>Reference</th><th>Status</th><th>Action</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.id}><td>{payment.accountId || 'Deleted account'}</td><td>{payment.planName}</td><td>₹{number(payment.amount)}</td><td>{payment.utrNumber || payment.id}</td><td>{payment.status}</td><td>{payment.status === 'PENDING' && <div className="admin-row-actions"><button className="btn soft sm" onClick={() => reviewPayment(payment, 'approve')}>Approve</button><button className="btn outline danger sm" onClick={() => reviewPayment(payment, 'reject')}>Reject</button></div>}</td></tr>)}</tbody></table>{!payments.length && <p className="admin-empty">No payment records.</p>}</div></section>}
    {tab === 'streams' && <section className="card admin-panel"><h2>Active uploads</h2><div className="admin-table-wrap"><table><thead><tr><th>Stream ID</th><th>Received</th><th>Progress</th><th>Action</th></tr></thead><tbody>{streams.map((stream) => <tr key={stream.streamId}><td>{stream.streamId}</td><td>{bytes(stream.receivedBytes)}</td><td>{number(stream.percent)}%</td><td><button className="btn outline danger sm" onClick={() => purgeStream(stream)}>Purge</button></td></tr>)}</tbody></table>{!streams.length && <p className="admin-empty">No active uploads.</p>}</div></section>}
    {tab === 'logs' && <section className="card admin-panel"><h2>System activity</h2><p className="admin-note">Request, account, quota and administrative events recorded by the server.</p><div className="admin-table-wrap"><table><thead><tr><th>Time</th><th>Level</th><th>Category</th><th>Action</th><th>Actor</th></tr></thead><tbody>{events.map((event) => <tr key={event.id}><td>{new Date(event.createdAt).toLocaleString()}</td><td>{event.level}</td><td>{event.category}</td><td>{event.action}</td><td>{event.actorId || 'System'}</td></tr>)}</tbody></table>{!events.length && <p className="admin-empty">No activity recorded yet.</p>}</div></section>}
    {tab === 'analytics' && <section className="admin-grid">
      <article className="card admin-panel"><h2>Platform usage · 30 days</h2>
        <p>{number(stats?.platform?.totals?.activeAccounts)} active accounts</p>
        <p>{((stats?.platform?.totals?.watchSeconds || 0) / 3600).toFixed(2)} estimated watch hours</p>
        <p>{((stats?.platform?.totals?.sessionSeconds || 0) / 3600).toFixed(2)} connected hours</p>
        <p>{number(stats?.platform?.totals?.requests)} API requests</p>
        <p>{bytes(stats?.network?.incomingBytes)} incoming · {bytes(stats?.network?.outgoingBytes)} outgoing</p>
        {stats?.platform?.lifecycle?.map(row => <p key={row.action}>{row.action === 'account_created' ? 'Accounts created' : 'Accounts deleted'} · {number(row.total)}</p>)}
      </article>
      <article className="card admin-panel"><h2>Connection countries</h2>
        {stats?.platform?.countries?.map(row => <p key={row.country}>{row.country} · {number(row.accounts)} accounts</p>)}
        {!stats?.platform?.countries?.length && <p>No country data recorded.</p>}
      </article>
      <article className="card admin-panel admin-wide"><h2>Service requests by account and IP identifier</h2>
        <div className="admin-table-wrap"><table>
          <thead><tr><th>Account ID</th><th>IP identifier</th><th>Country</th><th>Service</th><th>Requests</th><th>Incoming</th><th>Outgoing</th></tr></thead>
          <tbody>{stats?.platform?.services?.map((row, index) => <tr key={index}>
            <td>{row.accountId || 'Signed out'}</td><td title={row.ipId}>{row.ipId ? row.ipId.slice(5, 21) : 'Unavailable'}</td>
            <td>{row.country || 'Unknown'}</td><td>{row.service}</td><td>{number(row.requests)}</td>
            <td>{bytes(row.incoming)}</td><td>{bytes(row.outgoing)}</td>
          </tr>)}</tbody>
        </table></div>
      </article>
      <article className="card admin-panel admin-wide"><h2>Recent feedback</h2>
        {stats?.platform?.feedback?.map((entry, index) => <p key={index}>{entry.accountId} · {entry.category} · {entry.rating}/5 · {new Date(entry.createdAt).toLocaleString()}</p>)}
        {!stats?.platform?.feedback?.length && <p>No feedback submitted yet.</p>}
      </article>
    </section>}
    {tab === 'gateway' && <section className="admin-grid gateway-grid">
      <article className="card admin-panel"><h2>Current collection flow</h2><div className="admin-plan-row"><span>Payment method</span><b>UPI reference review</b></div><div className="admin-plan-row"><span>Submission</span><b>12-character UTR</b></div><div className="admin-plan-row"><span>Approval</span><b>Manual admin review</b></div><p className="admin-note">The current flow does not use a card payment provider or an automated payment webhook.</p></article>
      <article className="card admin-panel"><h2>Integration status</h2><div className="gateway-status"><span className="gateway-status-ring" />No online payment provider connected</div><p className="admin-note">Keep provider credentials on the server. Add checkout session creation, signed webhook verification, and idempotent payment updates before enabling a provider.</p></article>
      <article className="card admin-panel admin-wide"><h2>Existing payment API</h2><div className="gateway-endpoint"><code>GET /api/payments/config</code><span>Current plan and UPI configuration</span></div><div className="gateway-endpoint"><code>POST /api/payments/submit</code><span>Manual UPI reference submission</span></div><div className="gateway-endpoint"><code>POST /api/admin/payments/approve</code><span>Admin review of a submitted payment</span></div><div className="gateway-next"><b>Provider connection point</b><span>Add a server-only checkout endpoint and a provider webhook route. Then connect the checkout button to the new endpoint.</span></div></article>
    </section>}
    {loading && <p className="admin-loading" aria-live="polite">Refreshing live data</p>}
  </main>;
}
