import { type FormEvent, useEffect, useState } from 'react';
import { ArrowRightIcon, ExternalLinkIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { CLUB_INFO } from '../data/clubData';
import { useLocation } from '../router/Router';
import {
  donationService,
  type ContributionType,
} from '../services/donationService';

type DonateTab = 'cameroon' | 'international' | 'contribute';

const PRESET_XAF = [1000, 2500, 5000, 10000, 25000];

export function DonatePage() {
  const { search } = useLocation();
  const [tab, setTab] = useState<DonateTab>('cameroon');

  // Cameroon online checkout state (MTN MoMo / Orange Money via backend API)
  const [selectedXaf, setSelectedXaf] = useState<number>(5000);
  const [customXaf, setCustomXaf] = useState('');
  const [donorName, setDonorName] = useState('');
  const [donorEmail, setDonorEmail] = useState('');
  const [donorPhone, setDonorPhone] = useState('');
  const [donorMsg, setDonorMsg] = useState('');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // International bank / card contribution state
  const [intlName, setIntlName] = useState('');
  const [intlEmail, setIntlEmail] = useState('');
  const [intlAmount, setIntlAmount] = useState('25');
  const [intlCurrency, setIntlCurrency] = useState<'USD' | 'EUR' | 'GBP' | 'XAF'>('USD');
  const [intlBankName, setIntlBankName] = useState('');
  const [intlAccountRef, setIntlAccountRef] = useState('');
  const [intlMsg, setIntlMsg] = useState('');
  const [intlBusy, setIntlBusy] = useState(false);
  const [intlNotice, setIntlNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Non-cash contribution state
  const [contribType, setContribType] = useState<ContributionType>('equipment');
  const [contribName, setContribName] = useState('');
  const [contribEmail, setContribEmail] = useState('');
  const [contribPhone, setContribPhone] = useState('');
  const [contribDesc, setContribDesc] = useState('');
  const [contribBusy, setContribBusy] = useState(false);
  const [contribNotice, setContribNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Handle return redirect from payment gateway (?transId=...)
  useEffect(() => {
    const params = new URLSearchParams(search);
    const transId = params.get('transId');
    if (!transId) return;

    let active = true;
    setCheckoutNotice({ ok: true, text: 'Verifying your payment...' });
    donationService.verifyFapshiTransaction(transId).then((res) => {
      if (!active) return;
      setCheckoutNotice({
        ok: res.status === 'verified' || res.ok,
        text: res.message,
      });
    });
    return () => {
      active = false;
    };
  }, [search]);

  const effectiveAmount = customXaf.trim()
    ? Math.max(0, Math.round(Number(customXaf) || 0))
    : selectedXaf;

  const handleLocalDonateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCheckoutNotice(null);
    if (effectiveAmount < 100) {
      setCheckoutNotice({ ok: false, text: 'Please select or enter at least 100 XAF.' });
      return;
    }

    setCheckoutBusy(true);
    const res = await donationService.initiateFapshiCheckout({
      amount: effectiveAmount,
      donorName: donorName || 'Supporter',
      email: donorEmail,
      phone: donorPhone,
      message: donorMsg,
    });
    setCheckoutBusy(false);

    if (res.ok && res.link) {
      window.location.href = res.link;
      return;
    }

    setCheckoutNotice({ ok: false, text: res.message });
  };

  const handleInternationalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIntlNotice(null);
    setIntlBusy(true);

    const bankDetails = [
      intlBankName.trim() ? `Bank: ${intlBankName.trim()}` : '',
      intlAccountRef.trim() ? `Account/Ref: ${intlAccountRef.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    const res = await donationService.submitPledge({
      donorName: intlName,
      email: intlEmail,
      amount: Number(intlAmount) || 0,
      currency: intlCurrency,
      method: 'international_remit',
      contributionType: 'monetary',
      transactionRef: bankDetails || undefined,
      message: intlMsg,
    });
    setIntlBusy(false);
    setIntlNotice({ ok: res.ok, text: res.message });

    if (res.ok) {
      setIntlName('');
      setIntlEmail('');
      setIntlBankName('');
      setIntlAccountRef('');
      setIntlMsg('');
    }
  };

  const handleContribSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setContribNotice(null);
    setContribBusy(true);
    const res = await donationService.submitPledge({
      donorName: contribName,
      email: contribEmail,
      phone: contribPhone,
      amount: 0,
      currency: 'XAF',
      method: 'in_kind',
      contributionType: contribType,
      message: contribDesc,
    });
    setContribBusy(false);
    setContribNotice({ ok: res.ok, text: res.message });
    if (res.ok) {
      setContribName('');
      setContribEmail('');
      setContribPhone('');
      setContribDesc('');
    }
  };

  return (
    <main className="society-page">
      <header className="society-hero">
        <OrbitalField compact />
        <div className="society-hero__copy">
          <h1>Support &amp; Contribute</h1>
          <p>
            Help keep weekly Machine Learning workshops, FET Labs hardware experiments, student
            hackathons, and campus learning resources free and accessible at the University of Buea.
          </p>
          <p style={{ fontSize: 13, color: 'var(--soc-muted)', marginTop: 10 }}>
            All donations and contributor records are kept strictly private and verified only by
            the club administration.
          </p>
        </div>
      </header>

      <section className="society-section society-section--first">
        {/* What Contributions Fund */}
        <div className="pulse-metrics" style={{ marginBottom: 32 }}>
          <div className="pulse-metric pulse-metric--gold">
            <div className="pulse-metric__value">Labs</div>
            <div className="pulse-metric__label">Edge hardware, sensors &amp; compute</div>
          </div>
          <div className="pulse-metric pulse-metric--teal">
            <div className="pulse-metric__value">Workshops</div>
            <div className="pulse-metric__label">Internet, slides &amp; session logistics</div>
          </div>
          <div className="pulse-metric pulse-metric--cobalt">
            <div className="pulse-metric__value">HackAI</div>
            <div className="pulse-metric__label">Student project prizes &amp; demos</div>
          </div>
          <div className="pulse-metric">
            <div className="pulse-metric__value">Platform</div>
            <div className="pulse-metric__label">Domain &amp; club infrastructure</div>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="tutorial-filter-pills" role="tablist" aria-label="Ways to support">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'cameroon'}
            className={`filter-pill${tab === 'cameroon' ? ' filter-pill--active' : ''}`}
            onClick={() => setTab('cameroon')}
          >
            Cameroon (MTN MoMo / Orange Money)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'international'}
            className={`filter-pill${tab === 'international' ? ' filter-pill--active' : ''}`}
            onClick={() => setTab('international')}
          >
            International (Bank / Card)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'contribute'}
            className={`filter-pill${tab === 'contribute' ? ' filter-pill--active' : ''}`}
            onClick={() => setTab('contribute')}
          >
            Contribute Equipment, Talks or Code
          </button>
        </div>

        {/* TAB 1: CAMEROON (SEAMLESS CHECKOUT) */}
        {tab === 'cameroon' && (
          <div style={{ marginTop: 28, maxWidth: 620 }}>
            <div className="portal-card">
              <h3>Donate with MTN MoMo or Orange Money</h3>
              <p style={{ fontSize: 14, marginTop: 6 }}>
                Enter your details below to complete a secure donation in XAF using{' '}
                <strong>MTN Mobile Money</strong> or <strong>Orange Money</strong>.
              </p>

              {checkoutNotice && (
                <div
                  className={`portal-alert ${
                    checkoutNotice.ok ? 'portal-alert--success' : 'portal-alert--error'
                  }`}
                  role={checkoutNotice.ok ? 'status' : 'alert'}
                  style={{ marginTop: 14 }}
                >
                  {checkoutNotice.text}
                </div>
              )}

              <form onSubmit={(e) => void handleLocalDonateSubmit(e)} style={{ marginTop: 18 }}>
                <div className="tutorial-filter-pills" style={{ marginBottom: 16 }}>
                  {PRESET_XAF.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className={`filter-pill${
                        !customXaf && selectedXaf === amt ? ' filter-pill--active' : ''
                      }`}
                      onClick={() => {
                        setCustomXaf('');
                        setSelectedXaf(amt);
                      }}
                    >
                      {amt.toLocaleString()} XAF
                    </button>
                  ))}
                </div>

                <div className="form-field">
                  <label htmlFor="don-custom">Custom amount (XAF, min 100)</label>
                  <input
                    id="don-custom"
                    type="number"
                    min={100}
                    placeholder={`Selected: ${selectedXaf} XAF`}
                    value={customXaf}
                    onChange={(e) => setCustomXaf(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="don-name">Your name (or Anonymous)</label>
                  <input
                    id="don-name"
                    type="text"
                    required
                    placeholder="e.g. Amina N."
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="don-email">Email (optional, for receipt)</label>
                  <input
                    id="don-email"
                    type="email"
                    placeholder="you@example.com"
                    value={donorEmail}
                    onChange={(e) => setDonorEmail(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="don-phone">Phone number</label>
                  <input
                    id="don-phone"
                    type="tel"
                    required
                    placeholder="e.g. 670 000 000"
                    value={donorPhone}
                    onChange={(e) => setDonorPhone(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="don-msg">Note (optional)</label>
                  <input
                    id="don-msg"
                    type="text"
                    placeholder="e.g. For workshop internet or HackAI"
                    value={donorMsg}
                    onChange={(e) => setDonorMsg(e.target.value)}
                  />
                </div>

                <button type="submit" className="society-button" disabled={checkoutBusy}>
                  {checkoutBusy
                    ? 'Processing...'
                    : `Donate ${effectiveAmount.toLocaleString()} XAF`}{' '}
                  <ArrowRightIcon />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 2: INTERNATIONAL (BANK ACCOUNT DETAILS) */}
        {tab === 'international' && (
          <div style={{ marginTop: 28, maxWidth: 620 }}>
            <div className="portal-card">
              <h3>International Bank / Card Contribution</h3>
              <p style={{ fontSize: 14, marginTop: 6 }}>
                Provide your contribution and bank account details below and our system will handle
                the rest securely.
              </p>

              {intlNotice && (
                <div
                  className={`portal-alert ${
                    intlNotice.ok ? 'portal-alert--success' : 'portal-alert--error'
                  }`}
                  role={intlNotice.ok ? 'status' : 'alert'}
                  style={{ marginTop: 14 }}
                >
                  {intlNotice.text}
                </div>
              )}

              <form onSubmit={(e) => void handleInternationalSubmit(e)} style={{ marginTop: 18 }}>
                <div className="form-field">
                  <label htmlFor="intl-name">Account holder name</label>
                  <input
                    id="intl-name"
                    type="text"
                    required
                    placeholder="Full name on your bank account"
                    value={intlName}
                    onChange={(e) => setIntlName(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="intl-email">Email</label>
                  <input
                    id="intl-email"
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={intlEmail}
                    onChange={(e) => setIntlEmail(e.target.value)}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 10 }}>
                  <div className="form-field">
                    <label htmlFor="intl-amt">Amount</label>
                    <input
                      id="intl-amt"
                      type="number"
                      min={1}
                      required
                      value={intlAmount}
                      onChange={(e) => setIntlAmount(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="intl-cur">Currency</label>
                    <select
                      id="intl-cur"
                      value={intlCurrency}
                      onChange={(e) =>
                        setIntlCurrency(e.target.value as 'XAF' | 'USD' | 'EUR' | 'GBP')
                      }
                    >
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="GBP">GBP</option>
                      <option value="XAF">XAF</option>
                    </select>
                  </div>
                </div>
                <div className="form-field">
                  <label htmlFor="intl-bank">Bank name &amp; country</label>
                  <input
                    id="intl-bank"
                    type="text"
                    required
                    placeholder="e.g. Barclays UK / Chase US"
                    value={intlBankName}
                    onChange={(e) => setIntlBankName(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="intl-ref">IBAN / Account identifier</label>
                  <input
                    id="intl-ref"
                    type="text"
                    required
                    placeholder="IBAN, routing/account reference"
                    value={intlAccountRef}
                    onChange={(e) => setIntlAccountRef(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="intl-msg">Message (optional)</label>
                  <input
                    id="intl-msg"
                    type="text"
                    placeholder="Optional note for the club"
                    value={intlMsg}
                    onChange={(e) => setIntlMsg(e.target.value)}
                  />
                </div>
                <button type="submit" className="society-button" disabled={intlBusy}>
                  {intlBusy ? 'Processing...' : 'Proceed with Contribution'} <ArrowRightIcon />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 3: NON-CASH CONTRIBUTE */}
        {tab === 'contribute' && (
          <div className="connect-grid" style={{ marginTop: 28 }}>
            <div className="portal-card">
              <h3>Contribute Beyond Cash</h3>
              <p style={{ fontSize: 14, marginTop: 8 }}>
                Engineers, alumni, and partner teams help FET AI Club grow just as much through
                resources, mentorship, and open-source code:
              </p>
              <ul className="material-list" style={{ marginTop: 16, marginBottom: 0 }}>
                <li style={{ padding: '12px 0' }}>
                  <a
                    href={CLUB_INFO.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="material-link"
                  >
                    <span>
                      <strong>Contribute Code &amp; Notebooks on GitHub</strong>
                      <span className="material-metadata">
                        Open pull requests, tutorials, datasets, or quiz packs in FET-AI-CLUB.
                      </span>
                    </span>
                    <ExternalLinkIcon size={13} />
                  </a>
                </li>
                <li style={{ padding: '12px 0' }}>
                  <div className="material-link" style={{ cursor: 'default' }}>
                    <span>
                      <strong>Hardware, Sensors &amp; Cloud Credits</strong>
                      <span className="material-metadata">
                        Raspberry Pi kits, GPUs, books, API credits, or workshop internet vouchers.
                      </span>
                    </span>
                  </div>
                </li>
                <li style={{ padding: '12px 0' }}>
                  <div className="material-link" style={{ cursor: 'default' }}>
                    <span>
                      <strong>Mentor Squads or Give a Guest Talk</strong>
                      <span className="material-metadata">
                        Share industry ML experience or review FET Labs demos each term.
                      </span>
                    </span>
                  </div>
                </li>
              </ul>
            </div>

            <div className="portal-card">
              <h3>Offer a Resource or Collaboration</h3>
              {contribNotice && (
                <div
                  className={`portal-alert ${
                    contribNotice.ok ? 'portal-alert--success' : 'portal-alert--error'
                  }`}
                  role={contribNotice.ok ? 'status' : 'alert'}
                  style={{ marginTop: 12 }}
                >
                  {contribNotice.text}
                </div>
              )}
              <form onSubmit={(e) => void handleContribSubmit(e)} style={{ marginTop: 14 }}>
                <div className="form-field">
                  <label htmlFor="c-type">Contribution type</label>
                  <select
                    id="c-type"
                    value={contribType}
                    onChange={(e) => setContribType(e.target.value as ContributionType)}
                  >
                    <option value="equipment">Equipment / Compute Credits</option>
                    <option value="sponsorship">Event / Hackathon Sponsorship</option>
                    <option value="code_content">Guest Talk / Code / Tutorial Content</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="c-name">Your name or organization</label>
                  <input
                    id="c-name"
                    type="text"
                    required
                    value={contribName}
                    onChange={(e) => setContribName(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="c-email">Email</label>
                  <input
                    id="c-email"
                    type="email"
                    required
                    value={contribEmail}
                    onChange={(e) => setContribEmail(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="c-phone">WhatsApp / Phone (optional)</label>
                  <input
                    id="c-phone"
                    type="tel"
                    value={contribPhone}
                    onChange={(e) => setContribPhone(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="c-desc">How would you like to contribute?</label>
                  <textarea
                    id="c-desc"
                    rows={4}
                    required
                    placeholder="Describe the equipment, sponsorship, talk topic, or project..."
                    value={contribDesc}
                    onChange={(e) => setContribDesc(e.target.value)}
                  />
                </div>
                <button type="submit" className="society-button" disabled={contribBusy}>
                  {contribBusy ? 'Sending...' : 'Send Contribution Offer'} <ArrowRightIcon />
                </button>
              </form>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
