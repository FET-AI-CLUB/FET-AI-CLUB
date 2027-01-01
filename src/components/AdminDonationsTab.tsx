import { useEffect, useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';
import {
  donationService,
  type DonationRecord,
  type DonationStatus,
} from '../services/donationService';

const METHOD_LABELS: Record<string, string> = {
  fapshi: 'Online (MoMo / OM)',
  mtn_momo: 'MTN MoMo',
  orange_money: 'Orange Money',
  international_remit: 'International → Mobile Money',
  in_kind: 'Equipment / In-kind',
  other: 'Other',
};

const TYPE_LABELS: Record<string, string> = {
  monetary: 'Monetary',
  equipment: 'Equipment / Compute',
  sponsorship: 'Sponsorship',
  code_content: 'Talk / Code / Content',
};

export function AdminDonationsTab() {
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | DonationStatus>('all');
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    action: () => Promise<void>;
  } | null>(null);

  const load = async () => {
    setLoading(true);
    const rows = await donationService.getAllDonationsForAdmin();
    setDonations(rows);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    donationService.getAllDonationsForAdmin().then((rows) => {
      if (!active) return;
      setDonations(rows);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const verifiedXaf = donations
    .filter((d) => d.status === 'verified' && d.currency === 'XAF')
    .reduce((sum, d) => sum + d.amount, 0);
  const pendingCount = donations.filter((d) => d.status === 'pending').length;
  const nonCashCount = donations.filter((d) => d.contributionType !== 'monetary').length;

  const filtered = donations.filter((d) => filter === 'all' || d.status === filter);

  return (
    <div style={{ marginTop: 32 }}>
      <div className="pulse-metrics" style={{ marginBottom: 24 }}>
        <div className="pulse-metric">
          <div className="pulse-metric__value">{verifiedXaf.toLocaleString()} XAF</div>
          <div className="pulse-metric__label">Verified raised (XAF)</div>
        </div>
        <div className="pulse-metric">
          <div className="pulse-metric__value">{pendingCount}</div>
          <div className="pulse-metric__label">Pending review</div>
        </div>
        <div className="pulse-metric">
          <div className="pulse-metric__value">{donations.length}</div>
          <div className="pulse-metric__label">Total private records</div>
        </div>
        <div className="pulse-metric">
          <div className="pulse-metric__value">{nonCashCount}</div>
          <div className="pulse-metric__label">In-kind / sponsor offers</div>
        </div>
      </div>

      {notice && (
        <div className="portal-alert portal-alert--success" role="status" style={{ marginBottom: 18 }}>
          {notice}
        </div>
      )}

      <div className="portal-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 16,
          }}
        >
          <div>
            <h3>Private Donations &amp; Contributions ({filtered.length})</h3>
            <p style={{ fontSize: 13, marginTop: 4 }}>
              Visible to administrators only. Verify incoming Mobile Money and Orange Money
              receipts here.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(['all', 'pending', 'verified', 'declined'] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={`filter-pill${filter === st ? ' filter-pill--active' : ''}`}
                onClick={() => setFilter(st)}
              >
                {st[0].toUpperCase() + st.slice(1)}
              </button>
            ))}
            <button type="button" className="completion-btn" onClick={() => void load()}>
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <p style={{ fontSize: 14, color: 'var(--soc-muted)' }}>Loading private ledger...</p>
        ) : filtered.length === 0 ? (
          <p style={{ fontSize: 14, color: 'var(--soc-muted)' }}>
            No donations or contribution offers match this filter yet.
          </p>
        ) : (
          <ul className="material-list" style={{ marginBottom: 0 }}>
            {filtered.map((d) => (
              <li key={d.id} className="admin-member-row">
                <div style={{ flex: 1, minWidth: 230 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ color: 'var(--soc-accent)' }}>{d.donorName}</strong>
                    <span className="status-pill status-pill--pending">
                      {d.contributionType === 'monetary'
                        ? `${d.amount.toLocaleString()} ${d.currency}`
                        : TYPE_LABELS[d.contributionType] ?? d.contributionType}
                    </span>
                    <span
                      className={`status-pill ${
                        d.status === 'verified'
                          ? 'status-pill--approved'
                          : d.status === 'declined'
                            ? 'status-pill--declined'
                            : 'status-pill--pending'
                      }`}
                    >
                      {d.status}
                    </span>
                  </div>
                  <span className="material-metadata">
                    {METHOD_LABELS[d.method] ?? d.method}
                    {d.email ? ` · ${d.email}` : ''}
                    {d.phone ? ` · ${d.phone}` : ''}
                    {d.transactionRef ? ` · Ref: ${d.transactionRef}` : ''} ·{' '}
                    {new Date(d.createdAt).toLocaleString()}
                  </span>
                  {d.message && (
                    <p style={{ fontSize: 13, marginTop: 6, color: 'var(--soc-text)' }}>
                      “{d.message}”
                    </p>
                  )}
                </div>

                <div className="admin-row-actions" style={{ flexWrap: 'wrap' }}>
                  {d.status !== 'verified' && (
                    <button
                      type="button"
                      className="society-button"
                      style={{ minHeight: 36, padding: '6px 12px' }}
                      disabled={busyId === d.id}
                      onClick={async () => {
                        setBusyId(d.id);
                        const ok = await donationService.updateDonationStatus(d.id, 'verified');
                        setNotice(
                          ok
                            ? `Verified contribution from ${d.donorName}.`
                            : 'Could not update status.'
                        );
                        setBusyId(null);
                        await load();
                      }}
                    >
                      Verify
                    </button>
                  )}
                  {d.status === 'pending' && (
                    <button
                      type="button"
                      className="completion-btn"
                      disabled={busyId === d.id}
                      onClick={() => {
                        setConfirmState({
                          title: 'Decline contribution?',
                          message: `Mark the contribution from ${d.donorName} as declined?`,
                          confirmLabel: 'Decline',
                          danger: true,
                          action: async () => {
                            setBusyId(d.id);
                            await donationService.updateDonationStatus(d.id, 'declined');
                            setNotice(`Marked ${d.donorName} as declined.`);
                            setBusyId(null);
                            await load();
                          },
                        });
                      }}
                    >
                      Decline
                    </button>
                  )}
                  <button
                    type="button"
                    className="completion-btn completion-btn--danger"
                    disabled={busyId === d.id}
                    onClick={() => {
                      setConfirmState({
                        title: 'Remove donation record?',
                        message: `Permanently delete the record for ${d.donorName}? This cannot be undone.`,
                        confirmLabel: 'Remove Record',
                        danger: true,
                        action: async () => {
                          setBusyId(d.id);
                          await donationService.deleteDonation(d.id);
                          setNotice(`Removed record for ${d.donorName}.`);
                          setBusyId(null);
                          await load();
                        },
                      });
                    }}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        danger={confirmState?.danger}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          const action = confirmState?.action;
          setConfirmState(null);
          if (action) void action();
        }}
      />
    </div>
  );
}
