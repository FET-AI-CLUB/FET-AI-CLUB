import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export interface ActivityLogRow {
  id: string;
  actorName: string;
  actorRole: 'admin' | 'core' | 'member' | 'system';
  action: string;
  targetType: string;
  targetLabel: string;
  details: Record<string, unknown>;
  createdAt: string;
}

const ACTION_LABELS: Record<string, string> = {
  login: 'Signed in',
  logout: 'Signed out',
  profile_updated: 'Updated own profile',
  session_checkin: 'Checked in to session',
  session_created: 'Created QR session',
  session_closed: 'Closed QR session',
  session_reopened: 'Reopened QR session',
  session_qr_rotated: 'Rotated session QR code',
  session_deleted: 'Deleted QR session',
  event_created: 'Published event',
  event_deleted: 'Deleted event',
  blog_published: 'Published blog article',
  blog_deleted: 'Deleted blog article',
  tutorial_published: 'Published tutorial',
  tutorial_deleted: 'Deleted tutorial',
  member_role_changed: 'Changed member role',
  member_status_changed: 'Changed member status',
  core_title_updated: 'Updated Core Team title',
  member_removed: 'Removed member',
};

export function AdminAuditLogsTab() {
  const [logs, setLogs] = useState<ActivityLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<'all' | 'core_admin' | 'member'>('all');
  const [search, setSearch] = useState('');

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);

    if (!error && Array.isArray(data)) {
      setLogs(
        (data as Array<Record<string, unknown>>).map((r) => ({
          id: String(r.id),
          actorName: String(r.actor_name ?? 'System'),
          actorRole: (r.actor_role as ActivityLogRow['actorRole']) ?? 'system',
          action: String(r.action ?? ''),
          targetType: String(r.target_type ?? ''),
          targetLabel: String(r.target_label ?? ''),
          details: (r.details as Record<string, unknown>) ?? {},
          createdAt: String(r.created_at ?? ''),
        }))
      );
    }
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = logs.filter((l) => {
    const roleOk =
      roleFilter === 'all' ||
      (roleFilter === 'core_admin' ? l.actorRole === 'core' || l.actorRole === 'admin' : l.actorRole === 'member');
    const q = search.trim().toLowerCase();
    const textOk =
      !q ||
      l.actorName.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.targetLabel.toLowerCase().includes(q) ||
      (ACTION_LABELS[l.action] ?? '').toLowerCase().includes(q);
    return roleOk && textOk;
  });

  return (
    <div style={{ marginTop: 28 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 16,
        }}
      >
        <div>
          <h2 style={{ fontSize: 30, margin: 0 }}>Activity &amp; Audit Logs</h2>
          <p style={{ fontSize: 14, color: 'var(--soc-muted)', marginTop: 4 }}>
            Read-only record of decisive Core Team, Admin, and Member events (latest 200 entries).
            Stored privately in Supabase — visible only to Administrators.
          </p>
        </div>
        <button
          type="button"
          className="society-button society-button--secondary"
          disabled={loading}
          onClick={() => void load()}
        >
          {loading ? 'Refreshing...' : 'Refresh Logs'}
        </button>
      </div>

      <div
        style={{
          display: 'flex',
          gap: 12,
          alignItems: 'center',
          flexWrap: 'wrap',
          marginBottom: 18,
        }}
      >
        <div className="tutorial-filter-pills" role="tablist" aria-label="Filter logs by role">
          <button
            type="button"
            className={`filter-pill${roleFilter === 'all' ? ' filter-pill--active' : ''}`}
            onClick={() => setRoleFilter('all')}
          >
            All ({logs.length})
          </button>
          <button
            type="button"
            className={`filter-pill${roleFilter === 'core_admin' ? ' filter-pill--active' : ''}`}
            onClick={() => setRoleFilter('core_admin')}
          >
            Core &amp; Admin ({logs.filter((l) => l.actorRole === 'core' || l.actorRole === 'admin').length})
          </button>
          <button
            type="button"
            className={`filter-pill${roleFilter === 'member' ? ' filter-pill--active' : ''}`}
            onClick={() => setRoleFilter('member')}
          >
            Members ({logs.filter((l) => l.actorRole === 'member').length})
          </button>
        </div>

        <input
          type="search"
          aria-label="Search audit logs"
          placeholder="Search person, action, or item..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            flex: 1,
            minWidth: 220,
            padding: '8px 12px',
            borderRadius: 8,
            border: '1px solid var(--soc-border)',
            background: 'var(--soc-surface)',
            color: 'var(--soc-ink)',
            fontSize: 13.5,
          }}
        />
      </div>

      <div className="portal-card">
        {loading ? (
          <p style={{ margin: 0, fontSize: 14 }}>Loading audit logs...</p>
        ) : filtered.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--soc-muted)' }}>
            No decisive events recorded yet matching this filter.
          </p>
        ) : (
          <div className="blog-analytics-table-wrap">
            <table className="blog-analytics-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Role</th>
                  <th>Action</th>
                  <th>Target</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5, color: 'var(--soc-muted)' }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td style={{ fontWeight: 600 }}>{log.actorName}</td>
                    <td>
                      <span
                        className={`role-pill ${
                          log.actorRole === 'core' || log.actorRole === 'admin'
                            ? 'role-pill--core'
                            : 'role-pill--member'
                        }`}
                      >
                        {log.actorRole}
                      </span>
                    </td>
                    <td>{ACTION_LABELS[log.action] ?? log.action}</td>
                    <td style={{ fontSize: 13, color: 'var(--soc-muted)' }}>
                      {log.targetLabel || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
