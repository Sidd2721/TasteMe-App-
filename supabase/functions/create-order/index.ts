import { corsHeaders, json } from '../_shared/cors.ts';
import { requireUser } from '../_shared/auth.ts';
import { consumeRateLimit } from '../_shared/rate-limit.ts';

type RequestedLine = { itemId: string; modifierIds?: string[]; quantity: number; note?: string };
type CreateOrderRequest = { branchId: string; tableId?: string | null; orderType: 'dine_in' | 'pickup'; customerName?: string; customerPhone?: string; notes?: string; clientRequestId: string; lines: RequestedLine[] };
const isUuid = (value: string | undefined) => Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value));

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(request) });
  if (request.method !== 'POST') return json(request, { error: 'Method not allowed.' }, 405);
  const auth = await requireUser(request);
  if ('error' in auth) return auth.error;
  const rate = await consumeRateLimit(auth.admin, auth.user.id, 'create_order', 15, 60);
  if (!rate.allowed) return json(request, { error: rate.unavailable ? 'Ordering is temporarily unavailable. Please try again shortly.' : 'Too many order attempts. Please wait a minute and try again.' }, rate.unavailable ? 503 : 429);
  let payload: CreateOrderRequest;
  try { payload = await request.json(); } catch { return json(request, { error: 'Invalid JSON body.' }, 400); }
  if (!isUuid(payload.branchId) || !isUuid(payload.clientRequestId) || !Array.isArray(payload.lines) || payload.lines.length === 0 || payload.lines.length > 30) {
    return json(request, { error: 'Provide a valid outlet, request identifier and one to thirty order lines.' }, 400);
  }
  if (payload.tableId && !isUuid(payload.tableId)) return json(request, { error: 'Invalid table identifier.' }, 400);
  if (!['dine_in', 'pickup'].includes(payload.orderType) || payload.lines.some((line) => !isUuid(line.itemId) || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 20 || (line.modifierIds ?? []).some((id) => !isUuid(id)))) {
    return json(request, { error: 'One or more order lines are invalid.' }, 400);
  }
  if (payload.orderType === 'dine_in' && !payload.tableId) return json(request, { error: 'Select a table for dine-in service.' }, 400);
  if (payload.orderType === 'pickup' && payload.tableId) return json(request, { error: 'Pickup orders cannot include a dine-in table.' }, 400);
  const { data, error } = await auth.admin.rpc('create_order_atomic', {
    p_customer_id: auth.user.id, p_branch_id: payload.branchId, p_table_id: payload.tableId ?? null,
    p_order_type: payload.orderType, p_customer_name: payload.customerName ?? '', p_customer_phone: payload.customerPhone ?? '',
    p_notes: payload.notes ?? '', p_lines: payload.lines, p_client_request_id: payload.clientRequestId,
  });
  if (error || !data?.[0]) return json(request, { error: 'Could not create the order.' }, 400);
  const order = data[0];
  return json(request, { orderId: order.order_id, orderNumber: order.order_number, totalMinor: order.total_minor, currency: order.currency, currencyExponent: order.currency_exponent }, 201);
});
