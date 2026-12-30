// Supabase Edge Function: fet-ai-chat
// Keeps GEMINI_API_KEY safely on the server (never exposed in the browser bundle).
//
// Deploy later with:
//   supabase secrets set GEMINI_API_KEY="YOUR_KEY_FROM_GOOGLE_AI_STUDIO"
//   supabase functions deploy fet-ai-chat --no-verify-jwt
// Then set in .env (and rebuild):
//   VITE_FET_AI_PROXY_URL=https://fnaoljdcqairhqnnkizv.supabase.co/functions/v1/fet-ai-chat

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const ALLOWED_ORIGINS = [
  'https://fet-ai-club.tech',
  'https://www.fet-ai-club.tech',
  'https://fet-ai-club.web.app',
  'https://fet-ai-club.firebaseapp.com',
  'http://localhost:5173',
];

// Simple per-instance rate limiter: 12 requests per minute per client IP
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 12;
const ipBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(req: Request): { allowed: boolean; retryAfterSec: number } {
  const forwarded = req.headers.get('x-forwarded-for') ?? '';
  const ip = forwarded.split(',')[0].trim() || req.headers.get('cf-connecting-ip') || 'unknown';
  const now = Date.now();
  const entry = ipBuckets.get(ip);

  if (!entry || now >= entry.resetAt) {
    ipBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    // Prune stale buckets occasionally to keep memory bounded
    if (ipBuckets.size > 500) {
      for (const [k, v] of ipBuckets) {
        if (now >= v.resetAt) ipBuckets.delete(k);
      }
    }
    return { allowed: true, retryAfterSec: 0 };
  }

  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function corsHeaders(origin: string | null) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

serve(async (req) => {
  const origin = req.headers.get('origin');
  const headers = { ...corsHeaders(origin), 'Content-Type': 'application/json' };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
  }

  const rl = checkRateLimit(req);
  if (!rl.allowed) {
    return new Response(
      JSON.stringify({
        error: 'Rate limit reached. Please wait a moment and try again.',
        retryAfterSec: rl.retryAfterSec,
      }),
      {
        status: 429,
        headers: { ...headers, 'Retry-After': String(rl.retryAfterSec) },
      }
    );
  }

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured' }), {
      status: 503,
      headers,
    });
  }

  try {
    const body = (await req.json()) as {
      message?: string;
      history?: ChatTurn[];
      systemContext?: string;
    };

    const message = (body.message ?? '').trim().slice(0, 600);
    if (!message) {
      return new Response(JSON.stringify({ error: 'Message is required' }), { status: 400, headers });
    }

    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const contents = [
      ...history.map((turn) => ({
        role: turn.role === 'user' ? 'user' : 'model',
        parts: [{ text: String(turn.text ?? '').slice(0, 1000) }],
      })),
      { role: 'user', parts: [{ text: message }] },
    ];

    const systemInstruction = {
      parts: [
        {
          text:
            String(body.systemContext ?? '').slice(0, 12000) ||
            'You are Sigma, the official AI assistant for the FET Artificial Intelligence Club (University of Buea). Keep replies concise, helpful, and accurate.',
        },
      ],
    };

    const models = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.5-flash'];
    let geminiRes: Response | null = null;
    let lastErrText = '';

    for (const model of models) {
      geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: systemInstruction,
            contents,
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 450,
            },
          }),
        }
      );

      if (geminiRes.ok) break;
      lastErrText = await geminiRes.text();
      if (geminiRes.status !== 404 && geminiRes.status !== 429) {
        return new Response(JSON.stringify({ error: 'Upstream AI error', detail: lastErrText.slice(0, 300) }), {
          status: 502,
          headers,
        });
      }
    }

    if (!geminiRes) {
      return new Response(JSON.stringify({ error: 'Upstream AI unavailable' }), { status: 502, headers });
    }

    if (geminiRes.status === 429) {
      return new Response(
        JSON.stringify({ error: 'AI service is busy right now. Please try again shortly.' }),
        { status: 429, headers: { ...headers, 'Retry-After': '30' } }
      );
    }

    if (!geminiRes.ok) {
      return new Response(JSON.stringify({ error: 'Upstream AI error', detail: lastErrText.slice(0, 300) }), {
        status: 502,
        headers,
      });
    }

    const geminiData = await geminiRes.json();
    const reply =
      geminiData?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? '')
        .join('')
        .trim() ?? '';

    return new Response(JSON.stringify({ reply }), { status: 200, headers });
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request body' }), { status: 400, headers });
  }
});
