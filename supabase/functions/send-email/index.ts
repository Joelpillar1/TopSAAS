import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SITE_URL = "https://www.topsaas.space";
const LOGO_URL = "https://www.topsaas.space/logo/TopSAAS%20-%20blue.png";
const DEFAULT_FROM = "TopSAAS <hello@topsaas.space>";
const DEFAULT_REPLY_TO = "hello@topsaas.space";

export type EmailType =
  | "submission_received"
  | "submission_approved"
  | "submission_rejected"
  | "payment_receipt"
  | "new_comment"
  | "sponsor_live"
  | "milestone"
  | "draft_reminder"
  | "sponsor_expiring"
  | "sponsor_ended"
  | "weekly_digest"
  | "weekly_winner"
  | "weekly_buyer_digest"
  | "launch_live"
  | "launch_ending_soon"
  | "welcome_founder"
  | "welcome_user"
  | "sponsor_outreach"
  | "custom";

interface SendEmailPayload {
  type: EmailType;
  to: string;
  data?: Record<string, unknown>;
  idempotencyKey?: string;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type BadgeTone = "blue" | "green" | "amber" | "red" | "neutral";

function getBadgeStyle(tone: BadgeTone): { bg: string; fg: string; border: string; className: string } {
  switch (tone) {
    case "green":
      return { bg: "#ecfdf5", fg: "#047857", border: "#a7f3d0", className: "badge-green" };
    case "amber":
      return { bg: "#fffbeb", fg: "#b45309", border: "#fde68a", className: "badge-amber" };
    case "red":
      return { bg: "#fef2f2", fg: "#b91c1c", border: "#fecaca", className: "badge-red" };
    case "blue":
      return { bg: "#eff6ff", fg: "#1d4ed8", border: "#bfdbfe", className: "badge-blue" };
    default:
      return { bg: "#f1f5f9", fg: "#334155", border: "#e2e8f0", className: "badge-neutral" };
  }
}

function wrapLayout(params: {
  preheader: string;
  badge: string;
  tone?: BadgeTone;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  unsubscribeUrl?: string;
}): string {
  const { preheader, badge, tone = "blue", heading, bodyHtml, ctaLabel, ctaUrl, unsubscribeUrl } = params;
  const badgeStyle = getBadgeStyle(tone);

  const ctaBlock =
    ctaLabel && ctaUrl
      ? `<div style="margin:26px 0 4px;">
          <a href="${escapeHtml(ctaUrl)}" class="email-cta" style="display:inline-block;background-color:#2563eb;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;line-height:1;padding:13px 22px;border-radius:8px;letter-spacing:-0.01em;">
            ${escapeHtml(ctaLabel)} &rarr;
          </a>
        </div>`
      : "";

  return `<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>${escapeHtml(heading)}</title>
  <style>
    :root {
      color-scheme: light dark;
      supported-color-schemes: light dark;
    }
    @media (prefers-color-scheme: dark) {
      body, .email-bg {
        background-color: #070a12 !important;
        color: #f8fafc !important;
      }
      .email-card {
        background-color: #0f172a !important;
        border-color: #1e293b !important;
      }
      .email-header {
        border-bottom-color: #1e293b !important;
      }
      .email-brand, .email-heading, .email-strong, .stat-value {
        color: #f8fafc !important;
      }
      .email-body {
        color: #cbd5e1 !important;
      }
      .email-muted, .stat-label {
        color: #94a3b8 !important;
      }
      .email-footer {
        background-color: #0b1120 !important;
        border-top-color: #1e293b !important;
        color: #94a3b8 !important;
      }
      .email-footer a {
        color: #e2e8f0 !important;
      }
      .email-cta {
        background-color: #2563eb !important;
        color: #ffffff !important;
      }
      .email-quote {
        background-color: #1e293b !important;
        border-left-color: #3b82f6 !important;
        color: #e2e8f0 !important;
      }
      .email-alert-red {
        background-color: #2a1215 !important;
        border-color: #7f1d1d !important;
        color: #fecaca !important;
      }
      .stat-box {
        background-color: #0b1120 !important;
        border-color: #1e293b !important;
      }
      .stat-cell {
        border-right-color: #1e293b !important;
      }
      .badge-blue { background-color: #172554 !important; color: #93c5fd !important; border-color: #1e40af !important; }
      .badge-green { background-color: #064e3b !important; color: #6ee7b7 !important; border-color: #047857 !important; }
      .badge-amber { background-color: #451a03 !important; color: #fcd34d !important; border-color: #92400e !important; }
      .badge-red { background-color: #450a0a !important; color: #fca5a5 !important; border-color: #991b1b !important; }
      .badge-neutral { background-color: #1e293b !important; color: #cbd5e1 !important; border-color: #334155 !important; }
    }
    [data-ogsc] .email-bg { background-color: #070a12 !important; }
    [data-ogsc] .email-card { background-color: #0f172a !important; border-color: #1e293b !important; }
    [data-ogsc] .email-heading, [data-ogsc] .email-brand { color: #f8fafc !important; }
    [data-ogsc] .email-body { color: #cbd5e1 !important; }
    [data-ogsc] .email-cta { background-color: #2563eb !important; color: #ffffff !important; }
  </style>
</head>
<body class="email-bg" style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0b0f19;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="email-bg" style="background-color:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="email-card" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
          <!-- Brand Header -->
          <tr>
            <td class="email-header" style="padding:22px 28px;border-bottom:1px solid #f1f5f9;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="left" valign="middle">
                    <a href="${SITE_URL}" style="text-decoration:none;display:inline-flex;align-items:center;">
                      <img src="${LOGO_URL}" alt="TopSAAS" width="26" height="26" style="display:inline-block;vertical-align:middle;border-radius:6px;margin-right:9px;" />
                      <span class="email-brand" style="font-weight:800;font-size:17px;color:#0b0f19;letter-spacing:-0.02em;vertical-align:middle;">TopSAAS</span>
                    </a>
                  </td>
                  <td align="right" valign="middle">
                    <span class="${badgeStyle.className}" style="display:inline-block;background-color:${badgeStyle.bg};color:${badgeStyle.fg};border:1px solid ${badgeStyle.border};font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;letter-spacing:0.01em;">
                      ${escapeHtml(badge)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Main Content -->
          <tr>
            <td style="padding:28px 28px 26px;">
              <h1 class="email-heading" style="margin:0 0 14px;font-size:21px;line-height:1.3;font-weight:800;color:#0b0f19;letter-spacing:-0.02em;">${escapeHtml(heading)}</h1>
              <div class="email-body" style="font-size:15px;line-height:1.65;color:#374151;">
                ${bodyHtml}
              </div>
              ${ctaBlock}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td class="email-footer" style="padding:18px 28px;background-color:#f8fafc;border-top:1px solid #f1f5f9;font-size:12px;line-height:1.6;color:#64748b;">
              <div style="margin-bottom:4px;">
                <a href="${SITE_URL}" style="color:#0b0f19;text-decoration:none;font-weight:700;">TopSAAS</a> &middot;
                <a href="${SITE_URL}/pricing" style="color:#475569;text-decoration:none;">Pricing</a> &middot;
                <a href="${SITE_URL}/directory-submission" style="color:#475569;text-decoration:none;">Directory Submission</a> &middot;
                <a href="${SITE_URL}/profile" style="color:#475569;text-decoration:none;">Dashboard</a>${
                  unsubscribeUrl
                    ? ` &middot; <a href="${escapeHtml(unsubscribeUrl)}" style="color:#64748b;text-decoration:underline;">Unsubscribe</a>`
                    : ""
                }
              </div>
              <div>Questions? Just reply to this email (<a href="mailto:${DEFAULT_REPLY_TO}" style="color:#0b0f19;text-decoration:none;">${DEFAULT_REPLY_TO}</a>).</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildEmailContent(
  type: EmailType,
  data: Record<string, unknown> = {}
): { subject: string; html: string; text: string } {
  const productName = String(data.productName || "Your product");
  const slug = data.slug ? String(data.slug) : "";
  const productUrl = slug ? `${SITE_URL}/products/${encodeURIComponent(slug)}` : SITE_URL;
  const recipientEmail = data.recipientEmail ? String(data.recipientEmail).trim().toLowerCase() : "";
  const unsubscribeUrl = recipientEmail
    ? `${SITE_URL}/api/newsletter/unsubscribe?email=${encodeURIComponent(recipientEmail)}`
    : undefined;

  switch (type) {
    case "submission_received": {
      const isVerified = Boolean(data.isVerified);
      const scheduledWeekLabel = data.scheduledWeekLabel
        ? String(data.scheduledWeekLabel)
        : "";
      const queueText = isVerified
        ? "Your <strong>Verified Launch</strong> is in the fast-track queue and will be reviewed within <strong>24 hours</strong>."
        : "Your submission is in our standard review queue (typically <strong>7–14 days</strong>).";
      const weekLine = scheduledWeekLabel
        ? `<p style="margin:12px 0 0;">Scheduled Launch Round: <strong>${escapeHtml(scheduledWeekLabel)}</strong></p>`
        : "";

      return {
        subject: `We received ${productName} on TopSAAS`,
        html: wrapLayout({
          preheader: `${productName} has been submitted to TopSAAS.`,
          badge: isVerified ? "Fast-Track Review" : "Under Review",
          tone: isVerified ? "green" : "blue",
          heading: `${productName} is in the review queue`,
          bodyHtml: `<p style="margin:0 0 12px;">Thanks for submitting <strong>${escapeHtml(productName)}</strong> to TopSAAS!</p>
            <p style="margin:0;">${queueText}</p>
            ${weekLine}
            <p style="margin:14px 0 0;">We'll email you as soon as your listing goes live.</p>`,
          ctaLabel: "View Your Profile",
          ctaUrl: `${SITE_URL}/profile`,
        }),
        text: `Thanks for submitting ${productName} to TopSAAS!\n\n${
          isVerified
            ? "Your Verified Launch is in the fast-track queue (reviewed within 24 hours)."
            : "Your submission is in our standard review queue (7-14 days)."
        }${scheduledWeekLabel ? `\nScheduled Launch Round: ${scheduledWeekLabel}` : ""}\n\nWe'll email you as soon as your listing goes live.\n\n${SITE_URL}/profile`,
      };
    }

    case "submission_approved": {
      const isVerified = Boolean(data.isVerified);
      const scheduledWeekRaw = data.scheduledLaunchWeek;
      const scheduledDateRaw = data.scheduledLaunchDate;
      const scheduledDateMs = scheduledDateRaw ? Number(scheduledDateRaw) : 0;
      const isScheduledFuture = Number.isFinite(scheduledDateMs) && scheduledDateMs > Date.now();

      if (isScheduledFuture) {
        const weekLabel = scheduledWeekRaw ? `Week ${scheduledWeekRaw}` : "its scheduled launch week";
        const startDate = new Date(scheduledDateMs);
        const endDate = new Date(scheduledDateMs + 7 * 86400000 - 1);
        const fmt = (d: Date) =>
          d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
        const dateRange = `${fmt(startDate)} – ${fmt(endDate)}, ${endDate.getUTCFullYear()}`;

        return {
          subject: `${productName} is approved for ${weekLabel} on TopSAAS!`,
          html: wrapLayout({
            preheader: `${productName} has been approved and is scheduled to launch for ${weekLabel} (${dateRange}).`,
            badge: isVerified ? "Verified · Scheduled" : "Approved · Scheduled",
            tone: "green",
            heading: `${productName} is approved & scheduled!`,
            bodyHtml: `<p style="margin:0 0 12px;">Great news, <strong>${escapeHtml(productName)}</strong> has been approved by our team and is scheduled to go live on TopSAAS for <strong>${escapeHtml(weekLabel)}</strong> (<strong>${escapeHtml(dateRange)}</strong>).</p>
              <div style="margin:14px 0;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;font-size:13.5px;color:#334155;">
                <p style="margin:0 0 6px;font-weight:700;color:#0f172a;">What happens next:</p>
                <ul style="margin:0;padding-left:18px;">
                  <li style="margin:0 0 4px;">Your product will automatically go live on the leaderboard when <strong>${escapeHtml(weekLabel)}</strong> opens.</li>
                  <li style="margin:0 0 4px;">You can view your live launch countdown anytime using the button below.</li>
                  ${
                    isVerified
                      ? `<li style="margin:0;">Your <strong>Verified Mint Badge</strong>, permanent DoFollow backlink, category Top 3 pin (7 days), and /llms.txt indexing are lined up for launch.</li>`
                      : `<li style="margin:0;">Want to launch faster, unlock a permanent DoFollow backlink, or pin Top 3 in your category? You can upgrade to <strong>Verified Launch</strong> anytime before launch day.</li>`
                  }
                </ul>
              </div>
              <p style="margin:0 0 14px;">We will notify you again the moment ${escapeHtml(productName)} goes live.</p>
              <div style="margin:14px 0 0;padding:12px 14px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;font-size:13px;color:#1e3a8a;">
                <strong>Want 50+ high-DR backlinks before launch day?</strong> Skip filling forms by hand — <a href="https://www.topsaas.space/directory-submission" style="color:#1d4ed8;font-weight:700;text-decoration:underline;">let our team manually submit ${escapeHtml(productName)} to 50+ curated directories &rarr;</a>
              </div>`,
            ctaLabel: "View Launch Countdown",
            ctaUrl: productUrl,
          }),
          text: `Great news! ${productName} has been approved by our team and is scheduled to go live on TopSAAS for ${weekLabel} (${dateRange}).\n\nView your launch countdown: ${productUrl}`,
        };
      }

      return {
        subject: `${productName} is now live on TopSAAS!`,
        html: wrapLayout({
          preheader: `${productName} has been approved and is live on TopSAAS.`,
          badge: isVerified ? "Verified Live" : "Approved",
          tone: "green",
          heading: `${productName} is live on TopSAAS!`,
          bodyHtml: `<p style="margin:0 0 12px;">Great news, <strong>${escapeHtml(productName)}</strong> has been approved and is now live in the TopSAAS directory.</p>
            <p style="margin:0 0 12px;">Share your listing with your community to start climbing the weekly leaderboard with upvotes and visits.</p>
            ${
              isVerified
                ? `<p style="margin:0 0 14px;">Your <strong>Verified Mint Badge</strong> and permanent DoFollow backlink are active. You can grab your embeddable badge anytime from your profile.</p>`
                : ""
            }
            <div style="margin:14px 0 0;padding:12px 14px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;font-size:13px;color:#1e3a8a;">
              <strong>Keep the momentum going:</strong> Want ${escapeHtml(productName)} listed on 50+ more high-DR directories with screenshot proof? <a href="https://www.topsaas.space/directory-submission" style="color:#1d4ed8;font-weight:700;text-decoration:underline;">Let our team handle directory submissions &rarr;</a>
            </div>`,
          ctaLabel: `View ${productName} Live`,
          ctaUrl: productUrl,
        }),
        text: `Great news! ${productName} has been approved and is now live on TopSAAS.\n\nView your listing: ${productUrl}\n\nShare it with your community to start climbing the weekly leaderboard!`,
      };
    }

    case "submission_rejected": {
      const reason = String(
        data.reason || "Did not meet current directory guidelines."
      );
      return {
        subject: `Update on your ${productName} submission`,
        html: wrapLayout({
          preheader: `An update regarding your TopSAAS submission for ${productName}.`,
          badge: "Needs Changes",
          tone: "red",
          heading: `Update on ${productName}`,
          bodyHtml: `<p style="margin:0 0 12px;">Thanks for submitting <strong>${escapeHtml(productName)}</strong> to TopSAAS. Unfortunately, we couldn't approve it as submitted.</p>
            <div class="email-alert-red" style="margin:14px 0;padding:12px 14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;color:#991b1b;font-size:14px;">
              <strong>Reason:</strong> ${escapeHtml(reason)}
            </div>
            <p style="margin:0;">You can update your details and resubmit anytime, or reply to this email if you have questions.</p>`,
          ctaLabel: "Resubmit on TopSAAS",
          ctaUrl: `${SITE_URL}/submit`,
        }),
        text: `Thanks for submitting ${productName} to TopSAAS. Unfortunately, we couldn't approve it right now.\n\nReason: ${reason}\n\nYou can update your details and resubmit at ${SITE_URL}/submit, or reply to this email if you have questions.`,
      };
    }

    case "payment_receipt": {
      const planName = String(data.planName || "TopSAAS Upgrade");
      const priceLabel = data.priceLabel ? ` (${String(data.priceLabel)})` : "";
      const durationDays = data.durationDays ? Number(data.durationDays) : 0;
      const durationNote =
        durationDays > 0
          ? `<p style="margin:10px 0 0;">Active duration: <strong>${durationDays} days</strong></p>`
          : "";
      return {
        subject: `Payment confirmed: ${planName} for ${productName}`,
        html: wrapLayout({
          preheader: `Your ${planName} purchase on TopSAAS is active.`,
          badge: "Payment Confirmed",
          heading: `Your ${planName} is active`,
          bodyHtml: `<p style="margin:0 0 12px;">Thank you for upgrading <strong>${escapeHtml(productName)}</strong> on TopSAAS!</p>
            <p style="margin:0;"><strong>Plan:</strong> ${escapeHtml(planName)}${escapeHtml(priceLabel)}</p>
            ${durationNote}
            <p style="margin:12px 0 0;">Your benefits are now active on the platform.</p>`,
          ctaLabel: "Go to TopSAAS",
          ctaUrl: productUrl,
        }),
        text: `Thank you for upgrading ${productName} on TopSAAS!\n\nPlan: ${planName}${priceLabel}${
          durationDays > 0 ? `\nActive duration: ${durationDays} days` : ""
        }\n\nView on TopSAAS: ${productUrl}`,
      };
    }

    case "new_comment": {
      const commenterName = String(data.commenterName || "Someone");
      const commentSnippet = String(data.commentSnippet || "").slice(0, 300);
      return {
        subject: `New comment on ${productName} from ${commenterName}`,
        html: wrapLayout({
          preheader: `${commenterName} commented on ${productName}.`,
          badge: "New Comment",
          tone: "blue",
          heading: `${commenterName} commented on ${productName}`,
          bodyHtml: `<p style="margin:0 0 12px;">You have a new community comment on <strong>${escapeHtml(productName)}</strong>:</p>
            <blockquote class="email-quote" style="margin:14px 0;padding:12px 14px;background:#f8fafc;border-left:3px solid #2563eb;border-radius:0 8px 8px 0;color:#1e293b;">
              "${escapeHtml(commentSnippet)}"
            </blockquote>
            <p style="margin:0;">Jump in and reply to keep the conversation going!</p>`,
          ctaLabel: "Reply on TopSAAS",
          ctaUrl: productUrl,
        }),
        text: `${commenterName} commented on ${productName}:\n\n"${commentSnippet}"\n\nReply here: ${productUrl}`,
      };
    }

    case "sponsor_live": {
      const durationDays = Number(data.durationDays || 30);
      return {
        subject: `${productName} is now featured on TopSAAS`,
        html: wrapLayout({
          preheader: `Your sponsor placement for ${productName} is live.`,
          badge: "Sponsor Live",
          heading: `${productName} sponsor spotlight is live`,
          bodyHtml: `<p style="margin:0 0 12px;">Your sponsor placement for <strong>${escapeHtml(productName)}</strong> is active starting today for <strong>${durationDays} days</strong>.</p>
            <p style="margin:0;">You can track incoming referral traffic in your analytics via <code>utm_source=topsaas</code>.</p>`,
          ctaLabel: "View Live Directory",
          ctaUrl: SITE_URL,
        }),
        text: `Your sponsor placement for ${productName} is now live on TopSAAS for ${durationDays} days!\n\nTrack visitors via utm_source=topsaas.\n\n${SITE_URL}`,
      };
    }

    case "milestone": {
      const milestoneType = String(data.milestoneType || "upvotes");
      const value = String(data.value || "");
      const title =
        milestoneType === "rank"
          ? `${productName} reached #${value} on TopSAAS!`
          : milestoneType === "clicks"
            ? `${productName} just passed ${value} visits from TopSAAS!`
            : `${productName} just hit ${value} upvotes on TopSAAS!`;

      return {
        subject: title,
        html: wrapLayout({
          preheader: title,
          badge: "Progress Milestone",
          tone: "green",
          heading: title,
          bodyHtml: `<p style="margin:0 0 12px;">Momentum is building for <strong>${escapeHtml(productName)}</strong> on TopSAAS.</p>
            <p style="margin:0 0 14px;">Keep sharing your listing to climb even higher in this week's leaderboard.</p>
            <div style="margin:14px 0 0;padding:12px 14px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;font-size:13px;color:#1e3a8a;">
              <strong>Multiply your SEO backlinks:</strong> <a href="https://www.topsaas.space/directory-submission" style="color:#1d4ed8;font-weight:700;text-decoration:underline;">Have our team submit ${escapeHtml(productName)} to 50+ high-DR directories &rarr;</a>
            </div>`,
          ctaLabel: "View Listing",
          ctaUrl: productUrl,
        }),
        text: `${title}\n\nView your listing: ${productUrl}`,
      };
    }

    case "launch_live": {
      const weekNum = Number(data.weekNumber || 1);
      const scheduledTs = data.scheduledLaunchDate != null ? Number(data.scheduledLaunchDate) : NaN;
      const dateSuffix =
        Number.isFinite(scheduledTs) && scheduledTs > 0
          ? ` (scheduled for <strong>${escapeHtml(
              new Date(scheduledTs).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
                timeZone: "UTC",
              })
            )}</strong>)`
          : "";
      return {
        subject: `🚀 ${productName} is live in Week ${weekNum} on TopSAAS!`,
        html: wrapLayout({
          preheader: `${productName} is officially live in Week ${weekNum} on TopSAAS.`,
          badge: `Week ${weekNum} Live`,
          tone: "green",
          heading: `${productName} is now live on TopSAAS!`,
          bodyHtml: `<p style="margin:0 0 12px;">Great news — <strong>${escapeHtml(productName)}</strong> is officially live on TopSAAS for <strong>Week ${weekNum}</strong>${dateSuffix}.</p>
            <div style="margin:14px 0;padding:12px 14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
              <p style="margin:0 0 8px;font-weight:700;color:#0f172a;font-size:13px;">Make the most of launch day:</p>
              <ul style="margin:0;padding-left:18px;color:#334155;font-size:13px;line-height:1.6;">
                <li>Share your launch link with your users, newsletter, and socials</li>
                <li>Upvotes during Week ${weekNum} count toward the weekly leaderboard and Top 3 spotlight</li>
                <li>Reply to comments on your listing to boost engagement</li>
              </ul>
            </div>`,
          ctaLabel: "View Live Launch",
          ctaUrl: productUrl,
        }),
        text: `${productName} is now live in Week ${weekNum} on TopSAAS!\n\nShare your listing with your users and supporters to climb this week's leaderboard: ${productUrl}`,
      };
    }

    case "launch_ending_soon": {
      const weekNum = Number(data.weekNumber || 1);
      const rank = Number(data.rank || 0);
      const upvotes = Number(data.upvotes || 0);
      const hoursLeft = Math.max(1, Number(data.hoursLeft || 24));
      const rankNote = rank > 0 ? `You're currently <strong>#${rank}</strong> with <strong>${upvotes} upvotes</strong>.` : `You currently have <strong>${upvotes} upvotes</strong>.`;
      return {
        subject: `⏳ Final ${hoursLeft}h in Week ${weekNum} for ${productName}`,
        html: wrapLayout({
          preheader: `Week ${weekNum} closes soon—make one final push for ${productName}.`,
          badge: "Final Push",
          tone: "amber",
          heading: `Less than ${hoursLeft}h left in Week ${weekNum}!`,
          bodyHtml: `<p style="margin:0 0 12px;"><strong>${escapeHtml(productName)}</strong> is in the final stretch of Week ${weekNum}. ${rankNote}</p>
            <p style="margin:0;">One last share on X, LinkedIn, or your community before the week closes can lock in a Top 3 finish.</p>`,
          ctaLabel: "Push Your Launch",
          ctaUrl: productUrl,
        }),
        text: `Less than ${hoursLeft}h left in Week ${weekNum} for ${productName} (${upvotes} upvotes${rank > 0 ? `, #${rank}` : ""}).\n\nShare your listing before the week closes: ${productUrl}`,
      };
    }

    case "draft_reminder": {
      const draftName = String(data.productName || "your SaaS");
      const stepNum = Math.min(5, Math.max(1, Number(data.step || 0) + 1));
      return {
        subject: `Finish launching ${draftName} on TopSAAS (Step ${stepNum} of 5)`,
        html: wrapLayout({
          preheader: `Your launch draft for ${draftName} is saved and ready to submit.`,
          badge: "Saved Draft",
          tone: "amber",
          heading: `Ready to finish launching ${draftName}?`,
          bodyHtml: `<p style="margin:0 0 12px;">You're on <strong>Step ${stepNum} of 5</strong> for <strong>${escapeHtml(draftName)}</strong>. Your progress is saved—pick up right where you left off and get in front of the TopSAAS community.</p>
            <p style="margin:0;">You can launch for free or fast-track with a Verified Launch.</p>`,
          ctaLabel: "Resume Your Launch",
          ctaUrl: `${SITE_URL}/submit`,
        }),
        text: `You're on Step ${stepNum} of 5 for ${draftName} on TopSAAS.\n\nYour draft is saved—resume and submit here: ${SITE_URL}/submit`,
      };
    }

    case "sponsor_expiring": {
      const clicks = Number(data.clicks || 0);
      const hoursLeft = Math.max(1, Number(data.hoursLeft || 48));
      return {
        subject: `${productName} sponsor spotlight wraps up in ${hoursLeft}h`,
        html: wrapLayout({
          preheader: `Your TopSAAS sponsor placement for ${productName} ends soon.`,
          badge: "Expiring Soon",
          tone: "amber",
          heading: `Your sponsor spot wraps up in ~${hoursLeft} hours`,
          bodyHtml: `<p style="margin:0 0 12px;">Quick update on <strong>${escapeHtml(productName)}</strong>: your sponsor placement has delivered <strong>${clicks} direct clicks</strong> so far.</p>
            <p style="margin:0;">Want to keep your spotlight active without losing momentum? Extend your placement before the slot rotates.</p>`,
          ctaLabel: "Extend Sponsor Spot",
          ctaUrl: `${SITE_URL}/pricing`,
        }),
        text: `Your sponsor spotlight for ${productName} wraps up in ~${hoursLeft} hours (${clicks} clicks delivered so far).\n\nExtend your spot here: ${SITE_URL}/pricing`,
      };
    }

    case "sponsor_ended": {
      const clicks = Number(data.clicks || 0);
      return {
        subject: `${productName} sponsor spotlight summary (${clicks} clicks)`,
        html: wrapLayout({
          preheader: `Here is your sponsor campaign wrap-up for ${productName}.`,
          badge: "Campaign Recap",
          heading: `Sponsor recap for ${productName}`,
          bodyHtml: `<p style="margin:0 0 12px;">Your sponsor spotlight for <strong>${escapeHtml(productName)}</strong> has concluded, delivering <strong>${clicks} direct clicks</strong> to your site.</p>
            <p style="margin:0;">Your standard directory listing remains live on TopSAAS forever. Whenever you're ready for another boost, you can re-book a spot in seconds.</p>`,
          ctaLabel: "Book Another Spotlight",
          ctaUrl: `${SITE_URL}/pricing`,
        }),
        text: `Your sponsor spotlight for ${productName} has concluded with ${clicks} direct clicks delivered.\n\nYour standard directory listing remains live on TopSAAS forever. Book another spot anytime: ${SITE_URL}/pricing`,
      };
    }

    case "weekly_digest": {
      const rank = Number(data.rank || 0);
      const upvotes = Number(data.upvotes || 0);
      const clicks = Number(data.clicks || 0);
      const pastWeekNumber = Number(data.pastWeekNumber || data.weekNumber || 1);
      const exactLaunchCount = Number(data.exactLaunchCount || 0);
      const topWinners = Array.isArray(data.topWinners) ? data.topWinners : [];
      const isSubscribed = Boolean(data.isSubscribed);

      const countLead = exactLaunchCount > 0
        ? `<strong>${exactLaunchCount}</strong> SaaS and AI products launched on TopSAAS in Week ${pastWeekNumber}.`
        : `Here are the top community favorites from Week ${pastWeekNumber}:`;

      const medals = ["🥇", "🥈", "🥉"];

      const winnersHtml = topWinners.length > 0
        ? `<div style="margin:16px 0 20px;">
            <p style="margin:0 0 10px;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.04em;">Top Launches of Week ${pastWeekNumber}</p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:0 8px;">
              ${topWinners.map((w: any, idx: number) => `
                <tr>
                  <td style="padding:12px 14px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="vertical-align:middle;">
                          <div style="font-size:14px;font-weight:800;color:#0b0f19;">
                            <span style="margin-right:6px;">${medals[idx] || `#${idx+1}`}</span>
                            <a href="${SITE_URL}/products/${escapeHtml(String(w.slug || ''))}" style="color:#0b0f19;text-decoration:none;">${escapeHtml(String(w.name || ''))}</a>
                            ${w.category ? `<span style="font-size:10px;font-weight:600;color:#2563eb;background:#eff6ff;padding:2px 7px;border-radius:99px;margin-left:6px;border:1px solid #dbeafe;">${escapeHtml(String(w.category).split(',')[0].trim())}</span>` : ''}
                          </div>
                          ${w.tagline ? `<div style="font-size:12px;color:#64748b;margin-top:3px;line-height:1.4;">${escapeHtml(String(w.tagline))}</div>` : ''}
                        </td>
                        <td align="right" style="vertical-align:middle;padding-left:12px;white-space:nowrap;">
                          <span style="display:inline-block;padding:4px 10px;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;font-weight:800;color:#0b0f19;">
                            ▲ ${Number(w.upvotes || 0)}
                          </span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              `).join('')}
            </table>
          </div>`
        : "";

      const proPitchHtml = !isSubscribed
        ? `<div style="margin:22px 0 12px;padding:18px;background:linear-gradient(135deg, #f0fdf4 0%, #eff6ff 100%);border:1px solid #bbf7d0;border-radius:12px;">
            <div style="font-size:11px;font-weight:800;color:#15803d;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:4px;">Founder Spotlight</div>
            <div style="font-size:15px;font-weight:800;color:#0f172a;margin-bottom:8px;line-height:1.3;">
              Want your product featured in next week's top cohort?
            </div>
            <p style="font-size:12.5px;color:#334155;margin:0 0 12px;line-height:1.5;">
              Upgrade to <strong>Verified Launch</strong> to unlock:
            </p>
            <ul style="margin:0 0 16px;padding-left:18px;font-size:12.5px;color:#1e293b;line-height:1.6;">
              <li><strong>24-Hour Express Review</strong>: go live without waiting</li>
              <li><strong>1,500+ Word SEO Feature Article</strong> published on <code>/blog</code></li>
              <li><strong>Permanent Dofollow Backlink</strong> to boost your domain authority</li>
              <li><strong>AI-Search &amp; LLM Grounding</strong> in <code>/llms.txt</code> for ChatGPT, Perplexity &amp; Claude</li>
              <li><strong>Priority Weekly Spotlight</strong> in the upcoming launch round</li>
              <li><strong>Official Verified Badge</strong> on your card &amp; profile</li>
            </ul>
            <a href="${SITE_URL}/pricing" style="display:inline-block;background-color:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:10px 18px;border-radius:8px;">
              Upgrade to Verified Launch &rarr;
            </a>
          </div>`
        : `<p style="margin:16px 0 0;font-size:12px;color:#64748b;">Keep sharing your TopSAAS listing to earn more community upvotes and climb the leaderboard!</p>`;

      const directoryUpsellHtml = `<div style="margin:16px 0 4px;padding:14px 16px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
        <div style="font-size:12.5px;font-weight:700;color:#0f172a;margin-bottom:4px;">Need more backlinks and AI citations?</div>
        <div style="font-size:12px;color:#475569;line-height:1.5;">
          Let our team manually submit <strong>${escapeHtml(productName)}</strong> to 50 to 150+ vetted SaaS directories with screenshot proof and live portal tracking.
          <a href="${SITE_URL}/directory-submission" style="color:#2563eb;font-weight:700;text-decoration:none;">See directory packages &rarr;</a>
        </div>
      </div>`;

      const winnersText = topWinners.length > 0
        ? `\nTop Launches of Week ${pastWeekNumber}:\n` +
          topWinners.map((w: any, idx: number) => `${idx + 1}. ${w.name} (${w.upvotes} upvotes) - ${w.tagline}`).join('\n') + '\n\n'
        : '';

      return {
        subject: `Week ${pastWeekNumber} Recap: Top Launches on TopSAAS 🚀`,
        html: wrapLayout({
          preheader: `Week ${pastWeekNumber} recap: ${exactLaunchCount} products launched. See the top 3 and your performance.`,
          badge: `Week ${pastWeekNumber} Recap`,
          tone: "blue",
          heading: `Top Launches of Week ${pastWeekNumber}`,
          bodyHtml: `<p style="margin:0 0 12px;color:#334155;line-height:1.5;">${countLead}</p>
            ${winnersHtml}
            <div style="margin:20px 0 14px;border-top:1px solid #e2e8f0;padding-top:16px;">
              <p style="margin:0 0 10px;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.04em;">Your Listing Status: ${escapeHtml(productName)}</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="stat-box" style="margin:0 0 10px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background-color:#f8fafc;">
                <tr>
                  <td class="stat-cell" style="padding:12px;text-align:center;border-right:1px solid #e2e8f0;">
                    <div class="stat-label" style="font-size:11px;color:#64748b;font-weight:700;text-transform:uppercase;">Rank</div>
                    <div class="stat-value" style="font-size:20px;font-weight:800;color:#0b0f19;margin-top:2px;">#${rank || "-"}</div>
                  </td>
                  <td class="stat-cell" style="padding:12px;text-align:center;border-right:1px solid #e2e8f0;">
                    <div class="stat-label" style="font-size:11px;color:#64748b;font-weight:700;text-transform:uppercase;">Upvotes</div>
                    <div class="stat-value" style="font-size:20px;font-weight:800;color:#0b0f19;margin-top:2px;">${upvotes}</div>
                  </td>
                  <td style="padding:12px;text-align:center;">
                    <div class="stat-label" style="font-size:11px;color:#64748b;font-weight:700;text-transform:uppercase;">Clicks</div>
                    <div class="stat-value" style="font-size:20px;font-weight:800;color:#0b0f19;margin-top:2px;">${clicks}</div>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px;font-size:12px;text-align:right;">
                <a href="${SITE_URL}/analytics" style="color:#2563eb;font-weight:700;text-decoration:none;">View full launch analytics &rarr;</a>
              </p>
            </div>
            ${proPitchHtml}
            ${directoryUpsellHtml}`,
          ctaLabel: `View ${productName} on TopSAAS`,
          ctaUrl: productUrl,
          unsubscribeUrl,
        }),
        text: `TopSAAS Week ${pastWeekNumber} Recap:\n\n${exactLaunchCount} products launched last week.${winnersText}Your product (${productName}):\n- Rank: #${rank || "-"}\n- Upvotes: ${upvotes}\n- Clicks: ${clicks}\n\nView listing: ${productUrl}\n\n${!isSubscribed ? `Want your product featured in next week's top cohort? Upgrade to Verified Launch at ${SITE_URL}/pricing\n\n` : ""}Need more backlinks? We manually submit your SaaS to 50-150+ directories: ${SITE_URL}/directory-submission${unsubscribeUrl ? `\n\nUnsubscribe: ${unsubscribeUrl}` : ""}`,
      };
    }

    case "weekly_winner": {
      const rank = Math.max(1, Math.min(3, Number(data.rank || 1)));
      const upvotes = Number(data.upvotes || 0);
      const pastWeekNumber = Number(data.pastWeekNumber || data.weekNumber || 1);
      const exactLaunchCount = Number(data.exactLaunchCount || 0);
      const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : "🥉";
      const safeSlug = encodeURIComponent(slug || "topsaas");
      const winnerBadgeImgUrl = `${SITE_URL}/api/badge/${safeSlug}?style=winner&rank=${rank}&week=${pastWeekNumber}&theme=light`;
      const badgeHref = `${productUrl}?ref=badge`;
      const embedSnippet = `<a href="${badgeHref}" target="_blank" rel="noopener"><img src="${winnerBadgeImgUrl}" alt="${productName} - #${rank} Product of the Week on TopSAAS" width="268" height="54" /></a>`;
      const tweetCopy = `${medal} ${productName} just finished #${rank} Product of the Week on TopSAAS (@Joelpillar1) with ${upvotes} upvotes!\n\nThank you to everyone who supported our launch 👇\n${productUrl}`;
      const shareOnXUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetCopy)}`;
      const cohortLine = exactLaunchCount > 3
        ? `out of <strong>${exactLaunchCount} launches</strong> in Week ${pastWeekNumber}`
        : `in Week ${pastWeekNumber}`;

      return {
        subject: `${medal} ${productName} finished #${rank} on TopSAAS (Week ${pastWeekNumber})!`,
        html: wrapLayout({
          preheader: `Congrats! ${productName} won #${rank} Product of the Week with ${upvotes} upvotes. Claim your winner badge.`,
          badge: `Week ${pastWeekNumber} Winner`,
          tone: "amber",
          heading: `${medal} You finished #${rank} Product of the Week!`,
          bodyHtml: `<p style="margin:0 0 12px;color:#334155;line-height:1.6;">
              Huge congrats! <strong>${escapeHtml(productName)}</strong> ranked <strong>#${rank}</strong> ${cohortLine} with <strong>${upvotes} community upvotes</strong>.
            </p>
            <p style="margin:0 0 16px;color:#334155;line-height:1.6;">
              Founders who share their Top 3 finish on X and embed their permanent winner badge keep getting referral traffic long after launch week ends. Tag <strong>@Joelpillar1</strong> and we will repost your win.
            </p>
            <div style="margin:18px 0;padding:18px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;text-align:center;">
              <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:10px;">Your Permanent Winner Badge</div>
              <a href="${escapeHtml(badgeHref)}" style="display:inline-block;text-decoration:none;">
                <img src="${escapeHtml(winnerBadgeImgUrl)}" alt="${escapeHtml(productName)} #${rank} Product of the Week on TopSAAS" width="268" height="54" style="display:block;margin:0 auto;border:0;" />
              </a>
              <div style="margin-top:12px;text-align:left;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;line-height:1.5;color:#334155;word-break:break-all;">
                ${escapeHtml(embedSnippet)}
              </div>
            </div>
            <div style="margin:18px 0 6px;padding:14px 16px;background-color:#eff6ff;border:1px solid #dbeafe;border-radius:10px;">
              <div style="font-size:12.5px;font-weight:700;color:#0f172a;margin-bottom:4px;">Keep your SEO momentum going</div>
              <div style="font-size:12px;color:#334155;line-height:1.5;">
                Want to build 50 to 150+ high-DR directory backlinks while you ship? Our team handles every submission manually with live tracking.
                <a href="${SITE_URL}/directory-submission" style="color:#2563eb;font-weight:700;text-decoration:none;">Explore Directory Submission &rarr;</a>
              </div>
            </div>`,
          ctaLabel: "Share Your Win on X",
          ctaUrl: shareOnXUrl,
          unsubscribeUrl,
        }),
        text: `Congrats! ${productName} finished #${rank} Product of the Week on TopSAAS (Week ${pastWeekNumber}) with ${upvotes} upvotes!\n\nShare your win on X (tag @Joelpillar1 for a repost):\n${shareOnXUrl}\n\nEmbed your permanent winner badge HTML:\n${embedSnippet}\n\nView your listing: ${productUrl}\n\nKeep building domain authority with 50-150+ manual directory submissions: ${SITE_URL}/directory-submission${unsubscribeUrl ? `\n\nUnsubscribe: ${unsubscribeUrl}` : ""}`,
      };
    }

    case "weekly_buyer_digest": {
      const pastWeekNumber = Number(data.pastWeekNumber || data.weekNumber || 1);
      const exactLaunchCount = Number(data.exactLaunchCount || 0);
      const topLaunches = Array.isArray(data.topLaunches) ? data.topLaunches : [];
      const featuredDeals = Array.isArray(data.featuredDeals) ? data.featuredDeals : [];
      const medals = ["🥇", "🥈", "🥉", "#4", "#5"];

      const launchesHtml = topLaunches.length > 0
        ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:0 8px;margin:14px 0 18px;">
            ${topLaunches.map((item: any, idx: number) => {
              const itemSlug = encodeURIComponent(String(item.slug || ""));
              const itemUrl = itemSlug ? `${SITE_URL}/products/${itemSlug}` : SITE_URL;
              const cat = item.category ? String(item.category).split(",")[0].trim() : "";
              const dealPill = item.offerDiscount
                ? `<span style="font-size:10px;font-weight:700;color:#047857;background:#ecfdf5;padding:2px 7px;border-radius:99px;margin-left:6px;border:1px solid #a7f3d0;">${escapeHtml(String(item.offerDiscount))}</span>`
                : "";
              return `<tr>
                <td style="padding:12px 14px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                    <tr>
                      <td style="vertical-align:middle;">
                        <div style="font-size:14px;font-weight:800;color:#0b0f19;">
                          <span style="margin-right:6px;">${medals[idx] || `#${idx + 1}`}</span>
                          <a href="${itemUrl}" style="color:#0b0f19;text-decoration:none;">${escapeHtml(String(item.name || ""))}</a>
                          ${cat ? `<span style="font-size:10px;font-weight:600;color:#2563eb;background:#eff6ff;padding:2px 7px;border-radius:99px;margin-left:6px;border:1px solid #dbeafe;">${escapeHtml(cat)}</span>` : ""}
                          ${dealPill}
                        </div>
                        ${item.tagline ? `<div style="font-size:12px;color:#64748b;margin-top:4px;line-height:1.45;">${escapeHtml(String(item.tagline))}</div>` : ""}
                      </td>
                      <td align="right" style="vertical-align:middle;padding-left:12px;white-space:nowrap;">
                        <span style="display:inline-block;padding:4px 10px;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;font-weight:800;color:#0b0f19;">
                          ▲ ${Number(item.upvotes || 0)}
                        </span>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>`;
            }).join("")}
          </table>`
        : "";

      const dealsHtml = featuredDeals.length > 0
        ? `<div style="margin:18px 0 8px;padding:16px;background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;">
            <div style="font-size:11px;font-weight:800;color:#15803d;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:8px;">Active Founder Deals</div>
            ${featuredDeals.map((d: any) => {
              const dealUrl = d.slug ? `${SITE_URL}/products/${encodeURIComponent(String(d.slug))}` : SITE_URL;
              return `<div style="font-size:13px;color:#0f172a;margin-bottom:6px;line-height:1.45;">
                <strong><a href="${dealUrl}" style="color:#0f172a;text-decoration:none;">${escapeHtml(String(d.name || ""))}</a></strong>:
                <span style="color:#15803d;font-weight:700;">${escapeHtml(String(d.offerDiscount || ""))}</span>
              </div>`;
            }).join("")}
          </div>`
        : "";

      const leadSentence = exactLaunchCount > 0
        ? `Here are the top-voted launches from <strong>${exactLaunchCount} new SaaS and AI tools</strong> shipped on TopSAAS in Week ${pastWeekNumber}.`
        : `Here are the top-voted SaaS and AI launches on TopSAAS this week.`;

      const launchesText = topLaunches
        .map((item: any, idx: number) => `${idx + 1}. ${item.name} (${item.upvotes || 0} upvotes) - ${item.tagline || ""}\n   ${SITE_URL}/products/${encodeURIComponent(String(item.slug || ""))}`)
        .join("\n");

      const dealsText = featuredDeals.length > 0
        ? `\nActive Founder Deals:\n` +
          featuredDeals.map((d: any) => `- ${d.name}: ${d.offerDiscount} (${SITE_URL}/products/${encodeURIComponent(String(d.slug || ""))})`).join("\n") +
          "\n"
        : "";

      return {
        subject: `Monday SaaS Digest: Top ${topLaunches.length || 5} Launches of Week ${pastWeekNumber}`,
        html: wrapLayout({
          preheader: `Discover the top-voted SaaS tools and founder deals from Week ${pastWeekNumber} on TopSAAS.`,
          badge: `Monday Digest · W${pastWeekNumber}`,
          tone: "blue",
          heading: `Top SaaS Launches of Week ${pastWeekNumber}`,
          bodyHtml: `<p style="margin:0 0 12px;color:#334155;line-height:1.55;">${leadSentence}</p>
            ${launchesHtml}
            ${dealsHtml}
            <p style="margin:14px 0 0;font-size:12.5px;color:#64748b;line-height:1.5;">
              Building a SaaS product? <a href="${SITE_URL}/submit" style="color:#2563eb;font-weight:700;text-decoration:none;">Submit your launch for free</a> or <a href="${SITE_URL}/directory-submission" style="color:#2563eb;font-weight:700;text-decoration:none;">let us submit you to 50-150+ directories</a>.
            </p>`,
          ctaLabel: "Browse This Week's Leaderboard",
          ctaUrl: SITE_URL,
          unsubscribeUrl,
        }),
        text: `TopSAAS Monday Digest (Week ${pastWeekNumber})\n\n${launchesText}\n${dealsText}\nExplore this week's leaderboard: ${SITE_URL}\nSubmit your SaaS: ${SITE_URL}/submit${unsubscribeUrl ? `\n\nUnsubscribe: ${unsubscribeUrl}` : ""}`,
      };
    }

    case "welcome_founder": {
      const rank = Number(data.rank || 0);
      const upvotes = Number(data.upvotes || 0);
      const clicks = Number(data.clicks || 0);
      const firstName = data.firstName ? ` ${String(data.firstName)}` : "";
      return {
        subject: `Welcome to TopSAAS — ${productName} has ${upvotes} upvotes!`,
        html: wrapLayout({
          preheader: `Welcome to TopSAAS! Here is where ${productName} stands right now.`,
          badge: "Welcome",
          tone: "green",
          heading: `Welcome to TopSAAS${firstName}!`,
          bodyHtml: `<p style="margin:0 0 12px;">Thanks for launching <strong>${escapeHtml(productName)}</strong> on TopSAAS. Here is a quick snapshot of how your listing is performing right now:</p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="stat-box" style="margin:0 0 14px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background-color:#f8fafc;">
              <tr>
                <td class="stat-cell" style="padding:12px;text-align:center;border-right:1px solid #e2e8f0;">
                  <div class="stat-label" style="font-size:11px;color:#64748b;font-weight:700;text-transform:uppercase;">Rank</div>
                  <div class="stat-value" style="font-size:20px;font-weight:800;color:#0b0f19;margin-top:2px;">#${rank || "—"}</div>
                </td>
                <td class="stat-cell" style="padding:12px;text-align:center;border-right:1px solid #e2e8f0;">
                  <div class="stat-label" style="font-size:11px;color:#64748b;font-weight:700;text-transform:uppercase;">Upvotes</div>
                  <div class="stat-value" style="font-size:20px;font-weight:800;color:#0b0f19;margin-top:2px;">${upvotes}</div>
                </td>
                <td style="padding:12px;text-align:center;">
                  <div class="stat-label" style="font-size:11px;color:#64748b;font-weight:700;text-transform:uppercase;">Clicks</div>
                  <div class="stat-value" style="font-size:20px;font-weight:800;color:#0b0f19;margin-top:2px;">${clicks}</div>
                </td>
              </tr>
            </table>
            <p style="margin:0;">We'll keep you posted as you hit new upvote milestones and climb the leaderboard. Share your listing to get more eyes on ${escapeHtml(productName)}!</p>`,
          ctaLabel: `View ${productName} Live`,
          ctaUrl: productUrl,
        }),
        text: `Welcome to TopSAAS${firstName}!\n\nHere is how ${productName} is performing right now:\n- Rank: #${rank || "—"}\n- Upvotes: ${upvotes}\n- Clicks: ${clicks}\n\nView your listing: ${productUrl}`,
      };
    }

    case "welcome_user": {
      const firstName = data.firstName ? ` ${String(data.firstName)}` : "";
      return {
        subject: "Welcome to TopSAAS — launch your SaaS for free",
        html: wrapLayout({
          preheader: "Welcome to TopSAAS! Submit your SaaS or AI tool for free in under 2 minutes.",
          badge: "Welcome",
          tone: "blue",
          heading: `Welcome to TopSAAS${firstName}!`,
          bodyHtml: `<p style="margin:0 0 12px;">Thanks for joining the <strong>TopSAAS</strong> community—where founders, builders, and early adopters discover new SaaS and AI tools every week.</p>
            <p style="margin:0 0 12px;">We noticed you haven't submitted a product yet. If you're building something, you can launch it in our directory for <strong>free in under 2 minutes</strong> and start collecting upvotes, feedback, and direct traffic.</p>
            <p style="margin:0;">Have questions? Just hit reply—we read every message.</p>`,
          ctaLabel: "Launch Your SaaS Free",
          ctaUrl: `${SITE_URL}/submit`,
        }),
        text: `Welcome to TopSAAS${firstName}!\n\nWe noticed you haven't submitted a product yet. If you're building a SaaS or AI tool, you can launch it for free in under 2 minutes and start collecting upvotes and direct traffic.\n\nSubmit here: ${SITE_URL}/submit`,
      };
    }

    case "sponsor_outreach": {
      const founderName = data.founderName ? String(data.founderName).trim() : "";
      const greeting = founderName ? `Hey ${escapeHtml(founderName)},` : "Hey there,";
      const productName = String(data.productName || "your product");
      const productSlug = String(data.productSlug || "").replace(/^\/+/, "");
      const productUrl = productSlug ? `${SITE_URL}/products/${encodeURIComponent(productSlug)}` : SITE_URL;
      const rank = Number(data.rank || 0);
      const upvotes = Number(data.upvotes || 0);
      const clicks = Number(data.clicks || 0);
      const weekNumber = Number(data.weekNumber || 7);
      const customHook = data.customHook ? String(data.customHook).trim() : "";
      const subject = String(
        data.subject ||
          (upvotes > 0
            ? `${productName} hit ${upvotes} upvotes on TopSAAS — boost idea`
            : `Boosting ${productName} in Week ${weekNumber} on TopSAAS`)
      );

      const statsRow = `
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0 18px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;">
          <tr>
            <td width="33%" align="center" style="padding:12px 8px;border-right:1px solid #e2e8f0;">
              <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;">Rank</div>
              <div style="font-size:16px;font-weight:800;color:#0f172a;margin-top:2px;">${rank > 0 ? `#${rank}` : "Live"}</div>
            </td>
            <td width="33%" align="center" style="padding:12px 8px;border-right:1px solid #e2e8f0;">
              <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;">Upvotes</div>
              <div style="font-size:16px;font-weight:800;color:#2563eb;margin-top:2px;">▲ ${upvotes}</div>
            </td>
            <td width="34%" align="center" style="padding:12px 8px;">
              <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;">Clicks</div>
              <div style="font-size:16px;font-weight:800;color:#0f172a;margin-top:2px;">${clicks}</div>
            </td>
          </tr>
        </table>`;

      const bodyHtml = `
        <p style="margin:0 0 12px;">${greeting}</p>
        <p style="margin:0 0 12px;"><strong>${escapeHtml(productName)}</strong> is live in <strong>Week ${weekNumber}</strong> on <a href="${productUrl}" style="color:#2563eb;text-decoration:none;font-weight:600;">TopSAAS</a>${customHook ? ` — ${escapeHtml(customHook)}` : "."}</p>
        ${statsRow}
        <p style="margin:0 0 12px;">If you want to push <strong>${escapeHtml(productName)}</strong> higher and capture more clicks while Week ${weekNumber} is active, here are two ways to stand out:</p>
        <ul style="margin:0 0 16px;padding-left:18px;">
          <li style="margin-bottom:8px;"><strong>Featured or Sidebar Sponsor Spot</strong> (<a href="${SITE_URL}/pricing" style="color:#2563eb;text-decoration:none;">topsaas.space/pricing</a>) — pins ${escapeHtml(productName)} above the fold on the homepage and directory rails so every visitor sees it first.</li>
          <li style="margin-bottom:8px;"><strong>Verified Launch (one-time)</strong> (<a href="${SITE_URL}/profile?tab=live" style="color:#2563eb;text-decoration:none;">upgrade in dashboard</a>) — locks in a <strong>permanent dofollow SEO backlink</strong>, a <strong>1,500+ word /blog feature article</strong>, indexes you in <code>/llms.txt</code> &amp; Schema.org for <strong>ChatGPT, Perplexity, Claude &amp; Google</strong>, and gives you a 7-day Top 3 category spotlight.</li>
        </ul>
        <p style="margin:0;">Happy to help if you have any questions—just hit reply.<br/>— Joel, TopSAAS</p>
      `;

      const textGreeting = founderName ? `Hey ${founderName},` : "Hey there,";
      return {
        subject,
        html: wrapLayout({
          preheader: `Week ${weekNumber} stats for ${productName} + how to get featured above the fold.`,
          badge: `Week ${weekNumber} Spotlight`,
          tone: "blue",
          heading: `${productName} on TopSAAS`,
          bodyHtml,
          ctaLabel: `Upgrade or Sponsor ${productName} →`,
          ctaUrl: `${SITE_URL}/profile?tab=live`,
        }),
        text: `${textGreeting}\n\n${productName} is live in Week ${weekNumber} on TopSAAS (${productUrl}).\nStats: Rank #${rank || "—"} | ${upvotes} upvotes | ${clicks} clicks\n\nTwo ways to boost ${productName}:\n1. Featured or Sidebar Sponsor Spot: ${SITE_URL}/pricing\n2. Verified Launch (one-time dofollow backlink + 1,500+ word /blog feature + /llms.txt AI indexing): ${SITE_URL}/profile?tab=live\n\n— Joel, TopSAAS`,
      };
    }

    case "custom": {
      const subject = String(data.subject || "Message from TopSAAS");
      const heading = String(data.heading || subject);
      const preheader = String(data.preheader || subject);
      const badge = String(data.badge || "TopSAAS Launch");
      const bodyHtml = String(data.bodyHtml || `<p>${escapeHtml(data.text || "")}</p>`);
      const ctaLabel = data.ctaLabel ? String(data.ctaLabel) : undefined;
      const ctaUrl = data.ctaUrl ? String(data.ctaUrl) : undefined;
      const text = String(data.text || "");

      return {
        subject,
        html: wrapLayout({
          preheader,
          badge,
          tone: (data.tone as BadgeTone) || "blue",
          heading,
          bodyHtml,
          ctaLabel,
          ctaUrl,
        }),
        text,
      };
    }
  }
}

async function sendViaResendWithRetry(params: {
  apiKey: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}): Promise<{ ok: boolean; id?: string; status: number; error?: string }> {
  const { apiKey, to, subject, html, text, idempotencyKey } = params;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
  }

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers,
        body: JSON.stringify({
          from: DEFAULT_FROM,
          reply_to: DEFAULT_REPLY_TO,
          to: [to],
          subject,
          html,
          text,
        }),
      });

      const bodyText = await res.text();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(bodyText);
      } catch {
        // non-JSON response
      }

      if (res.ok) {
        return { ok: true, id: String(parsed.id || ""), status: res.status };
      }

      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt === maxAttempts) {
        return {
          ok: false,
          status: res.status,
          error: String(parsed.message || bodyText || `HTTP ${res.status}`),
        };
      }

      const retryAfterSec = Number(res.headers.get("retry-after") || "0");
      const delayMs =
        retryAfterSec > 0 ? retryAfterSec * 1000 : 400 * Math.pow(2, attempt - 1);
      await new Promise((r) => setTimeout(r, delayMs));
    } catch (err) {
      if (attempt === maxAttempts) {
        return {
          ok: false,
          status: 500,
          error: (err as Error)?.message || "Network error calling Resend",
        };
      }
      await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt - 1)));
    }
  }

  return { ok: false, status: 500, error: "Exhausted retry attempts" };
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
    const resendApiKey = Deno.env.get("RESEND_API_KEY") || "";
    if (!resendApiKey) {
      return new Response(
        JSON.stringify({ error: "RESEND_API_KEY secret is not configured" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const payload = (await req.json()) as SendEmailPayload;
    const { type, data = {}, idempotencyKey } = payload;
    let to = typeof payload.to === "string" ? payload.to.trim() : "";

    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const supabase =
      supabaseUrl && supabaseServiceKey
        ? createClient(supabaseUrl, supabaseServiceKey)
        : null;

    // Resolve product owner's email server-side when omitted (e.g. client-triggered upvote milestone)
    if ((!to || !to.includes("@")) && supabase && typeof data.productId === "string" && data.productId.trim()) {
      const pid = data.productId.trim();
      const bareId = pid.replace(/^prod-/, "");
      const [{ data: prodRow }, { data: subRow }] = await Promise.all([
        supabase
          .from("products")
          .select("id, submitted_by, sponsor_contact_email")
          .or(`id.eq.${pid},id.eq.prod-${bareId}`)
          .limit(1)
          .maybeSingle(),
        supabase
          .from("submissions")
          .select("id, backer_email, submitted_by")
          .eq("id", bareId)
          .limit(1)
          .maybeSingle(),
      ]);

      let ownerEmail =
        (subRow?.backer_email && String(subRow.backer_email).trim()) ||
        (prodRow?.sponsor_contact_email && String(prodRow.sponsor_contact_email).trim()) ||
        "";

      const ownerUserId = prodRow?.submitted_by || subRow?.submitted_by;
      if (!ownerEmail && ownerUserId) {
        const { data: profileRow } = await supabase
          .from("profiles")
          .select("email")
          .eq("id", ownerUserId)
          .maybeSingle();
        if (profileRow?.email) ownerEmail = String(profileRow.email).trim();
      }

      if (!ownerEmail || !ownerEmail.includes("@")) {
        return new Response(
          JSON.stringify({ ok: true, skipped: true, reason: "no_owner_email" }),
          {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      to = ownerEmail;
    }

    if (!type || !to || !to.includes("@")) {
      return new Response(
        JSON.stringify({ error: "Valid 'type' and 'to' email are required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Deduplicate via email_logs when an idempotencyKey is provided
    if (supabase && idempotencyKey) {
      const { data: existing } = await supabase
        .from("email_logs")
        .select("id, resend_email_id, status")
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle();

      if (existing && existing.status === "sent") {
        return new Response(
          JSON.stringify({
            ok: true,
            skipped: true,
            id: existing.resend_email_id,
          }),
          {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
    }

    const { subject, html, text } = buildEmailContent(type, data);
    const result = await sendViaResendWithRetry({
      apiKey: resendApiKey,
      to: to.trim(),
      subject,
      html,
      text,
      idempotencyKey,
    });

    if (supabase) {
      try {
        await supabase.from("email_logs").upsert(
          {
            idempotency_key: idempotencyKey || null,
            email_type: type,
            recipient: to.trim().toLowerCase(),
            subject,
            resend_email_id: result.id || null,
            status: result.ok ? "sent" : "failed",
            error: result.error || null,
            metadata: data,
          },
          { onConflict: "idempotency_key" }
        );
      } catch (logErr) {
        console.warn("Could not log to email_logs:", logErr);
      }
    }

    if (!result.ok) {
      console.error("Resend send failed:", result.status, result.error);
      return new Response(
        JSON.stringify({ error: result.error || "Failed to send email" }),
        {
          status: result.status >= 400 ? result.status : 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(JSON.stringify({ ok: true, id: result.id }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("send-email error:", err);
    return new Response(
      JSON.stringify({ error: (err as Error)?.message || "Internal Server Error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

