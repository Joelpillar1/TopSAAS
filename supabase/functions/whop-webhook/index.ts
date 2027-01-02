import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, webhook-id, webhook-timestamp, webhook-signature',
};

const DIRECTORY_SUBMISSION_STARTER_PLAN_ID = 'plan_pfW5NEKjg49YN';
const DIRECTORY_SUBMISSION_GROWTH_PLAN_ID = 'plan_PKnNiuXYT8Ek4';
const DIRECTORY_SUBMISSION_PRIORITY_PLAN_ID = 'plan_2QS8d0kOv6uCt';
const VERIFIED_LAUNCH_PROMO_PLAN_ID = 'plan_B4wY8ei9eab1S';
const VERIFIED_LAUNCH_STANDARD_PLAN_ID = 'plan_weg76xbB1yJCO';
const SPONSOR_PLAN_IDS = new Set([
  'plan_Ux5pdAxT3WN7D', // 1-week sidebar sponsor
  'plan_bUdLJ46TGXi2C', // 1-month sidebar sponsor
  'plan_SMad32AkVoMeu', // 3-month sidebar sponsor
  'plan_2uumEoGYQUKtb', // 1-year sidebar sponsor
  'plan_GlElOrUKyLY2e', // SaaS Ideas monthly sponsor
]);

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/**
 * Verifies a Whop Standard Webhooks HMAC-SHA256 signature.
 * Whop secrets (ws_...) are used as raw UTF-8 bytes per Whop docs.
 */
async function verifyWhopSignature(
  secret: string,
  rawBody: string,
  headers: Headers
): Promise<{ valid: boolean; reason?: string }> {
  const msgId = headers.get('webhook-id') || '';
  const timestamp = headers.get('webhook-timestamp') || '';
  const sigHeader = headers.get('webhook-signature') || '';

  if (!msgId || !timestamp || !sigHeader) {
    return { valid: false, reason: 'Missing webhook signature headers' };
  }

  const tsNum = Number(timestamp);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) {
    return { valid: false, reason: 'Webhook timestamp outside 5-minute tolerance' };
  }

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signedContent = `${msgId}.${timestamp}.${rawBody}`;
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(signedContent));
  const computedBytes = new Uint8Array(mac);
  const computedB64 = bytesToBase64(computedBytes);

  const candidates = sigHeader.split(/\s+/).filter(Boolean);
  for (const part of candidates) {
    const commaIdx = part.indexOf(',');
    if (commaIdx === -1) continue;
    const version = part.slice(0, commaIdx);
    const value = part.slice(commaIdx + 1);
    if (version !== 'v1' || !value) continue;
    try {
      const candidateBytes = base64ToBytes(value);
      if (timingSafeEqualBytes(candidateBytes, computedBytes)) {
        return { valid: true };
      }
    } catch {
      continue;
    }
  }

  // Helpful for debugging without exposing the secret
  console.warn('Whop webhook signature mismatch', { msgId, computedLen: computedB64.length });
  return { valid: false, reason: 'Invalid webhook signature' };
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const webhookSecret = (Deno.env.get('WHOP_WEBHOOK_SECRET') || '').trim();
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const rawPayload = await req.text();

    // Enforce cryptographic verification whenever WHOP_WEBHOOK_SECRET is configured.
    if (webhookSecret) {
      const check = await verifyWhopSignature(webhookSecret, rawPayload, req.headers);
      if (!check.valid) {
        console.warn('Rejected Whop webhook:', check.reason);
        return new Response(JSON.stringify({ error: check.reason || 'Unauthorized' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    } else {
      console.warn('WHOP_WEBHOOK_SECRET not set — skipping signature verification');
    }

    let body: any = {};
    try {
      body = JSON.parse(rawPayload);
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Modern Whop Standard Webhooks use `type`; legacy events use `action` or `event`.
    const action = body.type || body.action || body.event || '';
    const data = body.data || body;
    console.log(`Received Whop webhook event: ${action}`);

    const isPaymentSuccess =
      action === 'payment.succeeded' ||
      action === 'membership.went_valid' ||
      action === 'membership.created';

    if (isPaymentSuccess) {
      const metadata = data.metadata || {};
      const customFields = data.custom_fields || {};
      const email = String(
        data.email || data.user?.email || metadata.customer_email || ''
      )
        .trim()
        .toLowerCase() || null;
      const targetProductId = metadata.target_product_id || customFields.target_product_id;
      const productName = metadata.product_name || customFields.product_name;
      const rawPlanType = String(metadata.plan_type || customFields.plan_type || '').toLowerCase();
      const planId = String(data.plan_id || data.plan?.id || data.membership?.plan_id || '');
      const metadataOrderId = String(metadata.order_id || customFields.order_id || '').trim() || null;

      const isDirectorySubmission =
        planId === DIRECTORY_SUBMISSION_STARTER_PLAN_ID ||
        planId === DIRECTORY_SUBMISSION_GROWTH_PLAN_ID ||
        planId === DIRECTORY_SUBMISSION_PRIORITY_PLAN_ID ||
        rawPlanType === 'directory_submission' ||
        rawPlanType === 'directory_starter' ||
        rawPlanType === 'directory_growth' ||
        rawPlanType === 'directory_priority' ||
        Boolean(metadataOrderId);

      const isVerifiedLaunch =
        !isDirectorySubmission &&
        (rawPlanType === 'onetime' ||
          rawPlanType === 'verified_launch' ||
          rawPlanType === 'per_product_pass' ||
          planId === VERIFIED_LAUNCH_PROMO_PLAN_ID ||
          planId === VERIFIED_LAUNCH_STANDARD_PLAN_ID);

      const isWeeklyRelaunch =
        !isDirectorySubmission &&
        (rawPlanType === 'weekly_relaunch' ||
          rawPlanType === 'relaunch' ||
          planId === 'plan_81SmEHd2w16EG');

      const isFeatured =
        !isDirectorySubmission &&
        (rawPlanType === 'featured' ||
          rawPlanType.startsWith('featured') ||
          planId === 'plan_YGXtgHZnspc77' ||
          planId === 'plan_GBN00B27YgYdx');

      let durationDays = 30;
      if (
        rawPlanType.includes('1wk') ||
        rawPlanType.includes('7days') ||
        rawPlanType.includes('weekly') ||
        planId === 'plan_Ux5pdAxT3WN7D' ||
        planId === 'plan_YGXtgHZnspc77'
      ) {
        durationDays = 7;
      } else if (rawPlanType === '3mo' || planId.includes('3mo') || planId === 'plan_SMad32AkVoMeu') {
        durationDays = 90;
      } else if (rawPlanType === '1yr' || planId.includes('1yr') || planId === 'plan_2uumEoGYQUKtb') {
        durationDays = 365;
      }

      const now = new Date();
      const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

      // ── Handle Directory Submission Orders (Starter $99 / Growth $179 / Priority $349) ──
      if (isDirectorySubmission) {
        let matchedOrder: {
          id: string;
          product_name?: string | null;
          product_url?: string | null;
          email?: string | null;
          directory_count?: number | null;
          total_cents?: number | null;
          status?: string | null;
        } | null = null;

        if (metadataOrderId) {
          const { data: byId } = await supabase
            .from('directory_submission_orders')
            .select('id, product_name, product_url, email, directory_count, total_cents, status')
            .eq('id', metadataOrderId)
            .maybeSingle();
          matchedOrder = byId;
        }

        // Fallback: match most recent pending order by buyer email (+ plan count if known).
        if (!matchedOrder && email) {
          const expectedCount =
            planId === DIRECTORY_SUBMISSION_PRIORITY_PLAN_ID
              ? 150
              : planId === DIRECTORY_SUBMISSION_GROWTH_PLAN_ID
                ? 100
                : planId === DIRECTORY_SUBMISSION_STARTER_PLAN_ID
                  ? 50
                  : null;

          let q = supabase
            .from('directory_submission_orders')
            .select('id, product_name, product_url, email, directory_count, total_cents, status')
            .ilike('email', email)
            .eq('status', 'pending_payment')
            .order('created_at', { ascending: false })
            .limit(1);

          if (expectedCount) {
            const { data: exact } = await q.eq('directory_count', expectedCount).maybeSingle();
            matchedOrder = exact;
          }

          if (!matchedOrder) {
            const { data: latest } = await supabase
              .from('directory_submission_orders')
              .select('id, product_name, product_url, email, directory_count, total_cents, status')
              .ilike('email', email)
              .eq('status', 'pending_payment')
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle();
            matchedOrder = latest;
          }
        }

        if (matchedOrder?.id) {
          await supabase
            .from('directory_submission_orders')
            .update({ status: 'paid' })
            .eq('id', matchedOrder.id);
          console.log(`Marked directory_submission_order ${matchedOrder.id} as paid`);
        } else {
          console.warn('Directory submission payment received but no matching pending order found', {
            email,
            planId,
            metadataOrderId,
          });
        }

        const recipientEmail = email || matchedOrder?.email || null;

        // Ensure buyer profile (if registered) carries the directory_submission tag
        if (recipientEmail) {
          try {
            const { data: prof } = await supabase
              .from('profiles')
              .select('id, tags, account_source')
              .ilike('email', recipientEmail)
              .maybeSingle();
            if (prof?.id) {
              const currentTags: string[] = Array.isArray(prof.tags) ? prof.tags : [];
              const nextTags = currentTags.includes('directory_submission')
                ? currentTags
                : [...currentTags, 'directory_submission'];
              await supabase
                .from('profiles')
                .update({
                  tags: nextTags,
                  account_source: prof.account_source || 'directory_submission',
                  updated_at: now.toISOString(),
                })
                .eq('id', prof.id);
              if (matchedOrder?.id) {
                await supabase
                  .from('directory_submission_orders')
                  .update({ user_id: prof.id })
                  .eq('id', matchedOrder.id)
                  .is('user_id', null);
              }
            }
          } catch (tagErr) {
            console.warn('Could not tag directory_submission profile:', tagErr);
          }

          const dirPlanLabel =
            planId === DIRECTORY_SUBMISSION_PRIORITY_PLAN_ID ||
            (matchedOrder?.directory_count ?? 0) >= 150
              ? 'Directory Submission — Priority (150 directories)'
              : planId === DIRECTORY_SUBMISSION_GROWTH_PLAN_ID ||
                  (matchedOrder?.directory_count ?? 0) >= 100
                ? 'Directory Submission — Growth (100 directories)'
                : 'Directory Submission — Starter (50 directories)';
          const displayName =
            matchedOrder?.product_name || matchedOrder?.product_url || productName || 'Your product';
          const paymentKey = data.id || matchedOrder?.id || `${recipientEmail}-${now.toISOString().slice(0, 10)}`;

          try {
            await fetch(`${supabaseUrl}/functions/v1/send-email`, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${supabaseServiceKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                type: 'payment_receipt',
                to: recipientEmail,
                idempotencyKey: `dir_sub_receipt:${paymentKey}`,
                data: {
                  planName: dirPlanLabel,
                  productName: displayName,
                  durationDays: 0,
                },
              }),
            });
          } catch (emailErr) {
            console.warn('Could not send directory submission receipt:', emailErr);
          }

          try {
            await fetch(`${supabaseUrl}/functions/v1/sync-systeme-contact`, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${supabaseServiceKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                action: 'directory_submission',
                email: recipientEmail,
              }),
            });
          } catch (systemeErr) {
            console.warn('Could not sync Systeme.io directory_submission contact:', systemeErr);
          }
        }

        // Also record in sponsor_orders ledger for centralized payment history
        try {
          const rawAmount = data.final_amount ?? data.subtotal ?? data.amount;
          const amountCents =
            rawAmount != null && !Number.isNaN(Number(rawAmount))
              ? Math.round(Number(rawAmount) * 100)
              : matchedOrder?.total_cents ?? null;
          const ledgerRow = {
            provider: 'whop',
            event_action: action,
            whop_payment_id: data.id || null,
            customer_email: recipientEmail,
            plan_type: rawPlanType || planId || 'directory_submission',
            placement_category: 'directory_submission',
            duration_days: 0,
            amount_cents: amountCents,
            currency: data.currency || 'usd',
            product_name: matchedOrder?.product_name || productName || null,
            product_url: matchedOrder?.product_url || null,
            status: 'active',
            payload: body,
            updated_at: now.toISOString(),
          };
          if (data.id) {
            await supabase.from('sponsor_orders').upsert(ledgerRow, { onConflict: 'whop_payment_id' });
          } else {
            await supabase.from('sponsor_orders').insert(ledgerRow);
          }
        } catch (logErr) {
          console.warn('Could not write directory submission order to ledger:', logErr);
        }

        return new Response(
          JSON.stringify({ received: true, directorySubmissionOrderId: matchedOrder?.id || null }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Handle Verified Launch ($9 Fast-Track)
      const targetIds = targetProductId
        ? Array.from(
            new Set([
              targetProductId,
              String(targetProductId).replace(/^prod-/, ''),
              `prod-${String(targetProductId).replace(/^prod-/, '')}`,
            ])
          )
        : [];

      if (isVerifiedLaunch) {
        if (targetIds.length > 0) {
          await supabase.from('submissions').update({ verified: true }).in('id', targetIds);
          await supabase.from('products').update({ verified: true }).in('id', targetIds);
        }
        if (productName) {
          await supabase.from('submissions').update({ verified: true }).ilike('name', productName);
          await supabase.from('products').update({ verified: true }).ilike('name', productName);
        }
        console.log(`Successfully verified submission for product: ${productName || targetProductId}`);
      }

      // Handle Weekly Relaunch ($5)
      if (isWeeklyRelaunch) {
        const relaunchPayload = {
          auto_relaunch: true,
          auto_relaunch_paid: true,
          auto_relaunch_paid_at: now.getTime(),
          is_relaunched: true,
          last_relaunched_at: now.getTime(),
        };
        if (targetIds.length > 0) {
          await supabase.from('submissions').update(relaunchPayload).in('id', targetIds);
          await supabase.from('products').update(relaunchPayload).in('id', targetIds);
        }
        if (productName) {
          await supabase.from('submissions').update(relaunchPayload).ilike('name', productName);
          await supabase.from('products').update(relaunchPayload).ilike('name', productName);
        }
        console.log(`Successfully scheduled weekly relaunch for product: ${productName || targetProductId}`);
      }

      // Locate product record for product-based placements.
      let productRecord = null;
      if (targetProductId) {
        const { data: p } = await supabase
          .from('products')
          .select('id, name, tagline, url, logo_url, category')
          .eq('id', targetProductId)
          .maybeSingle();
        productRecord = p;
      }

      if (!productRecord && productName) {
        const { data: p } = await supabase
          .from('products')
          .select('id, name, tagline, url, logo_url, category')
          .ilike('name', productName)
          .maybeSingle();
        productRecord = p;
      }

      const finalProductId = productRecord?.id || targetProductId;

      // Handle Featured Spot (Pinned top banner)
      if (isFeatured && finalProductId) {
        try {
          const { data: settingRows } = await supabase
            .from('site_settings')
            .select('key, value')
            .in('key', ['featured_products', 'featured_product_ids']);

          const settingRow =
            settingRows?.find((r: any) => r.key === 'featured_product_ids') ||
            settingRows?.find((r: any) => r.key === 'featured_products');

          let currentFeatured: string[] = [];
          if (settingRow?.value) {
            try {
              currentFeatured = JSON.parse(settingRow.value);
            } catch {}
          }
          if (!Array.isArray(currentFeatured)) currentFeatured = [];
          if (!currentFeatured.includes(finalProductId)) {
            currentFeatured.unshift(finalProductId);
          }

          const expiryTimestamp = expiresAt.getTime().toString();
          await supabase.from('site_settings').upsert([
            {
              key: 'featured_products',
              value: JSON.stringify(currentFeatured),
              description: 'Active pinned featured products list',
              updated_at: now.toISOString(),
            },
            {
              key: 'featured_product_ids',
              value: JSON.stringify(currentFeatured),
              description: 'Active pinned featured products list',
              updated_at: now.toISOString(),
            },
            {
              key: 'featured_product',
              value: finalProductId,
              description: 'Primary pinned featured product',
              updated_at: now.toISOString(),
            },
            {
              key: 'featured_product_id',
              value: finalProductId,
              description: 'Primary pinned featured product',
              updated_at: now.toISOString(),
            },
            {
              key: 'featured_expiry',
              value: expiryTimestamp,
              description: 'Expiry timestamp for pinned featured spot',
              updated_at: now.toISOString(),
            },
            {
              key: 'featured_expires_at',
              value: expiryTimestamp,
              description: 'Expiry timestamp for pinned featured spot',
              updated_at: now.toISOString(),
            },
          ]);
          console.log(`Successfully activated featured banner for product ${finalProductId} for ${durationDays} days`);
        } catch (featErr) {
          console.error('Error activating featured spot in site_settings:', featErr);
        }
      }

      // Handle Sponsor Spot (sidebar rails) ONLY for explicitly matched sponsor plans/metadata
      // so unrecognized or non-sponsor Whop payments never create phantom "Sponsor" cards.
      const isSponsorPlan =
        !isDirectorySubmission &&
        !isVerifiedLaunch &&
        !isWeeklyRelaunch &&
        !isFeatured &&
        (SPONSOR_PLAN_IDS.has(planId) ||
          rawPlanType.includes('sponsor') ||
          rawPlanType === '1wk' ||
          rawPlanType === '1mo' ||
          rawPlanType === '3mo' ||
          rawPlanType === '1yr' ||
          Boolean(metadata.sponsor_id || customFields.sponsor_id));
      if (isSponsorPlan) {
        const nowMs = now.getTime();
        const expiresMs = expiresAt.getTime();
        const sponsorId =
          metadata.sponsor_id ||
          customFields.sponsor_id ||
          `spn_${data.id || nowMs}`;
        const sponsorName =
          metadata.sponsor_name ||
          customFields.sponsor_name ||
          productRecord?.name ||
          productName ||
          '';
        const sponsorUrl =
          metadata.sponsor_url ||
          customFields.sponsor_url ||
          productRecord?.url ||
          '';
        if (!sponsorName && !sponsorUrl && !finalProductId) {
          console.warn('Skipping phantom sponsor row: missing name, url, and product_id', {
            paymentId: data.id,
            planId,
            rawPlanType,
          });
        } else {
        const sponsorLogo =
          metadata.sponsor_logo ||
          customFields.sponsor_logo ||
          productRecord?.logo_url ||
          null;
        const sponsorTagline =
          metadata.sponsor_tagline ||
          customFields.sponsor_tagline ||
          productRecord?.tagline ||
          '';
        const sponsorCategory =
          metadata.sponsor_category ||
          customFields.sponsor_category ||
          productRecord?.category ||
          'SaaS';
        const sponsorProductId =
          metadata.sponsor_product_id ||
          customFields.sponsor_product_id ||
          finalProductId ||
          null;
        const sponsorEmail =
          metadata.sponsor_email ||
          customFields.sponsor_email ||
          email ||
          null;
        const tier = rawPlanType.includes('trial')
          ? 'trial'
          : durationDays >= 365
            ? '1yr'
            : durationDays >= 90
              ? '3mo'
              : durationDays === 7
                ? 'paid'
                : '1mo';

        const { data: existingSponsor } = await supabase
          .from('sponsors')
          .select('clicks, created_at')
          .eq('id', sponsorId)
          .maybeSingle();

        const { error: sponsorErr } = await supabase
          .from('sponsors')
          .upsert(
            {
              id: sponsorId,
              product_id: sponsorProductId,
              name: sponsorName || 'Sponsor',
              tagline: sponsorTagline,
              url: sponsorUrl,
              logo_url: sponsorLogo,
              category: sponsorCategory,
              contact_email: sponsorEmail,
              tier,
              status: 'active',
              started_at: nowMs,
              expires_at: expiresMs,
              paused_remaining_ms: null,
              clicks: existingSponsor?.clicks ?? 0,
              source: 'whop',
              whop_payment_id: data.id || null,
              plan_type: rawPlanType || null,
              created_at: existingSponsor?.created_at ?? nowMs,
              updated_at: nowMs,
            },
            { onConflict: 'id' }
          );

        if (sponsorErr) {
          console.error('Error writing sponsor:', sponsorErr);
        } else {
          console.log(`Successfully activated sponsor ${sponsorId} for ${durationDays} days`);
        }
        }
      }

      // Record transaction in sponsor_orders ledger
      try {
        const placementCategory = isFeatured
          ? 'featured'
          : isVerifiedLaunch
            ? 'one_off'
            : isWeeklyRelaunch
              ? 'relaunch'
              : 'sponsor';
        const resolvedName =
          productRecord?.name ||
          metadata.sponsor_name ||
          customFields.sponsor_name ||
          productName ||
          null;
        const resolvedUrl =
          productRecord?.url ||
          metadata.sponsor_url ||
          customFields.sponsor_url ||
          null;
        const resolvedSponsorId = isSponsorPlan
          ? metadata.sponsor_id || customFields.sponsor_id || `spn_${data.id || now.getTime()}`
          : null;
        const rawAmount = data.final_amount ?? data.subtotal ?? data.amount;
        const amountCents =
          rawAmount != null && !Number.isNaN(Number(rawAmount))
            ? Math.round(Number(rawAmount) * 100)
            : null;
        const orderRow = {
          provider: 'whop',
          event_action: action,
          whop_payment_id: data.id || null,
          customer_email: email,
          plan_type: rawPlanType || planId || null,
          placement_category: placementCategory,
          duration_days: isVerifiedLaunch ? 0 : durationDays,
          amount_cents: amountCents,
          currency: data.currency || 'usd',
          product_id: productRecord?.id || targetProductId || null,
          product_name: resolvedName,
          product_url: resolvedUrl,
          sponsor_id: resolvedSponsorId,
          status: 'active',
          payload: body,
          updated_at: now.toISOString(),
        };
        if (data.id) {
          await supabase.from('sponsor_orders').upsert(orderRow, { onConflict: 'whop_payment_id' });
        } else {
          await supabase.from('sponsor_orders').insert(orderRow);
        }
      } catch (logErr) {
        console.warn('Could not write to sponsor_orders (optional):', logErr);
      }

      // Send payment confirmation email via send-email Edge Function
      if (email && supabaseUrl && supabaseServiceKey) {
        const planLabel = isVerifiedLaunch
          ? 'Verified Launch'
          : isWeeklyRelaunch
            ? 'Auto Weekly Relaunch ($5/week)'
            : isFeatured
              ? `Featured Spot (${durationDays} days)`
              : `Sidebar Sponsor (${durationDays} days)`;
        const displayName = productRecord?.name || productName || 'Your product';
        const paymentKey = data.id || `${finalProductId || displayName}-${rawPlanType}-${now.toISOString().slice(0, 10)}`;

        try {
          await fetch(`${supabaseUrl}/functions/v1/send-email`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${supabaseServiceKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              type: 'payment_receipt',
              to: email,
              idempotencyKey: `payment_receipt:${paymentKey}`,
              data: {
                planName: planLabel,
                productName: displayName,
                durationDays: isVerifiedLaunch ? 0 : durationDays,
              },
            }),
          });
        } catch (emailErr) {
          console.warn('Could not trigger payment_receipt email:', emailErr);
        }

        // Update Systeme.io tags so paying customers stop receiving free-user promo emails
        try {
          await fetch(`${supabaseUrl}/functions/v1/sync-systeme-contact`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${supabaseServiceKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              action: 'mark_pro',
              email,
            }),
          });
        } catch (systemeErr) {
          console.warn('Could not sync Systeme.io Pro tag:', systemeErr);
        }
      }
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err: unknown) {
    console.error('whop-webhook processing error:', err);
    return new Response(
      JSON.stringify({ error: (err as Error)?.message || 'Internal Server Error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
