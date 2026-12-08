import { corsHeaders, json } from '../_shared/cors.ts';
import { requireUser } from '../_shared/auth.ts';
import { consumeRateLimit } from '../_shared/rate-limit.ts';

type PickupPayload = { orderId: string; expiry: number; signature: string };

async function signatureFor(payload: Omit<PickupPayload, 'signature'>) {
  const secret = Deno.env.get('PICKUP_QR_SECRET');
  if (!secret) throw new Error('Pickup QR signing is not configured.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${payload.orderId}.${payload.expiry}`));
  return Array.from(new Uint8Array(signature)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(request) });
  if (request.method !== 'POST') return json(request, { error: 'Method not allowed.' }, 405);
  const auth = await requireUser(request);
  if ('error' in auth) return auth.error;
  const rate = await consumeRateLimit(auth.admin, auth.user.id, 'verify_pickup', 20, 60);
  if (!rate.allowed) return json(request, { error: rate.unavailable ? 'Pickup verification is temporarily unavailable. Please try again shortly.' : 'Too many pickup checks. Please wait a minute and try again.' }, rate.unavailable ? 503 : 429);
  const { data: profile } = await auth.admin.from('profiles').select('role,staff_branch_id').eq('id', auth.user.id).single();
  if (!profile || !['staff', 'admin'].includes(profile.role)) return json(request, { error: 'Staff access required.' }, 403);
  let payload: PickupPayload;
  try { payload = await request.json(); } catch { return json(request, { error: 'Invalid QR payload.' }, 400); }
  if (!payload.orderId || !Number.isInteger(payload.expiry) || !payload.signature) return json(request, { error: 'Invalid QR payload.' }, 400);
  if (payload.expiry < Math.floor(Date.now() / 1000)) return json(request, { error: 'This pickup QR has expired.' }, 410);
  const expected = await signatureFor({ orderId: payload.orderId, expiry: payload.expiry });
  if (!constantTimeEqual(payload.signature, expected)) return json(request, { error: 'Invalid pickup QR.' }, 400);
  const { data: order } = await auth.admin.from('orders').select('id,branch_id,payment_status,status').eq('id', payload.orderId).single();
  if (!order || order.payment_status !== 'paid') return json(request, { error: 'This order is not eligible for pickup.' }, 409);
  if (profile.role !== 'admin' && profile.staff_branch_id !== order.branch_id) return json(request, { error: 'This outlet is not assigned to you.' }, 403);
  if (order.status === 'completed') return json(request, { error: 'This pickup QR has already been used.' }, 409);
  if (order.status !== 'ready') return json(request, { error: 'This order must be marked ready before pickup completion.' }, 409);
  const { data: completed, error } = await auth.admin.from('orders').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('id', order.id).eq('status', 'ready').select('id');
  if (error) return json(request, { error: 'Could not complete pickup.' }, 500);
  if (!completed?.length) return json(request, { error: 'This order changed before pickup could be completed.' }, 409);
  return json(request, { status: 'completed', orderId: order.id });
});
