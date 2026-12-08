import { corsHeaders, json } from '../_shared/cors.ts';
import { requireUser } from '../_shared/auth.ts';
import { consumeRateLimit } from '../_shared/rate-limit.ts';

type OrderStatus = 'accepted' | 'preparing' | 'ready' | 'completed' | 'cancelled';
const transitions: Record<string, OrderStatus[]> = {
  placed: ['accepted', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['completed', 'cancelled'],
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(request) });
  if (request.method !== 'POST') return json(request, { error: 'Method not allowed.' }, 405);
  const auth = await requireUser(request);
  if ('error' in auth) return auth.error;
  const rate = await consumeRateLimit(auth.admin, auth.user.id, 'order_status', 60, 60);
  if (!rate.allowed) return json(request, { error: rate.unavailable ? 'Order updates are temporarily unavailable. Please try again shortly.' : 'Too many status updates. Please wait a minute and try again.' }, rate.unavailable ? 503 : 429);
  const { data: profile } = await auth.admin.from('profiles').select('role,staff_branch_id').eq('id', auth.user.id).single();
  if (!profile || !['staff', 'admin'].includes(profile.role)) return json(request, { error: 'Staff access required.' }, 403);
  let payload: { orderId?: string; status?: OrderStatus };
  try { payload = await request.json(); } catch { return json(request, { error: 'Invalid JSON body.' }, 400); }
  if (!payload.orderId || !payload.status) return json(request, { error: 'Invalid order update.' }, 400);
  const { data: order } = await auth.admin.from('orders').select('id,branch_id,payment_status,status').eq('id', payload.orderId).single();
  if (!order || order.payment_status !== 'paid') return json(request, { error: 'Paid order not found.' }, 404);
  if (profile.role !== 'admin' && profile.staff_branch_id !== order.branch_id) return json(request, { error: 'This outlet is not assigned to you.' }, 403);
  if (!(transitions[order.status] ?? []).includes(payload.status)) return json(request, { error: `Cannot move an order from ${order.status} to ${payload.status}.` }, 409);
  const timestamps: Record<OrderStatus, string | undefined> = { accepted: 'accepted_at', preparing: 'preparing_at', ready: 'ready_at', completed: 'completed_at', cancelled: undefined };
  const update: Record<string, unknown> = { status: payload.status };
  const timestampColumn = timestamps[payload.status];
  if (timestampColumn) update[timestampColumn] = new Date().toISOString();
  const { data: updated, error } = await auth.admin.from('orders').update(update).eq('id', order.id).eq('status', order.status).select('id,status');
  if (error) return json(request, { error: 'Could not update order status.' }, 500);
  if (!updated?.length) return json(request, { error: 'This order changed before the update could be saved.' }, 409);
  return json(request, { status: payload.status });
});
