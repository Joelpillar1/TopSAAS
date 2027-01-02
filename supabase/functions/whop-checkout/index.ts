import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface CheckoutRequestBody {
  plan_type: '1mo' | '3mo' | '1yr' | '7days' | '30days' | 'weekly_relaunch' | 'onetime' | 'per_product_pass';
  product_name: string;
  target_product_id?: string;
  customer_email?: string;
  return_url?: string;
  ml_visitor_id?: string;
  ml_session_id?: string;
  sponsor_id?: string;
  sponsor_name?: string;
  sponsor_url?: string;
  sponsor_logo?: string;
  sponsor_tagline?: string;
  sponsor_category?: string;
  sponsor_product_id?: string;
  sponsor_email?: string;
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body: CheckoutRequestBody = await req.json();
    const { plan_type, product_name, target_product_id, customer_email, return_url } = body;
    const sponsorMetadata = {
      sponsor_id: body.sponsor_id || '',
      sponsor_name: body.sponsor_name || product_name || '',
      sponsor_url: body.sponsor_url || '',
      sponsor_logo: body.sponsor_logo || '',
      sponsor_tagline: body.sponsor_tagline || '',
      sponsor_category: body.sponsor_category || '',
      sponsor_product_id: body.sponsor_product_id || target_product_id || '',
      sponsor_email: body.sponsor_email || customer_email || '',
    };

    // Read Trackkit attribution IDs from body or request cookies
    const cookieHeader = req.headers.get('cookie') || '';
    const getCookie = (name: string) => {
      const match = cookieHeader.match(new RegExp(`(^|;\\s*)${name}=([^;]*)`));
      return match ? decodeURIComponent(match[2]) : '';
    };

    const visitorId = body.ml_visitor_id || getCookie('ml_vid') || '';
    const sessionId = body.ml_session_id || getCookie('ml_sid') || '';

    if (!plan_type) {
      return new Response(
        JSON.stringify({ error: 'plan_type is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Attempt to load settings from whop_payments_config table
    const { data: configRows } = await supabase
      .from('whop_payments_config')
      .select('key, value');

    const config: Record<string, string> = {};
    if (configRows) {
      for (const row of configRows) {
        if (row.key && row.value) config[row.key] = row.value;
      }
    }

    const apiKey = config['api_key'] || Deno.env.get('WHOP_API_KEY') || '';

    // Check for explicit custom checkout URLs or plan IDs
    let planKey = '1mo';
    const rawPlan = String(plan_type).toLowerCase();
    if (rawPlan === 'featured_1wk' || rawPlan === 'featured1wk' || rawPlan === 'featured-1wk') {
      planKey = 'featured_1wk';
    } else if (rawPlan === 'featured_1mo' || rawPlan === 'featured1mo' || rawPlan === 'featured-1mo') {
      planKey = 'featured_1mo';
    } else if (rawPlan === 'sponsor_1wk' || rawPlan === 'sponsor1wk' || rawPlan === 'sponsor-1wk' || rawPlan === '1wk') {
      planKey = 'sponsor_1wk';
    } else if (rawPlan === 'weekly_relaunch' || rawPlan === 'weekly-relaunch' || rawPlan === 'relaunch') {
      planKey = 'weekly_relaunch';
    } else if (rawPlan === 'onetime' || rawPlan === 'one-time' || rawPlan === 'one-time-fe' || rawPlan === 'lifetime' || rawPlan === 'verified_launch') {
      planKey = 'onetime';
    } else if (rawPlan === 'per_product_pass' || rawPlan === 'per-product-pass' || rawPlan === 'pro_monthly' || rawPlan === 'pro') {
      planKey = 'per_product_pass';
    } else if (rawPlan === '3mo') {
      planKey = '3mo';
    } else if (rawPlan === '1yr') {
      planKey = '1yr';
    }

    const isNewYearPromoActive = Date.now() < Date.UTC(2027, 0, 7, 23, 59, 59);
    const verifiedCheckoutUrl = isNewYearPromoActive
      ? 'https://whop.com/checkout/plan_B4wY8ei9eab1S'
      : 'https://whop.com/checkout/plan_weg76xbB1yJCO';

    const defaultCheckoutUrls: Record<string, string> = {
      weekly_relaunch: 'https://whop.com/checkout/plan_81SmEHd2w16EG',
      onetime: verifiedCheckoutUrl,
      per_product_pass: verifiedCheckoutUrl,
      sponsor_1wk: 'https://whop.com/checkout/plan_Ux5pdAxT3WN7D',
      '1wk': 'https://whop.com/checkout/plan_Ux5pdAxT3WN7D',
      featured_1wk: 'https://whop.com/checkout/plan_YGXtgHZnspc77',
      featured_1mo: 'https://whop.com/checkout/plan_GBN00B27YgYdx',
      sponsor_1mo: 'https://whop.com/checkout/plan_bUdLJ46TGXi2C',
      '1mo': 'https://whop.com/checkout/plan_bUdLJ46TGXi2C',
      '3mo': 'https://whop.com/checkout/plan_SMad32AkVoMeu',
      '1yr': 'https://whop.com/checkout/plan_2uumEoGYQUKtb',
    };

    const isDirectCheckout = (url?: string) => Boolean(url && typeof url === 'string' && url.includes('whop.com/'));

    const customCheckoutUrl =
      (isDirectCheckout(config[`checkout_url_${planKey}`]) ? config[`checkout_url_${planKey}`] : null) ||
      (isDirectCheckout(Deno.env.get(`WHOP_CHECKOUT_${planKey.toUpperCase()}`)) ? Deno.env.get(`WHOP_CHECKOUT_${planKey.toUpperCase()}`) : null) ||
      defaultCheckoutUrls[planKey] ||
      defaultCheckoutUrls['1mo'];

    const planId =
      config[`plan_${planKey}_id`] ||
      Deno.env.get(`WHOP_PLAN_${planKey.toUpperCase()}`) ||
      (planKey === '3mo'
        ? 'plan_SMad32AkVoMeu'
        : planKey === '1yr'
          ? 'plan_2uumEoGYQUKtb'
          : 'plan_VHCOSyqWd9l9Q');

    const redirectTarget = return_url || `https://topsaas.space/payment-success?plan=${plan_type}&product=${encodeURIComponent(product_name || '')}`;

    // 1. If explicit checkout URL is provided in config or env
    if (customCheckoutUrl) {
      const parsed = new URL(customCheckoutUrl);
      parsed.searchParams.set('redirect_url', redirectTarget);
      if (customer_email) parsed.searchParams.set('email', customer_email);
      if (target_product_id) parsed.searchParams.set('metadata[product_id]', target_product_id);
      if (product_name) parsed.searchParams.set('metadata[product_name]', product_name);
      if (visitorId) parsed.searchParams.set('metadata[ml_visitor_id]', visitorId);
      if (sessionId) parsed.searchParams.set('metadata[ml_session_id]', sessionId);
      for (const [key, value] of Object.entries(sponsorMetadata)) {
        if (value) parsed.searchParams.set(`metadata[${key}]`, String(value));
      }

      return new Response(
        JSON.stringify({ checkout_url: parsed.toString() }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. If Whop API key is present and we can create a checkout session or resolve plan checkout
    if (apiKey && planId) {
      try {
        // Whop API v5 Checkout Sessions endpoint
        const apiRes = await fetch('https://api.whop.com/api/v5/checkout_sessions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            plan_id: planId,
            redirect_url: redirectTarget,
            metadata: {
              target_product_id: target_product_id || '',
              product_name: product_name || '',
              plan_type: plan_type,
              ml_visitor_id: visitorId || '',
              ml_session_id: sessionId || '',
              ...sponsorMetadata,
            },
            ...(customer_email ? { email: customer_email } : {}),
          }),
        });

        if (apiRes.ok) {
          const apiData = await apiRes.json();
          const checkoutUrl = apiData.url || apiData.checkout_url;
          if (checkoutUrl) {
            return new Response(
              JSON.stringify({ checkout_url: checkoutUrl, session_id: apiData.id }),
              { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        } else {
          console.warn('Whop API checkout session creation status:', apiRes.status, await apiRes.text());
        }
      } catch (apiErr) {
        console.warn('Whop API session request failed, falling back to direct URL:', apiErr);
      }
    }

    // 3. Fallback to standard Whop direct checkout link format: https://whop.com/checkout/:plan_id
    const resolvedPlanId = planId || `plan_topsaas_${planKey}`;
    const directUrl = new URL(`https://whop.com/checkout/${resolvedPlanId}`);
    directUrl.searchParams.set('redirect_url', redirectTarget);
    if (customer_email) directUrl.searchParams.set('email', customer_email);
    if (visitorId) directUrl.searchParams.set('metadata[ml_visitor_id]', visitorId);
    if (sessionId) directUrl.searchParams.set('metadata[ml_session_id]', sessionId);
    for (const [key, value] of Object.entries(sponsorMetadata)) {
      if (value) directUrl.searchParams.set(`metadata[${key}]`, String(value));
    }

    return new Response(
      JSON.stringify({ checkout_url: directUrl.toString() }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: unknown) {
    console.error('whop-checkout error:', err);
    return new Response(
      JSON.stringify({ error: (err as Error)?.message || 'Internal Server Error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

