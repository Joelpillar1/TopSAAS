import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Globe2,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';
import {
  DIRECTORY_SUBMISSION_CHECKOUT_URLS,
  DIRECTORY_SUBMISSION_PLANS,
  formatDirectoryPrice,
  getDirectorySubmissionPlan,
  getDirectorySubmissionSlugs,
  type DirectorySubmissionPlanId,
} from '../data/directorySubmissionPlans';
import { autofillWithOpenAI, formatAutofillErrorMessage } from '../utils/autofill';
import {
  createDirectorySubmissionOrder,
  loadDirectorySubmissionOrder,
  updateDirectorySubmissionOrderDetails,
} from '../utils/db';
import { navigateTo } from '../utils/nav';
import { playSound } from '../utils/sound';

interface DirectorySubmissionCheckoutPageProps {
  soundEnabled: boolean;
  userEmail?: string | null;
  onSignInRequest?: () => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Direct Whop checkout links. Env values can override the built-in links.
const getCheckoutUrl = (planId: DirectorySubmissionPlanId): string => {
  const env = import.meta.env;
  const raw =
    planId === 'priority'
      ? env.VITE_DIRECTORY_SUBMISSION_CHECKOUT_PRIORITY || env.VITE_DIRECTORY_SUBMISSION_CHECKOUT_URL
      : planId === 'growth'
        ? env.VITE_DIRECTORY_SUBMISSION_CHECKOUT_GROWTH || env.VITE_DIRECTORY_SUBMISSION_CHECKOUT_URL
        : env.VITE_DIRECTORY_SUBMISSION_CHECKOUT_STARTER || env.VITE_DIRECTORY_SUBMISSION_CHECKOUT_URL;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (/^https:\/\//i.test(trimmed)) return trimmed;
  }
  return DIRECTORY_SUBMISSION_CHECKOUT_URLS[planId];
};

const normalizeUrl = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

// Converts the HTML description returned by AI autofill into plain text.
const htmlToPlainText = (html: string): string => {
  if (!html) return '';
  const withBreaks = html
    .replace(/<\s*br\s*\/?\s*>/gi, '\n')
    .replace(/<\s*\/\s*(p|div|h[1-6]|li|blockquote)\s*>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, '');
  return withBreaks
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const readPlanFromUrl = () => {
  try {
    return getDirectorySubmissionPlan(new URLSearchParams(window.location.search).get('plan'));
  } catch {
    return DIRECTORY_SUBMISSION_PLANS[0];
  }
};

const inputClass =
  'w-full rounded-xl border border-neutral-200 bg-surface py-2.5 pl-9 pr-3 text-sm font-medium text-neutral-900 outline-none transition-colors placeholder:text-neutral-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100';
const plainInputClass =
  'w-full rounded-xl border border-neutral-200 bg-surface px-3 py-2.5 text-sm font-medium text-neutral-900 outline-none transition-colors placeholder:text-neutral-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

export const DirectorySubmissionCheckoutPage: React.FC<DirectorySubmissionCheckoutPageProps> = ({
  soundEnabled,
  userEmail = null,
  onSignInRequest,
}) => {
  const [planId, setPlanId] = useState<DirectorySubmissionPlanId>(() => readPlanFromUrl().id);
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState(userEmail || '');
  const [productName, setProductName] = useState('');
  const [productUrl, setProductUrl] = useState(() => {
    try {
      const raw = new URLSearchParams(window.location.search).get('url');
      return raw ? normalizeUrl(raw) : '';
    } catch {
      return '';
    }
  });
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [websitePermission, setWebsitePermission] = useState(false);
  const [isAutofilling, setIsAutofilling] = useState(false);
  const [autofillSuccess, setAutofillSuccess] = useState(false);
  const [autofillError, setAutofillError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftOrderId, setDraftOrderId] = useState<string | null>(null);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftLoaded, setDraftLoaded] = useState(false);

  const plan = getDirectorySubmissionPlan(planId);
  const checkoutUrl = getCheckoutUrl(plan.id);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Checkout · Directory Submission · TopSAAS';
    return () => {
      document.title = prevTitle;
    };
  }, []);

  useEffect(() => {
    if (userEmail) {
      setEmail((current) => current || userEmail);
    }
  }, [userEmail]);

  // Claim link from the MCP server: /directory-submission/checkout?plan=...&draft=<orderId>
  // Load the saved draft and prefill the form. The order is updated on submit.
  useEffect(() => {
    let alive = true;
    const draftId = new URLSearchParams(window.location.search).get('draft');
    if (!draftId) return;
    setDraftOrderId(draftId);
    setDraftLoading(true);
    loadDirectorySubmissionOrder(draftId).then((order) => {
      if (!alive) return;
      setDraftLoading(false);
      if (!order) {
        setError('We could not find this draft. Check the link, or fill the form again.');
        return;
      }
      if (order.status === 'paid') {
        setError('This draft is already paid. Check your email for the order details.');
        return;
      }
      setPlanId(
        order.directoryCount >= 150 || order.totalCents >= 34900
          ? 'priority'
          : order.directoryCount >= 100 || order.totalCents >= 17900
            ? 'growth'
            : 'starter'
      );
      setContactName(order.contactName || '');
      setEmail(order.email || '');
      setProductName(order.productName || '');
      setProductUrl(order.productUrl || '');
      setTagline((order.tagline || '').slice(0, 100));
      setDescription((order.description || '').slice(0, 2000));
      setWebsitePermission(Boolean(order.websitePermission));
      setDraftLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const selectPlan = (id: DirectorySubmissionPlanId) => {
    playSound('click', soundEnabled);
    setPlanId(id);
    setError(null);
    try {
      window.history.replaceState(
        {},
        '',
        `/directory-submission/checkout?plan=${id}${draftOrderId ? `&draft=${encodeURIComponent(draftOrderId)}` : ''}`
      );
    } catch {
      // Ignore history errors in restricted environments.
    }
  };

  const goBack = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    playSound('click', soundEnabled);
    navigateTo('/directory-submission');
  };

  const handleAutofill = async () => {
    const cleanUrl = normalizeUrl(productUrl);
    if (!cleanUrl) {
      setAutofillError('Add your product URL first, then click Fill with AI.');
      return;
    }
    try {
      const parsed = new URL(cleanUrl);
      if (!parsed.hostname.includes('.')) throw new Error('invalid');
    } catch {
      setAutofillError('Add a valid product URL, like https://yourproduct.com.');
      return;
    }

    playSound('click', soundEnabled);
    setProductUrl(cleanUrl);
    setIsAutofilling(true);
    setAutofillError(null);
    setError(null);

    try {
      const res = await autofillWithOpenAI(cleanUrl);
      if (!res.ok || !res.data) {
        setIsAutofilling(false);
        setAutofillError(
          formatAutofillErrorMessage(res.error, cleanUrl) || 'Failed to auto-fill details from website.'
        );
        return;
      }

      const d = res.data;
      if (d.name) setProductName(d.name);
      if (d.tagline) setTagline(d.tagline.slice(0, 100));
      if (d.description) setDescription(htmlToPlainText(d.description).slice(0, 2000));
      setIsAutofilling(false);
      setAutofillSuccess(true);
      playSound('success', soundEnabled);
      window.setTimeout(() => setAutofillSuccess(false), 3000);
    } catch (err: unknown) {
      setIsAutofilling(false);
      const message = err instanceof Error ? err.message : undefined;
      setAutofillError(formatAutofillErrorMessage(message, cleanUrl) || 'Something went wrong while auto-filling.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = contactName.trim();
    const cleanEmail = email.trim();
    const cleanProduct = productName.trim();
    const cleanUrl = normalizeUrl(productUrl);
    const cleanTagline = tagline.trim();
    const cleanDescription = description.trim();

    if (!cleanName) {
      setError('Add your name.');
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setError('Add a valid email address.');
      return;
    }
    if (!cleanProduct) {
      setError('Add your product name.');
      return;
    }
    if (!cleanUrl) {
      setError('Add your product URL.');
      return;
    }
    try {
      const parsed = new URL(cleanUrl);
      if (!parsed.hostname.includes('.')) throw new Error('invalid');
    } catch {
      setError('Add a valid product URL, like https://yourproduct.com.');
      return;
    }
    if (!cleanTagline) {
      setError('Add a short tagline for your product.');
      return;
    }
    if (!cleanDescription) {
      setError('Add a full description of your product.');
      return;
    }
    if (!websitePermission) {
      setError('Give TopSAAS permission to explore your website before you proceed.');
      return;
    }

    setSubmitting(true);
    setError(null);
    const details = {
      productUrl: cleanUrl,
      productName: cleanProduct,
      contactName: cleanName,
      email: cleanEmail,
      tagline: cleanTagline,
      description: cleanDescription,
      websitePermission,
      directorySlugs: getDirectorySubmissionSlugs(plan),
      unitPriceCents: Math.round(plan.priceCents / plan.count),
      totalCents: plan.priceCents,
    };
    let orderId: string | undefined;
    if (draftOrderId) {
      const updated = await updateDirectorySubmissionOrderDetails(draftOrderId, details);
      if (updated) orderId = draftOrderId;
    }
    if (!orderId) {
      const result = await createDirectorySubmissionOrder(details);
      if (!result.ok) {
        setSubmitting(false);
        setError('We could not save your details. Please try again in a moment.');
        return;
      }
      orderId = result.orderId;
    }
    setSubmitting(false);

    playSound('success', soundEnabled);

    const successUrl = `${window.location.origin}/directory-submission/checkout/success${
      orderId ? `?order=${encodeURIComponent(orderId)}` : ''
    }`;
    const separator = checkoutUrl.includes('?') ? '&' : '?';
    const orderParam = orderId ? `&metadata[order_id]=${encodeURIComponent(orderId)}` : '';
    setRedirecting(true);
    window.location.assign(
      `${checkoutUrl}${separator}redirect_url=${encodeURIComponent(successUrl)}&email=${encodeURIComponent(cleanEmail)}${orderParam}`
    );
  };

  return (
    <main className="font-submission mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <a
        href="/directory-submission"
        onClick={goBack}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-neutral-500 transition-colors hover:text-neutral-950"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to directory submission</span>
      </a>

      <div className="mt-5 max-w-2xl">
        <p className="text-[11px] font-black uppercase tracking-[0.16em] text-blue-gradient">Checkout</p>
        <h1 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
          Directory submission checkout
        </h1>
        <p className="mt-2 text-sm font-medium text-neutral-600">
          Pick your plan, then proceed by entering your product details. We use them to write and send every
          submission.
        </p>
      </div>

      <div className="mt-7 grid gap-5 lg:grid-cols-[1fr_360px] lg:items-start">
        {/* Details form */}
        <section className="rounded-2xl border border-neutral-200 bg-surface p-5 sm:p-6" aria-label="Your details">
          <h2 className="text-lg font-black tracking-tight text-neutral-950">
            Proceed: enter your details
          </h2>
          <p className="mt-0.5 text-[12.5px] font-medium text-neutral-500">
            All fields are required so we can submit your product.
          </p>
          {draftLoading && (
            <p className="mt-3 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-[12px] font-medium text-neutral-500">
              Loading your draft...
            </p>
          )}
          {draftLoaded && (
            <p className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-[12px] font-semibold text-blue-700">
              Draft from your agent loaded. Check the details, then continue to payment.
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-5" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-[11px] font-bold uppercase tracking-wide text-neutral-500">
                Founder name
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Jane Founder"
                    autoComplete="name"
                    className={inputClass}
                  />
                </div>
              </label>

              <label className="block text-[11px] font-bold uppercase tracking-wide text-neutral-500">
                Email address
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@yourproduct.com"
                    autoComplete="email"
                    className={inputClass}
                  />
                </div>
                <span className="mt-1.5 block text-[11px] font-medium normal-case tracking-normal text-neutral-500">
                  {userEmail ? (
                    <>Use this same Google email to track progress in your dashboard.</>
                  ) : (
                    <>
                      Use your Google email to track progress at{' '}
                      <span className="font-semibold text-neutral-700">portal.topsaas.space</span>
                      {onSignInRequest && (
                        <>
                          {' '}·{' '}
                          <button
                            type="button"
                            onClick={onSignInRequest}
                            className="font-bold text-blue-gradient hover:underline cursor-pointer"
                          >
                            Sign in with Google
                          </button>
                        </>
                      )}
                    </>
                  )}
                </span>
              </label>
            </div>

            <label className="mt-4 block text-[11px] font-bold uppercase tracking-wide text-neutral-500">
              Product name
              <div className="relative mt-1.5">
                <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Your Product"
                  autoComplete="organization"
                  className={inputClass}
                />
              </div>
            </label>

            <div className="mt-4">
              <label
                htmlFor="checkout-product-url"
                className="block text-[11px] font-bold uppercase tracking-wide text-neutral-500"
              >
                Product URL
              </label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Globe2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    id="checkout-product-url"
                    type="text"
                    inputMode="url"
                    value={productUrl}
                    onChange={(e) => {
                      setProductUrl(e.target.value);
                      if (autofillError) setAutofillError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAutofill();
                      }
                    }}
                    placeholder="https://yourproduct.com"
                    autoComplete="url"
                    className={inputClass}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleAutofill()}
                  disabled={isAutofilling || !productUrl.trim()}
                  className={`btn-primary btn-cta inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-60 ${
                    autofillSuccess ? '!bg-emerald-600 !border-emerald-700' : ''
                  }`}
                >
                  {isAutofilling ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Analyzing site...</span>
                    </>
                  ) : autofillSuccess ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Filled with AI!</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Fill with AI</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1 text-[11px] font-medium text-neutral-400">
                Add your product URL, then let AI fill the product name, short description, and full description.
              </p>
              {autofillError && (
                <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-700">
                  {autofillError}
                </p>
              )}
            </div>

            <label className="mt-4 block text-[11px] font-bold uppercase tracking-wide text-neutral-500">
              Short Description
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="A one-line description of what your product does"
                maxLength={100}
                className={`mt-1.5 ${plainInputClass}`}
              />
              <span className="mt-1 block text-[11px] font-medium normal-case tracking-normal text-neutral-400">
                {tagline.length}/100 characters
              </span>
            </label>

            <label className="mt-4 block text-[11px] font-bold uppercase tracking-wide text-neutral-500">
              Full Description
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What it does, who it is for, and what makes it different."
                rows={6}
                maxLength={2000}
                className={`mt-1.5 resize-y ${plainInputClass}`}
              />
              <span className="mt-1 block text-[11px] font-medium normal-case tracking-normal text-neutral-400">
                {description.length}/2000 characters
              </span>
            </label>

            <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50/70 px-3.5 py-3">
              <input
                type="checkbox"
                checked={websitePermission}
                onChange={(e) => setWebsitePermission(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-neutral-300 accent-neutral-950"
              />
              <span className="text-[12.5px] font-medium leading-relaxed text-neutral-700">
                I give TopSAAS permission to explore my website to learn more about what my product does for the
                directory submission.
              </span>
            </label>

            {error && (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || redirecting}
              className="btn-primary btn-cta mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-3.5 text-[15px] font-bold text-white cursor-pointer disabled:opacity-70"
            >
              {redirecting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Redirecting to checkout…</span>
                </>
              ) : submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving your details</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  <span>Proceed to checkout</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
            <p className="mt-2 text-center text-[11px] font-medium text-neutral-400">
              You continue to Whop checkout to pay {formatDirectoryPrice(plan.priceCents)}.
            </p>
          </form>
        </section>

        {/* Order summary */}
        <aside className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-5 lg:sticky lg:top-24" aria-label="Order summary">
          <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wide text-neutral-500">
            <CreditCard className="h-3.5 w-3.5 text-blue-gradient" />
            Order summary
          </p>

          <div className="mt-4 space-y-2">
            {DIRECTORY_SUBMISSION_PLANS.map((p) => {
              const active = p.id === plan.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPlan(p.id)}
                  aria-pressed={active}
                  className={`w-full rounded-xl border bg-surface px-3 py-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-blue-600 ring-1 ring-blue-600'
                      : 'border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-neutral-500">
                      {p.name}
                    </span>
                    {active && <Check className="h-4 w-4 shrink-0 text-blue-gradient" />}
                  </span>
                  <span className="mt-0.5 flex items-baseline justify-between gap-2">
                    <span className="font-mono-num text-lg font-black text-neutral-950">
                      {formatDirectoryPrice(p.priceCents)}
                    </span>
                    <span className="text-[11.5px] font-semibold text-neutral-600">
                      {p.count} directories
                    </span>
                  </span>
                  <span className="mt-0.5 block text-[11px] font-medium text-neutral-500">
                    {p.perDirectory} per directory
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 space-y-1.5 rounded-xl border border-neutral-200 bg-surface px-3 py-2.5 text-[12px] font-medium text-neutral-600">
            <div className="flex justify-between gap-3">
              <span>Plan</span>
              <span className="font-bold text-neutral-900">
                {plan.name} · {plan.count} directories
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span>Billing</span>
              <span className="font-bold text-neutral-900">One time</span>
            </div>
            <div className="flex justify-between gap-3 border-t border-neutral-200 pt-1.5">
              <span className="font-bold text-neutral-900">Total</span>
              <span className="font-mono-num font-black text-neutral-950">
                {formatDirectoryPrice(plan.priceCents)}
              </span>
            </div>
          </div>

          <ul className="mt-4 space-y-2 text-[12px] font-medium text-neutral-700">
            {[
              `${plan.count} hand-made directory submissions`,
              'The top dofollow directories by domain rating',
              'Screenshot proof for every form',
              'Email when each listing goes live',
              'A credit if we cannot submit a directory',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-gradient" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <p className="mt-4 flex items-start gap-2 text-[11px] font-medium leading-relaxed text-neutral-500">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
            <span>
              One-time payment. First submissions within 48 business hours. Each directory decides whether and when it
              lists you.
            </span>
          </p>
        </aside>
      </div>
    </main>
  );
};
