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
  'https://fet-ai-club.web.app',
  'https://fet-ai-club.firebaseapp.com',
  'http://localhost:5173',
];

function corsHeaders(origin: string | null) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'content-type, authorization',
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
            'You are FET AI, the official assistant for the FET Artificial Intelligence Club (University of Buea). Keep replies concise, helpful, and accurate.',
        },
      ],
    };

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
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

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return new Response(JSON.stringify({ error: 'Upstream AI error', detail: errText.slice(0, 300) }), {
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
