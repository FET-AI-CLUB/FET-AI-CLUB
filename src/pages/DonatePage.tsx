import { type FormEvent, useEffect, useState } from 'react';
import { ArrowRightIcon, ExternalLinkIcon } from '../components/Icons';
import { OrbitalField } from '../components/OrbitalField';
import { CLUB_INFO, DONATION_INFO } from '../data/clubData';
import { useLocation } from '../router/Router';
import {
  donationService,
  type ContributionType,
  type DonationMethod,
} from '../services/donationService';

type DonateTab = 'cameroon' | 'international' | 'contribute';

const PRESET_XAF = [1000, 2500, 5000, 10000, 25000];

const REMITTANCE_APPS = [
  {
    name: 'Sendwave',
    detail: 'US, UK, Canada & Europe → Cameroon mobile wallet',
    url: 'https://www.sendwave.com/',
  },
  {
    name: 'TapTap Send',
    detail: 'Fast card transfers from abroad straight to Cameroon',
    url: 'https://www.taptapsend.com/',
  },
  {
    name: 'WorldRemit',
    detail: 'Visa / Mastercard / bank → Mobile Money in XAF',
    url: 'https://www.worldremit.com/',
  },
  {
    name: 'Remitly',
    detail: 'International debit/credit card → Cameroon mobile pickup',
    url: 'https://www.remitly.com/',
  },
];

export function DonatePage() {
  const { search } = useLocation();
  const [tab, setTab] = useState<DonateTab>('cameroon');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Fapshi checkout state
  const [selectedXaf, setSelectedXaf] = useState<number>(5000);
  const [customXaf, setCustomXaf] = useState('');
  const [fapshiName, setFapshiName] = useState('');
  const [fapshiEmail, setFapshiEmail] = useState('');
  const [fapshiPhone, setFapshiPhone] = useState('');
  const [fapshiMsg, setFapshiMsg] = useState('');
  const [fapshiBusy, setFapshiBusy] = useState(false);
  const [fapshiNotice, setFapshiNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Receipt / pledge confirmation state
  const [pledgeName, setPledgeName] = useState('');
  const [pledgeEmail, setPledgeEmail] = useState('');
  const [pledgePhone, setPledgePhone] = useState('');
  const [pledgeAmount, setPledgeAmount] = useState('5000');
  const [pledgeCurrency, setPledgeCurrency] = useState<'XAF' | 'USD' | 'EUR' | 'GBP'>('XAF');
  const [pledgeMethod, setPledgeMethod] = useState<DonationMethod>('orange_money');
  const [pledgeRef, setPledgeRef] = useState('');
  const [pledgeMessage, setPledgeMessage] = useState('');
  const [pledgeBusy, setPledgeBusy] = useState(false);
  const [pledgeNotice, setPledgeNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Non-cash contribution state
  const [contribType, setContribType] = useState<ContributionType>('equipment');
  const [contribName, setContribName] = useState('');
  const [contribEmail, setContribEmail] = useState('');
  const [contribPhone, setContribPhone] = useState('');
  const [contribDesc, setContribDesc] = useState('');
  const [contribBusy, setContribBusy] = useState(false);
  const [contribNotice, setContribNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Handle return redirect from Fapshi (?transId=...)
  useEffect(() => {
    const params = new URLSearchParams(search);
    const transId = params.get('transId');
    if (!transId) return;

    let active = true;
    setFapshiNotice({ ok: true, text: 'Verifying your Fapshi payment...' });
    donationService.verifyFapshiTransaction(transId).then((res) => {
      if (!active) return;
      setFapshiNotice({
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

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleFapshiSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFapshiNotice(null);
    if (effectiveAmount < 100) {
      setFapshiNotice({ ok: false, text: 'Please select or enter at least 100 XAF.' });
      return;
    }

    setFapshiBusy(true);
    const res = await donationService.initiateFapshiCheckout({
      amount: effectiveAmount,
      donorName: fapshiName || 'Supporter',
      email: fapshiEmail,
      phone: fapshiPhone,
      message: fapshiMsg,
    });
    setFapshiBusy(false);

    if (res.ok && res.link) {
      window.location.href = res.link;
      return;
    }

    setFapshiNotice({ ok: false, text: res.message });
  };

  const handlePledgeSubmit = async (e: FormEvent, defaultMethod: DonationMethod) => {
    e.preventDefault();
    setPledgeNotice(null);
    setPledgeBusy(true);
    const res = await donationService.submitPledge({
      donorName: pledgeName,
      email: pledgeEmail,
      phone: pledgePhone,
      amount: Number(pledgeAmount) || 0,
      currency: pledgeCurrency,
      method: defaultMethod === 'international_remit' ? 'international_remit' : pledgeMethod,
      contributionType: 'monetary',
      transactionRef: pledgeRef,
      message: pledgeMessage,
    });
    setPledgeBusy(false);
    setPledgeNotice({ ok: res.ok, text: res.message });

    if (res.ok) {
      setPledgeName('');
      setPledgeEmail('');
      setPledgePhone('');
      setPledgeRef('');
      setPledgeMessage('');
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
            onClick={() => {
              setTab('cameroon');
              setPledgeCurrency('XAF');
            }}
          >
            Cameroon (Fapshi · MoMo / Orange)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'international'}
            className={`filter-pill${tab === 'international' ? ' filter-pill--active' : ''}`}
            onClick={() => {
              setTab('international');
              setPledgeCurrency('USD');
            }}
          >
            International (Cards → Mobile Money)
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

        {/* TAB 1: CAMEROON (FAPSHI + DIRECT RECEIPT) */}
        {tab === 'cameroon' && (
          <div className="connect-grid" style={{ marginTop: 28 }}>
            <div className="portal-card">
              <h3>Instant Checkout via Fapshi (MTN MoMo &amp; Orange Money)</h3>
              <p style={{ fontSize: 14, marginTop: 6 }}>
                Pay securely in XAF using either <strong>MTN Mobile Money</strong> or{' '}
                <strong>Orange Money</strong>.
              </p>

              {fapshiNotice && (
                <div
                  className={`portal-alert ${
                    fapshiNotice.ok ? 'portal-alert--success' : 'portal-alert--error'
                  }`}
                  role={fapshiNotice.ok ? 'status' : 'alert'}
                  style={{ marginTop: 14 }}
                >
                  {fapshiNotice.text}
                </div>
              )}

              <form onSubmit={(e) => void handleFapshiSubmit(e)} style={{ marginTop: 18 }}>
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
                  <label htmlFor="fapshi-custom">Custom amount (XAF, min 100)</label>
                  <input
                    id="fapshi-custom"
                    type="number"
                    min={100}
                    placeholder={`Selected: ${selectedXaf} XAF`}
                    value={customXaf}
                    onChange={(e) => setCustomXaf(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="fapshi-name">Your name (or Anonymous)</label>
                  <input
                    id="fapshi-name"
                    type="text"
                    required
                    placeholder="e.g. Amina N."
                    value={fapshiName}
                    onChange={(e) => setFapshiName(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="fapshi-email">Email (optional, for receipt)</label>
                  <input
                    id="fapshi-email"
                    type="email"
                    placeholder="you@example.com"
                    value={fapshiEmail}
                    onChange={(e) => setFapshiEmail(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="fapshi-phone">Phone number (optional)</label>
                  <input
                    id="fapshi-phone"
                    type="tel"
                    placeholder="e.g. 670 000 000"
                    value={fapshiPhone}
                    onChange={(e) => setFapshiPhone(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="fapshi-msg">Note (optional)</label>
                  <input
                    id="fapshi-msg"
                    type="text"
                    placeholder="e.g. For workshop internet or HackAI"
                    value={fapshiMsg}
                    onChange={(e) => setFapshiMsg(e.target.value)}
                  />
                </div>

                <button type="submit" className="society-button" disabled={fapshiBusy}>
                  {fapshiBusy
                    ? 'Starting checkout...'
                    : `Donate ${effectiveAmount.toLocaleString()} XAF via Fapshi`}{' '}
                  <ArrowRightIcon />
                </button>
              </form>
            </div>

            <div>
              <div className="portal-card" style={{ marginBottom: 22 }}>
                <h3>Direct Mobile / Orange Money Transfer (0% Fee)</h3>
                <p style={{ fontSize: 13.5, marginTop: 6 }}>
                  Prefer sending directly from your phone? Transfer to the official club collection
                  account below and confirm your receipt reference.
                </p>

                <div className="portal-modal__details" style={{ marginTop: 14 }}>
                  <div>
                    <span>Country</span>
                    <strong>Cameroon (+237)</strong>
                  </div>
                  <div>
                    <span>Phone Number</span>
                    <strong>{DONATION_INFO.phoneLocal}</strong>
                  </div>
                  <div>
                    <span>Registered Name</span>
                    <strong>{DONATION_INFO.accountName}</strong>
                  </div>
                </div>

                <div className="address-box" style={{ marginTop: 14 }}>
                  <code>{DONATION_INFO.phoneInternational}</code>
                  <button
                    type="button"
                    onClick={() => void copyText(DONATION_INFO.phoneLocal, 'phone')}
                  >
                    {copiedKey === 'phone' ? 'Copied' : 'Copy number'}
                  </button>
                </div>
                <div className="address-box" style={{ marginTop: 10 }}>
                  <code>{DONATION_INFO.accountName}</code>
                  <button
                    type="button"
                    onClick={() => void copyText(DONATION_INFO.accountName, 'name')}
                  >
                    {copiedKey === 'name' ? 'Copied' : 'Copy name'}
                  </button>
                </div>
              </div>

              <div className="portal-card">
                <h3>I&apos;ve Sent a Direct Transfer</h3>
                {pledgeNotice && (
                  <div
                    className={`portal-alert ${
                      pledgeNotice.ok ? 'portal-alert--success' : 'portal-alert--error'
                    }`}
                    role={pledgeNotice.ok ? 'status' : 'alert'}
                    style={{ marginTop: 12 }}
                  >
                    {pledgeNotice.text}
                  </div>
                )}
                <form
                  onSubmit={(e) => void handlePledgeSubmit(e, pledgeMethod)}
                  style={{ marginTop: 14 }}
                >
                  <div className="form-field">
                    <label htmlFor="pl-name">Your name (or Anonymous)</label>
                    <input
                      id="pl-name"
                      type="text"
                      required
                      value={pledgeName}
                      onChange={(e) => setPledgeName(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="pl-amount">Amount sent (XAF)</label>
                    <input
                      id="pl-amount"
                      type="number"
                      min={1}
                      required
                      value={pledgeAmount}
                      onChange={(e) => setPledgeAmount(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="pl-method">Network used</label>
                    <select
                      id="pl-method"
                      value={pledgeMethod}
                      onChange={(e) => setPledgeMethod(e.target.value as DonationMethod)}
                    >
                      <option value="orange_money">Orange Money</option>
                      <option value="mtn_momo">MTN Mobile Money</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="pl-ref">Transaction ID / SMS reference</label>
                    <input
                      id="pl-ref"
                      type="text"
                      required
                      placeholder="From your confirmation SMS"
                      value={pledgeRef}
                      onChange={(e) => setPledgeRef(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="pl-msg">Message (optional)</label>
                    <input
                      id="pl-msg"
                      type="text"
                      value={pledgeMessage}
                      onChange={(e) => setPledgeMessage(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="society-button" disabled={pledgeBusy}>
                    {pledgeBusy ? 'Submitting...' : 'Confirm Transfer'} <ArrowRightIcon />
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: INTERNATIONAL -> MOBILE MONEY */}
        {tab === 'international' && (
          <div className="connect-grid" style={{ marginTop: 28 }}>
            <div className="portal-card">
              <h3>Send from Abroad with Visa / Mastercard → Mobile Money</h3>
              <p style={{ fontSize: 14, marginTop: 8 }}>
                Because FET AI Club uses a Cameroon mobile wallet (no bank account yet), diaspora
                and international supporters can pay by <strong>card or bank transfer</strong> using
                any remittance app below — funds arrive directly in XAF:
              </p>

              <div className="portal-modal__details" style={{ marginTop: 16 }}>
                <div>
                  <span>Country</span>
                  <strong>Cameroon (+237)</strong>
                </div>
                <div>
                  <span>Recipient Number</span>
                  <strong>{DONATION_INFO.phoneInternational}</strong>
                </div>
                <div>
                  <span>Exact Name</span>
                  <strong>{DONATION_INFO.accountName}</strong>
                </div>
                <div>
                  <span>Delivery Method</span>
                  <strong>Mobile Wallet (Orange Money / Mobile Money)</strong>
                </div>
              </div>

              <div className="address-box" style={{ marginTop: 14 }}>
                <code>{DONATION_INFO.phoneInternational}</code>
                <button
                  type="button"
                  onClick={() => void copyText(DONATION_INFO.phoneInternational, 'intl-phone')}
                >
                  {copiedKey === 'intl-phone' ? 'Copied' : 'Copy number'}
                </button>
              </div>

              <ul className="material-list" style={{ marginTop: 20, marginBottom: 0 }}>
                {REMITTANCE_APPS.map((app) => (
                  <li key={app.name} style={{ padding: '12px 0' }}>
                    <a
                      href={app.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="material-link"
                    >
                      <span>
                        <strong>{app.name}</strong>
                        <span className="material-metadata">{app.detail}</span>
                      </span>
                      <ExternalLinkIcon size={13} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="portal-card" style={{ alignSelf: 'start' }}>
              <h3>Log Your International Contribution</h3>
              <p style={{ fontSize: 13.5, marginTop: 6 }}>
                After sending via Sendwave, TapTap Send, WorldRemit, or Remitly, share your
                reference here so our treasurer can verify and acknowledge it privately.
              </p>
              {pledgeNotice && (
                <div
                  className={`portal-alert ${
                    pledgeNotice.ok ? 'portal-alert--success' : 'portal-alert--error'
                  }`}
                  role={pledgeNotice.ok ? 'status' : 'alert'}
                  style={{ marginTop: 12 }}
                >
                  {pledgeNotice.text}
                </div>
              )}
              <form
                onSubmit={(e) => void handlePledgeSubmit(e, 'international_remit')}
                style={{ marginTop: 14 }}
              >
                <div className="form-field">
                  <label htmlFor="intl-name">Your name (or Anonymous)</label>
                  <input
                    id="intl-name"
                    type="text"
                    required
                    value={pledgeName}
                    onChange={(e) => setPledgeName(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="intl-email">Email (optional)</label>
                  <input
                    id="intl-email"
                    type="email"
                    value={pledgeEmail}
                    onChange={(e) => setPledgeEmail(e.target.value)}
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
                      value={pledgeAmount}
                      onChange={(e) => setPledgeAmount(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="intl-cur">Currency</label>
                    <select
                      id="intl-cur"
                      value={pledgeCurrency}
                      onChange={(e) =>
                        setPledgeCurrency(e.target.value as 'XAF' | 'USD' | 'EUR' | 'GBP')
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
                  <label htmlFor="intl-ref">Transfer reference / App used</label>
                  <input
                    id="intl-ref"
                    type="text"
                    required
                    placeholder="e.g. TapTap Send #123456"
                    value={pledgeRef}
                    onChange={(e) => setPledgeRef(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="intl-msg">Message (optional)</label>
                  <input
                    id="intl-msg"
                    type="text"
                    value={pledgeMessage}
                    onChange={(e) => setPledgeMessage(e.target.value)}
                  />
                </div>
                <button type="submit" className="society-button" disabled={pledgeBusy}>
                  {pledgeBusy ? 'Submitting...' : 'Submit Transfer Confirmation'} <ArrowRightIcon />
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
