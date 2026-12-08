import { corsHeaders, json } from '../_shared/cors.ts';
import { requireUser } from '../_shared/auth.ts';
import { consumeRateLimit } from '../_shared/rate-limit.ts';

type DemoPaymentRequest = { orderId: string; demoCode?: string };

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(request) });
  if (request.method !== 'POST') return json(request, { error: 'Method not allowed.' }, 405);
  if (Deno.env.get('DEMO_MODE') !== 'true') return json(request, { error: 'Quick Demo Payment is disabled.' }, 403);
  const auth = await requireUser(request);
  if ('error' in auth) return auth.error;
  const rate = await consumeRateLimit(auth.admin, auth.user.id, 'quick_demo_payment', 10, 60);
  if (!rate.allowed) return json(request, { error: rate.unavailable ? 'Quick Demo Payment is temporarily unavailable. Please try again shortly.' : 'Too many simulated payment attempts. Please wait a minute and try again.' }, rate.unavailable ? 503 : 429);
  let payload: DemoPaymentRequest;
  try { payload = await request.json(); } catch { return json(request, { error: 'Invalid JSON body.' }, 400); }
  if (!payload.orderId || !/^\d{4,12}$/.test(payload.demoCode ?? '')) return json(request, { error: 'Enter any 4 to 12 digit demo code. It is not a card number and is not stored.' }, 400);
  const { data: order } = await auth.admin.from('orders').select('id,customer_id,payment_status,total_minor,currency').eq('id', payload.orderId).single();
  if (!order || order.customer_id !== auth.user.id) return json(request, { error: 'Order not found.' }, 404);
  if (order.payment_status === 'paid') return json(request, { status: 'paid', orderId: order.id, simulated: true });

  // The numeric demo code is deliberately not forwarded to Postgres, Stripe, logs, or receipts.
  const { error } = await auth.admin.rpc('confirm_demo_payment', { p_order_id: order.id });
  if (error) return json(request, { error: 'Could not complete the simulated payment.' }, 500);
  return json(request, { status: 'paid', orderId: order.id, simulated: true, message: 'Quick Demo Payment completed. No real payment was attempted.' });
});
