import React, { useEffect, useState } from 'react';
import { Activity, Film, MessageSquare, Play, RefreshCw, Send, Users } from 'lucide-react';
import { SERVER_URL } from '../utils/apiUrl';

async function request(path, body, signal) {
  const token = sessionStorage.getItem('cypr_auth_token') || localStorage.getItem('cypr_auth_token');
  const response = await fetch(SERVER_URL + '/api/auth/' + path, {
    method: body ? 'POST' : 'GET',
    signal,
    cache: 'no-store',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Could not load account activity.');
  return data;
}

function formatActionLabel(action) {
  const raw = String(action || '').replaceAll('_', ' ').trim();
  if (!raw) return 'Activity';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function getActionIcon(action) {
  if (action?.includes('movie')) return Play;
  if (action?.includes('message')) return MessageSquare;
  if (action?.includes('room')) return Film;
  return Users;
}

export default function AccountActivity() {
  const [activity, setActivity] = useState([]);
  const [posts, setPosts] = useState([]);
  const [opened, setOpened] = useState({});
  const [revision, refresh] = useState(0);
  const [status, setStatus] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all(['stats', 'posts'].map(path => request(path, null, controller.signal)))
      .then(([stats, inbox]) => {
        setActivity(stats.activity || []);
        setPosts(inbox.posts || []);
      })
      .catch(error => {
        if (!controller.signal.aborted) setStatus(error.message);
      });
    return () => controller.abort();
  }, [revision]);

  const share = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    setSending(true);
    try {
      await request('posts', Object.fromEntries(new FormData(form)));
      form.reset();
      setStatus('Post shared.');
      refresh(value => value + 1);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setSending(false);
    }
  };

  const open = async id => {
    try {
      const post = await request('posts/' + id + '/view', {});
      setOpened(previous => ({ ...previous, [id]: post.body }));
      refresh(value => value + 1);
    } catch (error) {
      setStatus(error.message);
    }
  };

  return (
    <section className="card account-activity" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
          <span className="ib" style={{ width: '32px', height: '32px', borderRadius: '9999px', display: 'grid', placeItems: 'center' }}>
            <Activity size={15} strokeWidth={1.6} />
          </span>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Your activity</h2>
            <small style={{ color: 'var(--mut)' }}>Lifetime lounge milestones and shared notes</small>
          </div>
        </div>
        <button
          type="button"
          className="btn outline sm"
          onClick={() => refresh(value => value + 1)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <RefreshCw size={13} strokeWidth={1.6} />
          <span>Refresh</span>
        </button>
      </div>

      {activity.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
          {activity.map(item => {
            const Icon = getActionIcon(item.action);
            return (
              <div
                key={item.category + item.action}
                style={{
                  padding: '13px 15px',
                  borderRadius: '16px',
                  background: 'var(--tint)',
                  border: '1px solid var(--line)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--mut)', fontSize: '12px', fontWeight: 500 }}>
                  <span>{formatActionLabel(item.action)}</span>
                  <Icon size={14} strokeWidth={1.5} />
                </div>
                <strong style={{ fontSize: '22px', fontWeight: 800, color: 'var(--fg)', fontVariantNumeric: 'tabular-nums', lineHeight: 1.1 }}>
                  {item.total}
                </strong>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ borderTop: '1px solid var(--line)', paddingTop: '16px' }}>
        <h3 style={{ margin: '0 0 10px', fontSize: '0.95rem', fontWeight: 600 }}>Share a private post</h3>
        <form onSubmit={share} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label htmlFor="share-handle-input" style={{ fontSize: '12px', fontWeight: 500, color: 'var(--mut)' }}>
              Recipient username
            </label>
            <input id="share-handle-input" className="fld" name="handle" placeholder="@username" required maxLength={21} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label htmlFor="share-body-input" style={{ fontSize: '12px', fontWeight: 500, color: 'var(--mut)' }}>
              Post message
            </label>
            <textarea id="share-body-input" className="fld" name="body" rows={2} placeholder="Write a private note..." required maxLength={2000} style={{ minHeight: '72px', resize: 'vertical' }} />
          </div>
          <div>
            <button className="btn outline sm" disabled={sending} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Send size={13} strokeWidth={1.6} />
              <span>{sending ? 'Sharing...' : 'Share post'}</span>
            </button>
          </div>
        </form>
      </div>

      <div style={{ borderTop: '1px solid var(--line)', paddingTop: '16px' }}>
        <h3 style={{ margin: '0 0 8px', fontSize: '0.95rem', fontWeight: 600 }}>Shared with you</h3>
        {!posts.length && <p style={{ margin: 0, fontSize: '13px', color: 'var(--mut)' }}>No posts to show.</p>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {posts.map(post => (
            <article
              key={post.id}
              style={{
                padding: '10px 12px',
                borderRadius: '14px',
                background: 'var(--tint)',
                border: '1px solid var(--line)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}
            >
              <button type="button" className="btn outline sm" onClick={() => open(post.id)} style={{ alignSelf: 'flex-start' }}>
                {post.viewedAt ? 'Read again' : 'Open post'} from @{post.handle}
              </button>
              {opened[post.id] && (
                <p style={{ margin: 0, fontSize: '13.5px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: 'var(--fg)' }}>
                  {opened[post.id]}
                </p>
              )}
            </article>
          ))}
        </div>
      </div>

      {status && (
        <p role="status" style={{ margin: 0, fontSize: '12.5px', color: 'var(--mut)' }}>
          {status}
        </p>
      )}
    </section>
  );
}
