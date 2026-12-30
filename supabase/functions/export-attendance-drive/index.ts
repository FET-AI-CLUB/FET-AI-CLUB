// Supabase Edge Function: export-attendance-drive
// Verifies the caller is an approved Admin/Core member, then saves the session attendance
// Excel (.xlsx) workbook into Google Drive folder 1SicJs4uOgwVPpmBg1AlAKgqtIz6uLFYy.
//
// Required Supabase Edge Function Secrets (configure ONE of the two methods):
//   Method A (Recommended — Google Apps Script Web App under folder owner account):
//     GOOGLE_APPS_SCRIPT_DRIVE_URL = "https://script.google.com/macros/s/.../exec"
//     DRIVE_WEBHOOK_SECRET         = "<same shared secret in Apps Script>" (optional but recommended)
//
//   Method B (Google Cloud Service Account shared as Editor on the Drive folder):
//     GOOGLE_SERVICE_ACCOUNT_JSON  = '{ "client_email": "...", "private_key": "..." }'
//
// Deploy in Supabase Dashboard -> Edge Functions -> New Function ("export-attendance-drive")
// with Verify JWT turned OFF (function verifies the caller JWT directly via Supabase Auth API).

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const DEFAULT_FOLDER_ID = '1SicJs4uOgwVPpmBg1AlAKgqtIz6uLFYy';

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

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function getServiceAccountAccessToken(sa: {
  client_email: string;
  private_key: string;
}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/drive.file',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );

  const signingInput = `${header}.${claim}`;
  const pem = sa.private_key
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const rawKey = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    rawKey.buffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const sig = new Uint8Array(
    await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, new TextEncoder().encode(signingInput))
  );
  const assertion = `${signingInput}.${base64UrlEncode(sig)}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error(`Google OAuth token exchange failed (${tokenRes.status})`);
  }
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) throw new Error('Missing Google access_token');
  return tokenJson.access_token;
}

async function uploadWithServiceAccount(params: {
  saJson: string;
  folderId: string;
  filename: string;
  mimeType: string;
  base64: string;
}): Promise<{ fileId: string; fileUrl: string }> {
  const sa = JSON.parse(params.saJson) as { client_email: string; private_key: string };
  const accessToken = await getServiceAccountAccessToken(sa);

  const fileBytes = Uint8Array.from(atob(params.base64), (c) => c.charCodeAt(0));
  const boundary = `fetai_${crypto.randomUUID()}`;
  const metadataPart = JSON.stringify({
    name: params.filename,
    parents: [params.folderId],
    mimeType: params.mimeType,
  });

  const enc = new TextEncoder();
  const part1 = enc.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n`
  );
  const part2Head = enc.encode(
    `--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`
  );
  const closing = enc.encode(`\r\n--${boundary}--`);

  const body = new Uint8Array(part1.length + part2Head.length + fileBytes.length + closing.length);
  body.set(part1, 0);
  body.set(part2Head, part1.length);
  body.set(fileBytes, part1.length + part2Head.length);
  body.set(closing, part1.length + part2Head.length + fileBytes.length);

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Drive API error (${uploadRes.status}): ${errText.slice(0, 200)}`);
  }

  const created = (await uploadRes.json()) as { id: string; webViewLink?: string };
  return {
    fileId: created.id,
    fileUrl: created.webViewLink || `https://drive.google.com/file/d/${created.id}/view`,
  };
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

  // Verify the caller is an approved Admin or Core Team member
  const authHeader = req.headers.get('authorization') ?? '';
  const apikey = req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  if (!authHeader.startsWith('Bearer ') || !supabaseUrl || !apikey) {
    return new Response(JSON.stringify({ ok: false, message: 'Admin authentication required.' }), {
      status: 401,
      headers,
    });
  }

  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { Authorization: authHeader, apikey },
  });
  if (!userRes.ok) {
    return new Response(JSON.stringify({ ok: false, message: 'Invalid or expired session.' }), {
      status: 401,
      headers,
    });
  }
  const userJson = (await userRes.json()) as { id?: string };
  if (!userJson?.id) {
    return new Response(JSON.stringify({ ok: false, message: 'User not found.' }), {
      status: 401,
      headers,
    });
  }

  const profileRes = await fetch(
    `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(userJson.id)}&select=role,status`,
    { headers: { Authorization: authHeader, apikey } }
  );
  if (!profileRes.ok) {
    return new Response(JSON.stringify({ ok: false, message: 'Could not verify admin role.' }), {
      status: 403,
      headers,
    });
  }
  const profiles = (await profileRes.json()) as Array<{ role?: string; status?: string }>;
  const prof = profiles?.[0];
  if (!prof || prof.status !== 'approved' || (prof.role !== 'admin' && prof.role !== 'core')) {
    return new Response(
      JSON.stringify({ ok: false, message: 'Only approved Admin or Core Team accounts can export to Drive.' }),
      { status: 403, headers }
    );
  }

  try {
    const body = (await req.json()) as {
      filename?: string;
      mimeType?: string;
      base64?: string;
      folderId?: string;
    };

    const filename = (body.filename ?? '').trim().slice(0, 140);
    const mimeType =
      (body.mimeType ?? '').trim() ||
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const base64 = (body.base64 ?? '').trim();
    const folderId = (body.folderId ?? '').trim() || DEFAULT_FOLDER_ID;

    if (!filename || !base64 || base64.length > 4_000_000) {
      return new Response(
        JSON.stringify({ ok: false, message: 'Invalid or missing Excel file payload.' }),
        { status: 400, headers }
      );
    }

    const appsScriptUrl = Deno.env.get('GOOGLE_APPS_SCRIPT_DRIVE_URL')?.trim();
    const webhookSecret = Deno.env.get('DRIVE_WEBHOOK_SECRET')?.trim() ?? '';
    const serviceAccountJson = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_JSON')?.trim();

    if (appsScriptUrl) {
      const gsRes = await fetch(appsScriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: webhookSecret,
          folderId,
          filename,
          mimeType,
          base64,
        }),
      });
      const gsText = await gsRes.text();
      let gsData: { ok?: boolean; fileUrl?: string; fileId?: string; message?: string } = {};
      try {
        gsData = JSON.parse(gsText);
      } catch {
        return new Response(
          JSON.stringify({
            ok: false,
            message: `Google Apps Script returned unexpected response (${gsRes.status}).`,
          }),
          { status: 502, headers }
        );
      }

      if (!gsRes.ok || !gsData.ok) {
        return new Response(
          JSON.stringify({
            ok: false,
            message: gsData.message || `Google Drive upload failed (${gsRes.status}).`,
          }),
          { status: 502, headers }
        );
      }

      return new Response(
        JSON.stringify({
          ok: true,
          fileId: gsData.fileId,
          fileUrl: gsData.fileUrl || `https://drive.google.com/drive/folders/${folderId}`,
          filename,
          message: `Saved "${filename}" to Google Drive!`,
        }),
        { status: 200, headers }
      );
    }

    if (serviceAccountJson) {
      const uploaded = await uploadWithServiceAccount({
        saJson: serviceAccountJson,
        folderId,
        filename,
        mimeType,
        base64,
      });
      return new Response(
        JSON.stringify({
          ok: true,
          fileId: uploaded.fileId,
          fileUrl: uploaded.fileUrl,
          filename,
          message: `Saved "${filename}" to Google Drive!`,
        }),
        { status: 200, headers }
      );
    }

    return new Response(
      JSON.stringify({
        ok: false,
        notConfigured: true,
        message:
          'Google Drive upload is not connected in Supabase yet (missing GOOGLE_APPS_SCRIPT_DRIVE_URL secret).',
      }),
      { status: 503, headers }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        message: err instanceof Error ? err.message : 'Unexpected Drive export error.',
      }),
      { status: 500, headers }
    );
  }
});
