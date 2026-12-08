import { corsHeaders, json } from '../_shared/cors.ts';
import { requireUser } from '../_shared/auth.ts';
import { stripeAuth, stripeForm } from '../_shared/stripe.ts';
import { consumeRateLimit } from '../_shared/rate-limit.ts';

type CheckoutRequest = { orderId: string; successUrl: string; cancelUrl: string };
function validReturnUrl(value: string, allowedOrigin: string) {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' && url.origin === allowedOrigin)
      || (url.protocol === 'com.tabletaste.standindemo:' && url.hostname === 'auth');
  } catch { return false; }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(request) });
  if (request.method !== 'POST') return json(request, { error: 'Method not allowed.' }, 405);
  const auth = await requireUser(request);
  if ('error' in auth) return auth.error;
  const rate = await consumeRateLimit(auth.admin, auth.user.id, 'stripe_checkout', 10, 60);
  if (!rate.allowed) return json(request, { error: rate.unavailable ? 'Checkout is temporarily unavailable. Please try again shortly.' : 'Too many checkout attempts. Please wait a minute and try again.' }, rate.unavailable ? 503 : 429);
  const stripeKey = Deno.env.get('STRIPE_SECRET_KEY'); const appOrigin = Deno.env.get('PUBLIC_APP_ORIGIN');
  if (!stripeKey || !appOrigin) return json(request, { error: 'Stripe checkout is not configured.' }, 503);
  let payload: CheckoutRequest;
  try { payload = await request.json(); } catch { return json(request, { error: 'Invalid JSON body.' }, 400); }
  if (!payload.orderId || !validReturnUrl(payload.successUrl, appOrigin) || !validReturnUrl(payload.cancelUrl, appOrigin)) return json(request, { error: 'Invalid checkout return URL.' }, 400);
  const { data: order, error } = await auth.admin.from('orders').select('id,order_number,total_minor,currency,customer_id,payment_status').eq('id', payload.orderId).single();
  if (error || !order || order.customer_id !== auth.user.id) return json(request, { error: 'Order not found.' }, 404);
  if (order.payment_status === 'paid') return json(request, { error: 'Order is already paid.' }, 409);
  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST', headers: { Authorization: stripeAuth(stripeKey), 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': `tabletaste-checkout:${order.id}` },
    body: stripeForm({ mode: 'payment', success_url: `${payload.successUrl}${payload.successUrl.includes('?') ? '&' : '?'}stripe_session_id={CHECKOUT_SESSION_ID}`, cancel_url: payload.cancelUrl, 'line_items[0][price_data][currency]': order.currency.toLowerCase(), 'line_items[0][price_data][product_data][name]': `TableTaste order ${order.order_number}`, 'line_items[0][price_data][unit_amount]': String(order.total_minor), 'line_items[0][quantity]': '1', 'metadata[order_id]': order.id, 'payment_intent_data[metadata][order_id]': order.id }),
  });
  const session = await response.json().catch(() => ({}));
  if (!response.ok || !session?.id || !session?.url || session.livemode !== false) return json(request, { error: 'Stripe could not start a Sandbox checkout.' }, 502);
  const { error: paymentError } = await auth.admin.from('payments').upsert({ order_id: order.id, provider: 'stripe', provider_payment_id: session.id, status: 'pending', amount_minor: order.total_minor, currency: order.currency, idempotency_key: `stripe-session:${session.id}` }, { onConflict: 'provider,provider_payment_id' });
  if (paymentError) return json(request, { error: 'Could not record Stripe checkout.' }, 500);
  return json(request, { checkoutUrl: session.url, sessionId: session.id });
});
