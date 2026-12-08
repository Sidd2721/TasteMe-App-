import { serviceClient } from '../_shared/auth.ts';
import { safeEqual, stripeSignature } from '../_shared/stripe.ts';

function response(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }); }
function signatureParts(header: string) { const values = new Map<string, string[]>(); for (const part of header.split(',')) { const [key, value] = part.split('=', 2); if (key && value) values.set(key, [...(values.get(key) ?? []), value]); } return { timestamp: values.get('t')?.[0], signatures: values.get('v1') ?? [] }; }

Deno.serve(async (request) => {
  if (request.method !== 'POST') return response({ error: 'Method not allowed.' }, 405);
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET'); const signatureHeader = request.headers.get('stripe-signature');
  if (!secret || !signatureHeader) return response({ error: 'Invalid Stripe signature.' }, 400);
  const raw = await request.text(); const { timestamp, signatures } = signatureParts(signatureHeader);
  if (!timestamp || Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > 300) return response({ error: 'Expired Stripe signature.' }, 400);
  const expected = await stripeSignature(raw, timestamp, secret);
  if (!signatures.some((signature) => safeEqual(signature, expected))) return response({ error: 'Invalid Stripe signature.' }, 400);
  let event: any; try { event = JSON.parse(raw); } catch { return response({ error: 'Invalid event.' }, 400); }
  const session = event?.data?.object; const supported = ['checkout.session.completed', 'checkout.session.expired', 'checkout.session.async_payment_failed'];
  if (!supported.includes(event?.type) || !session?.id || !session?.metadata?.order_id || event.livemode !== false) return response({ received: true });
  if (!Number.isInteger(session.amount_total) || !session.currency || !event.id) return response({ error: 'Incomplete Stripe event.' }, 400);
  const admin = serviceClient(); const paid = event.type === 'checkout.session.completed' && session.payment_status === 'paid';
  const { error } = await admin.rpc('confirm_stripe_payment', { p_order_id: session.metadata.order_id, p_session_id: session.id, p_event_id: event.id, p_event_type: event.type, p_amount_minor: session.amount_total, p_currency: session.currency.toUpperCase(), p_paid: paid });
  if (error) return response({ error: 'Payment synchronization failed.' }, 400);
  return response({ received: true });
});
