// Supabase Edge Function: fapshi-donate
// Handles Fapshi API checkout (MTN MoMo & Orange Money in Cameroon) + server-side status verification.
//
// Required Supabase Edge Function Secrets:
//   FAPSHI_API_USER   = your Fapshi API User
//   FAPSHI_API_KEY    = your Fapshi API Key
// Optional:
//   FAPSHI_ENV        = "live" (default) or "sandbox"
//   DONATE_RETURN_URL = "https://fet-ai-club.tech/donate/"
//
// Deploy in Supabase Dashboard -> Edge Functions -> New Function ("fapshi-donate")
// with Verify JWT turned OFF (public donors + Fapshi webhooks call this endpoint).

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const ALLOWED_ORIGINS = [
  'https://fet-ai-club.tech',
  'https://www.fet-ai-club.tech',
  'https://fet-ai-club.web.app',
  'https://fet-ai-club.firebaseapp.com',
  'http://localhost:5173',
];

function corsHeaders(origin: string | null) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function getFapshiBaseUrl(): string {
  const env = (Deno.env.get('FAPSHI_ENV') ?? 'live').trim().toLowerCase();
  return env === 'sandbox' ? 'https://sandbox.fapshi.com' : 'https://live.fapshi.com';
}

function getReturnUrl(): string {
  return (Deno.env.get('DONATE_RETURN_URL') ?? 'https://fet-ai-club.tech/donate/').trim();
}

async function verifyWithFapshi(
  baseUrl: string,
  apiUser: string,
  apiKey: string,
  transId: string
): Promise<{ status: string; amount?: number } | null> {
  const res = await fetch(`${baseUrl}/payment-status/${encodeURIComponent(transId)}`, {
    method: 'GET',
    headers: {
      apiuser: apiUser,
      apikey: apiKey,
    },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { status?: string; amount?: number };
  return { status: String(data.status ?? '').toUpperCase(), amount: data.amount };
}

async function supabaseRest(path: string, init: RequestInit): Promise<Response> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  return fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      ...(init.headers ?? {}),
    },
  });
}

serve(async (req) => {
  const origin = req.headers.get('origin');
  const headers = { ...corsHeaders(origin), 'Content-Type': 'application/json' };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, message: 'Method not allowed' }), {
      status: 405,
      headers,
    });
  }

  const apiUser = Deno.env.get('FAPSHI_API_USER')?.trim();
  const apiKey = Deno.env.get('FAPSHI_API_KEY')?.trim();
  const baseUrl = getFapshiBaseUrl();

  if (!apiUser || !apiKey) {
    return new Response(
      JSON.stringify({
        ok: false,
        notConfigured: true,
        message:
          'Fapshi checkout is almost ready (API keys not added yet). Please use direct Mobile / Orange Money transfer below and submit your receipt reference.',
      }),
      { status: 503, headers }
    );
  }

  try {
    const body = (await req.json()) as {
      action?: string;
      amount?: number;
      donorName?: string;
      email?: string;
      phone?: string;
      message?: string;
      transId?: string;
      externalId?: string;
      status?: string;
    };

    // 1. Verify status / handle Fapshi webhook safely by re-checking with Fapshi API
    if (body.action === 'verify' || (!body.action && body.transId)) {
      const transId = String(body.transId ?? '').trim();
      if (!transId) {
        return new Response(JSON.stringify({ ok: false, message: 'Missing transId.' }), {
          status: 400,
          headers,
        });
      }

      const verified = await verifyWithFapshi(baseUrl, apiUser, apiKey, transId);
      if (!verified) {
        return new Response(
          JSON.stringify({ ok: false, message: 'Could not verify transaction with Fapshi.' }),
          { status: 502, headers }
        );
      }

      if (verified.status === 'SUCCESSFUL') {
        await supabaseRest(`donations?external_id=eq.${encodeURIComponent(transId)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'verified',
            verified_at: new Date().toISOString(),
            transaction_ref: transId,
          }),
        });
        return new Response(
          JSON.stringify({
            ok: true,
            status: 'verified',
            message: 'Payment confirmed by Fapshi! Thank you for supporting FET AI Club.',
          }),
          { status: 200, headers }
        );
      }

      if (verified.status === 'FAILED' || verified.status === 'EXPIRED') {
        await supabaseRest(`donations?external_id=eq.${encodeURIComponent(transId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'declined' }),
        });
      }

      return new Response(
        JSON.stringify({
          ok: true,
          status: verified.status.toLowerCase(),
          message: `Current payment status: ${verified.status || 'PENDING'}.`,
        }),
        { status: 200, headers }
      );
    }

    // 2. Initiate hosted Fapshi payment (supports both MTN MoMo & Orange Money)
    const amount = Math.round(Number(body.amount ?? 0));
    const donorName = String(body.donorName ?? 'Supporter').trim().slice(0, 120) || 'Supporter';
    const email = String(body.email ?? '').trim().toLowerCase().slice(0, 160);
    const phone = String(body.phone ?? '').trim().slice(0, 40);
    const message = String(body.message ?? '').trim().slice(0, 500);

    if (!Number.isFinite(amount) || amount < 100) {
      return new Response(
        JSON.stringify({ ok: false, message: 'Minimum Fapshi amount is 100 XAF.' }),
        { status: 400, headers }
      );
    }

    const externalId = `fet-ai-${crypto.randomUUID().slice(0, 12)}`;
    const fapshiRes = await fetch(`${baseUrl}/initiate-pay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apiuser: apiUser,
        apikey: apiKey,
      },
      body: JSON.stringify({
        amount,
        ...(email ? { email } : {}),
        redirectUrl: getReturnUrl(),
        externalId,
        userId: externalId,
        message: message || `Support FET AI Club (${donorName})`,
      }),
    });

    const fapshiData = (await fapshiRes.json().catch(() => ({}))) as {
      link?: string;
      transId?: string;
      message?: string;
    };

    if (!fapshiRes.ok || !fapshiData.link) {
      return new Response(
        JSON.stringify({
          ok: false,
          message: fapshiData.message || `Fapshi could not start checkout (${fapshiRes.status}).`,
        }),
        { status: 502, headers }
      );
    }

    const transId = String(fapshiData.transId ?? externalId);

    // Record private pending row in public.donations
    await supabaseRest('donations', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        donor_name: donorName,
        email: email || null,
        phone: phone || null,
        amount,
        currency: 'XAF',
        method: 'fapshi',
        contribution_type: 'monetary',
        transaction_ref: transId,
        external_id: transId,
        message: message || null,
        status: 'pending',
      }),
    });

    return new Response(
      JSON.stringify({
        ok: true,
        link: fapshiData.link,
        transId,
      }),
      { status: 200, headers }
    );
  } catch {
    return new Response(JSON.stringify({ ok: false, message: 'Invalid request body.' }), {
      status: 400,
      headers,
    });
  }
});
