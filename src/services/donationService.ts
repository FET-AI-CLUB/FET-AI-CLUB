import { supabase } from '../lib/supabase';

export type DonationMethod =
  | 'fapshi'
  | 'mtn_momo'
  | 'orange_money'
  | 'international_remit'
  | 'in_kind'
  | 'other';

export type ContributionType = 'monetary' | 'equipment' | 'sponsorship' | 'code_content';
export type DonationStatus = 'pending' | 'verified' | 'declined';

export interface DonationRecord {
  id: string;
  donorName: string;
  email: string;
  phone: string;
  amount: number;
  currency: string;
  method: DonationMethod;
  contributionType: ContributionType;
  transactionRef: string;
  externalId: string;
  message: string;
  status: DonationStatus;
  createdAt: string;
  verifiedAt?: string;
}

export interface DonationPledgeInput {
  donorName: string;
  email?: string;
  phone?: string;
  amount: number;
  currency: 'XAF' | 'USD' | 'EUR' | 'GBP';
  method: DonationMethod;
  contributionType: ContributionType;
  transactionRef?: string;
  message?: string;
}

function mapDonationRow(row: Record<string, unknown>): DonationRecord {
  return {
    id: String(row.id),
    donorName: String(row.donor_name ?? 'Supporter'),
    email: row.email ? String(row.email) : '',
    phone: row.phone ? String(row.phone) : '',
    amount: Number(row.amount ?? 0),
    currency: String(row.currency ?? 'XAF'),
    method: (row.method as DonationMethod) ?? 'other',
    contributionType: (row.contribution_type as ContributionType) ?? 'monetary',
    transactionRef: row.transaction_ref ? String(row.transaction_ref) : '',
    externalId: row.external_id ? String(row.external_id) : '',
    message: row.message ? String(row.message) : '',
    status: (row.status as DonationStatus) ?? 'pending',
    createdAt: String(row.created_at ?? new Date().toISOString()),
    verifiedAt: row.verified_at ? String(row.verified_at) : undefined,
  };
}

function getFapshiEndpoint(): string | null {
  const custom = (import.meta.env.VITE_FAPSHI_FUNCTION_URL as string | undefined)?.trim();
  if (custom) return custom;
  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  if (!supabaseUrl) return null;
  return `${supabaseUrl.replace(/\/$/, '')}/functions/v1/fapshi-donate`;
}

export const donationService = {
  async initiateFapshiCheckout(input: {
    amount: number;
    donorName: string;
    email?: string;
    phone?: string;
    message?: string;
  }): Promise<{ ok: boolean; link?: string; transId?: string; notConfigured?: boolean; message: string }> {
    const endpoint = getFapshiEndpoint();
    const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
    if (!endpoint || !anonKey) {
      return {
        ok: false,
        notConfigured: true,
        message: 'Fapshi checkout is not configured yet. Please use direct Mobile / Orange Money transfer below.',
      };
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        body: JSON.stringify({
          action: 'initiate',
          amount: Math.round(input.amount),
          donorName: input.donorName.trim() || 'Supporter',
          email: input.email?.trim() || '',
          phone: input.phone?.trim() || '',
          message: input.message?.trim() || '',
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        link?: string;
        transId?: string;
        notConfigured?: boolean;
        message?: string;
      };

      if (res.ok && data.ok && data.link) {
        return {
          ok: true,
          link: data.link,
          transId: data.transId,
          message: 'Redirecting to Fapshi secure checkout...',
        };
      }

      return {
        ok: false,
        notConfigured: Boolean(data.notConfigured || res.status === 404 || res.status === 503),
        message:
          data.message ||
          'Fapshi checkout is temporarily unavailable. You can send directly to the club number below.',
      };
    } catch {
      return {
        ok: false,
        notConfigured: true,
        message: 'Could not reach Fapshi checkout right now. Please use direct transfer below.',
      };
    }
  },

  async verifyFapshiTransaction(transId: string): Promise<{ ok: boolean; status?: string; message: string }> {
    const endpoint = getFapshiEndpoint();
    const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
    if (!endpoint || !anonKey) {
      return { ok: false, message: 'Verification endpoint unavailable.' };
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        body: JSON.stringify({ action: 'verify', transId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        status?: string;
        message?: string;
      };
      return {
        ok: Boolean(res.ok && data.ok),
        status: data.status,
        message: data.message ?? 'Checked payment status.',
      };
    } catch {
      return { ok: false, message: 'Could not verify transaction status right now.' };
    }
  },

  async submitPledge(input: DonationPledgeInput): Promise<{ ok: boolean; message: string }> {
    if (!supabase) {
      return { ok: false, message: 'Contribution service is temporarily unavailable.' };
    }

    const { data, error } = await supabase.rpc('submit_donation_pledge', {
      p_donor_name: input.donorName.trim(),
      p_email: input.email?.trim() || null,
      p_phone: input.phone?.trim() || null,
      p_amount: input.amount,
      p_currency: input.currency,
      p_method: input.method,
      p_contribution_type: input.contributionType,
      p_transaction_ref: input.transactionRef?.trim() || null,
      p_message: input.message?.trim() || null,
    });

    if (error) {
      return { ok: false, message: error.message || 'Could not submit contribution.' };
    }

    const res = data as { ok?: boolean; message?: string } | null;
    return {
      ok: Boolean(res?.ok),
      message:
        res?.message ?? 'Thank you! Your contribution has been recorded privately for verification.',
    };
  },

  // ---------- Admin-Only Private Ledger ----------
  async getAllDonationsForAdmin(): Promise<DonationRecord[]> {
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('donations')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return (data as Array<Record<string, unknown>>).map(mapDonationRow);
  },

  async updateDonationStatus(id: string, status: DonationStatus): Promise<boolean> {
    if (!supabase) return false;
    const payload: Record<string, unknown> = { status };
    if (status === 'verified') payload.verified_at = new Date().toISOString();
    const { error } = await supabase.from('donations').update(payload).eq('id', id);
    return !error;
  },

  async deleteDonation(id: string): Promise<boolean> {
    if (!supabase) return false;
    const { error } = await supabase.from('donations').delete().eq('id', id);
    return !error;
  },
};
