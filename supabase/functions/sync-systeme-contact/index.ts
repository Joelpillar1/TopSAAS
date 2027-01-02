import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const SYSTEME_API_BASE = 'https://api.systeme.io/api';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface SystemeContact {
  id: number;
  email: string;
}

function parseFirstName(fullName?: string | null): string | null {
  const trimmed = String(fullName || '').trim();
  if (!trimmed) return null;
  return trimmed.split(/\s+/)[0] || null;
}

function parseTagId(raw?: string): number | null {
  if (!raw) return null;
  const num = Number(raw.trim());
  return Number.isInteger(num) && num > 0 ? num : null;
}

async function systemeFetch(
  path: string,
  apiKey: string,
  init: RequestInit = {}
): Promise<Response> {
  return await fetch(`${SYSTEME_API_BASE}${path}`, {
    ...init,
    headers: {
      'X-API-Key': apiKey,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
}

async function findContactByEmail(
  email: string,
  apiKey: string
): Promise<SystemeContact | null> {
  const res = await systemeFetch(
    `/contacts?email=${encodeURIComponent(email)}`,
    apiKey,
    { method: 'GET' }
  );
  if (!res.ok) return null;
  const data = await res.json();
  const items = Array.isArray(data?.items) ? data.items : [];
  return items.length > 0 ? (items[0] as SystemeContact) : null;
}

async function upsertContact(
  email: string,
  fullName: string | null,
  apiKey: string
): Promise<SystemeContact> {
  const existing = await findContactByEmail(email, apiKey);
  if (existing) return existing;

  const firstName = parseFirstName(fullName);
  const payload: Record<string, unknown> = {
    email,
    locale: 'en',
  };
  if (firstName) {
    payload.fields = [{ slug: 'first_name', value: firstName }];
  }

  const createRes = await systemeFetch('/contacts', apiKey, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (createRes.ok) {
    return (await createRes.json()) as SystemeContact;
  }

  // Handle race condition where contact was created concurrently
  if (createRes.status === 422 || createRes.status === 409) {
    const retryExisting = await findContactByEmail(email, apiKey);
    if (retryExisting) return retryExisting;
  }

  const errText = await createRes.text();
  throw new Error(`Systeme.io create contact failed (${createRes.status}): ${errText}`);
}

async function addTag(contactId: number, tagId: number, apiKey: string): Promise<void> {
  const res = await systemeFetch(`/contacts/${contactId}/tags`, apiKey, {
    method: 'POST',
    body: JSON.stringify({ tagId }),
  });
  // 204/200/201 are success; 422 can mean tag is already attached
  if (!res.ok && res.status !== 422) {
    const errText = await res.text();
    throw new Error(`Systeme.io add tag ${tagId} failed (${res.status}): ${errText}`);
  }
}

async function removeTag(contactId: number, tagId: number, apiKey: string): Promise<void> {
  const res = await systemeFetch(`/contacts/${contactId}/tags/${tagId}`, apiKey, {
    method: 'DELETE',
  });
  // 204/200 are success; 404 means tag wasn't attached
  if (!res.ok && res.status !== 404) {
    const errText = await res.text();
    throw new Error(`Systeme.io remove tag ${tagId} failed (${res.status}): ${errText}`);
  }
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get('SYSTEME_API_KEY')?.trim();
    if (!apiKey) {
      return new Response(
        JSON.stringify({ ok: false, skipped: true, reason: 'SYSTEME_API_KEY not configured' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();

    // Supports both Supabase Database Webhook payloads (record.email) and direct calls ({ email })
    const rawEmail = body?.record?.email ?? body?.email ?? '';
    const email = String(rawEmail).trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Valid email is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const fullName = body?.record?.full_name ?? body?.fullName ?? null;
    const action = String(body?.action || 'signup').toLowerCase();

    const freeTagId = parseTagId(Deno.env.get('SYSTEME_FREE_TAG_ID'));
    const proTagId = parseTagId(Deno.env.get('SYSTEME_PRO_TAG_ID'));
    const dirSubTagId = parseTagId(Deno.env.get('SYSTEME_DIRECTORY_SUBMISSION_TAG_ID'));
    const newsletterTagId = parseTagId(Deno.env.get('SYSTEME_NEWSLETTER_TAG_ID'));

    const contact = await upsertContact(email, fullName, apiKey);

    if (action === 'mark_pro') {
      if (freeTagId) await removeTag(contact.id, freeTagId, apiKey);
      if (proTagId) await addTag(contact.id, proTagId, apiKey);
    } else if (action === 'directory_submission') {
      // Keep directory submission customers separated from general free_user signups
      if (dirSubTagId) await addTag(contact.id, dirSubTagId, apiKey);
    } else if (action === 'newsletter') {
      // Keep buyer newsletter subscribers separated from founder signups
      if (newsletterTagId) await addTag(contact.id, newsletterTagId, apiKey);
    } else {
      if (freeTagId) await addTag(contact.id, freeTagId, apiKey);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        contactId: contact.id,
        email: contact.email,
        action,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('sync-systeme-contact error:', err);
    return new Response(
      JSON.stringify({ ok: false, error: (err as Error)?.message || 'Internal Server Error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
