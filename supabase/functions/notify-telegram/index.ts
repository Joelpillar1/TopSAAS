import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-webhook-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ADMIN_URL = "https://www.topsaas.space/accept";

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface SubmissionRow {
  id: string;
  name?: string | null;
  tagline?: string | null;
  url?: string | null;
  category?: string | null;
  backer_name?: string | null;
  backer_email?: string | null;
  status?: string | null;
  verified?: boolean | null;
  auto_relaunch_paid?: boolean | null;
  scheduled_launch_week?: number | null;
  pricing_model?: string | null;
  offer_discount?: string | null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
    const chatId = Deno.env.get("TELEGRAM_CHAT_ID") || "";
    const webhookSecret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") || "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

    if (!botToken || !chatId) {
      return new Response(
        JSON.stringify({ error: "TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not configured" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const body = await req.json().catch(() => ({}));
    const supabase =
      supabaseUrl && supabaseServiceKey
        ? createClient(supabaseUrl, supabaseServiceKey)
        : null;

    let submission: SubmissionRow | null = null;

    // Path A: Supabase Database Webhook (`INSERT` on `submissions`)
    if (body?.record && typeof body.record === "object") {
      if (webhookSecret) {
        const incomingSecret = req.headers.get("x-webhook-secret") || "";
        if (incomingSecret !== webhookSecret) {
          return new Response(JSON.stringify({ error: "Unauthorized webhook secret" }), {
            status: 401,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }
      if (body.type && body.type !== "INSERT") {
        return new Response(JSON.stringify({ ok: true, skipped: "Not an INSERT event" }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      submission = body.record as SubmissionRow;
    } else if (body?.submissionId && typeof body.submissionId === "string") {
      // Path B: Direct client trigger with server-side DB verification
      if (!supabase) {
        return new Response(JSON.stringify({ error: "Supabase service credentials missing" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { data: row, error } = await supabase
        .from("submissions")
        .select(
          "id, name, tagline, url, category, backer_name, backer_email, status, verified, auto_relaunch_paid, scheduled_launch_week, pricing_model, offer_discount"
        )
        .eq("id", body.submissionId)
        .maybeSingle();

      if (error || !row) {
        return new Response(JSON.stringify({ ok: false, skipped: "Submission not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      submission = row as SubmissionRow;
    } else {
      return new Response(JSON.stringify({ error: "Missing record or submissionId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!submission?.id) {
      return new Response(JSON.stringify({ error: "Invalid submission payload" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Atomically acquire deduplication lock across DB webhook + client trigger
    const idempotencyKey = `telegram_submission:${submission.id}`;
    if (supabase) {
      const { data: lockedRows, error: lockErr } = await supabase
        .from("email_logs")
        .upsert(
          {
            idempotency_key: idempotencyKey,
            email_type: "telegram_submission",
            recipient: `telegram:${chatId}`,
            subject: submission.name || submission.id,
            status: "pending",
            metadata: { submissionId: submission.id },
          },
          { onConflict: "idempotency_key", ignoreDuplicates: true }
        )
        .select("id");

      if (lockErr) {
        console.warn("Telegram idempotency insert warning:", lockErr.message);
      } else if (!lockedRows || lockedRows.length === 0) {
        return new Response(JSON.stringify({ ok: true, deduplicated: true }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const isVerified = Boolean(submission.verified);
    const isRelaunch = Boolean(submission.auto_relaunch_paid);
    const tierBadge = isVerified ? "💎 Verified Launch ($9)" : "🆓 Free Queue";
    const name = escapeHtml(submission.name || "Untitled Product");
    const category = escapeHtml(submission.category || "Uncategorized");
    const url = escapeHtml(submission.url || "");
    const tagline = escapeHtml(submission.tagline || "");
    const submitter = escapeHtml(
      [submission.backer_name, submission.backer_email].filter(Boolean).join(" · ") || "Unknown"
    );

    const lines = [
      `<b>${isVerified ? "💎 New Verified Launch Submission" : "🚀 New TopSAAS Submission"}</b>`,
      "",
      `<b>Product:</b> ${name}`,
      `<b>Tier:</b> ${tierBadge}${isRelaunch ? " + 🔁 Auto-Relaunch" : ""}`,
      `<b>Category:</b> ${category}`,
    ];

    if (submission.scheduled_launch_week) {
      lines.push(`<b>Launch Round:</b> Week ${escapeHtml(submission.scheduled_launch_week)}`);
    }
    if (submission.pricing_model) {
      lines.push(`<b>Pricing:</b> ${escapeHtml(submission.pricing_model)}`);
    }
    if (submission.offer_discount) {
      lines.push(`<b>Offer:</b> ${escapeHtml(submission.offer_discount)}`);
    }
    if (url) {
      lines.push(`<b>Website:</b> ${url}`);
    }
    if (tagline) {
      lines.push("", `<i>${tagline}</i>`);
    }
    lines.push("", `<b>Submitted by:</b> ${submitter}`);

    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines.join("\n"),
        parse_mode: "HTML",
        disable_web_page_preview: true,
        reply_markup: {
          inline_keyboard: [[{ text: "Review in Admin (/accept)", url: ADMIN_URL }]],
        },
      }),
    });

    const tgJson = await tgRes.json().catch(() => ({}));
    const ok = tgRes.ok && Boolean(tgJson?.ok);

    if (supabase) {
      await supabase
        .from("email_logs")
        .update({
          status: ok ? "sent" : "failed",
          error: ok ? null : JSON.stringify(tgJson),
        })
        .eq("idempotency_key", idempotencyKey);
    }

    if (!ok) {
      console.error("Telegram sendMessage failed:", tgJson);
      return new Response(JSON.stringify({ ok: false, error: tgJson }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true, messageId: tgJson?.result?.message_id }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("notify-telegram error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
