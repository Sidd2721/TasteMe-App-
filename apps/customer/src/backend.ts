import { createClient, type AuthChangeEvent, type Session, type User } from '@supabase/supabase-js';
import type { CartLine } from './types';
import type { MenuItem, ModifierGroup } from './menu';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const client = url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } }) : null;
export const backendEnabled = Boolean(client);

export type Branch = {
  id: string; slug: string; name: string; address: string | null; city: string | null; country: string | null;
  openingHours: string | null; active: boolean; isDemo: boolean; latitude: number | null; longitude: number | null;
  estimatedWaitMinutes: number; currency: string; currencyExponent: number; vatRateBasisPoints: number; vatMode: 'inclusive' | 'exclusive';
};
export type DiningTable = { id: string; code: string; label: string; active: boolean };
export type CustomerProfile = { id: string; displayName: string | null; phone: string | null; role: 'customer' | 'staff' | 'admin' };
export type SavedOrder = {
  id: string; orderNumber: string; status: string; paymentStatus: string; totalMinor: number; tableCode: string | null;
  placedAt: string; itemSummary: string; branchName: string; estimatedReadyMinutes: number; receiptId: string | null;
  events: Array<{ status: string; message: string; createdAt: string }>;
};
export type Receipt = { id: string; receiptNumber: string; snapshot: Record<string, any>; generatedAt: string };
export type Fulfillment = 'dine_in' | 'pickup';
type MenuPayload = { categories: Array<{ id: string; name: string; shortName: string; description: string | null }>; items: MenuItem[] };
const menuCache = new Map<string, { expiresAt: number; payload: MenuPayload }>();

function requireClient() { if (!client || !url || !key) throw new Error('The cloud ordering service is not configured.'); return client; }
function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }

export async function currentSession() { const { data, error } = await requireClient().auth.getSession(); if (error) throw error; return data.session; }
export function onAuthChanged(listener: (event: AuthChangeEvent, session: Session | null) => void) { return requireClient().auth.onAuthStateChange(listener); }
export async function signInGuest() { const { data, error } = await requireClient().auth.signInAnonymously(); if (error || !data.session) throw new Error(error?.message ?? 'Guest access could not be started.'); return data.session; }
export async function signUpWithEmail(displayName: string, email: string, password: string) {
  const active = await currentSession();
  // Supabase supports upgrading an anonymous user in place. Keeping the same user ID
  // preserves that guest's cart-bound cloud records rather than silently orphaning them.
  if (active?.user.is_anonymous || active?.user.app_metadata?.provider === 'anonymous') {
    const { data, error } = await requireClient().auth.updateUser({ email, password, data: { display_name: displayName } });
    if (error) throw new Error(error.message);
    return { user: data.user, session: await currentSession() };
  }
  const { data, error } = await requireClient().auth.signUp({ email, password, options: { data: { display_name: displayName } } });
  if (error) throw new Error(error.message); return data;
}
export async function signInWithEmail(email: string, password: string) { const { data, error } = await requireClient().auth.signInWithPassword({ email, password }); if (error || !data.session) throw new Error(error?.message ?? 'Sign-in failed.'); return data.session; }
export async function requestPasswordReset(email: string, redirectTo: string) { const { error } = await requireClient().auth.resetPasswordForEmail(email, { redirectTo }); if (error) throw new Error(error.message); }
export async function signInWithGoogle(redirectTo: string) { const { data, error } = await requireClient().auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } }); if (error || !data.url) throw new Error(error?.message ?? 'Google sign-in is not configured.'); return data.url; }
export async function exchangeCode(code: string) { const { error } = await requireClient().auth.exchangeCodeForSession(code); if (error) throw new Error(error.message); }
export async function signOut() { const { error } = await requireClient().auth.signOut(); if (error) throw new Error(error.message); }
export async function loadProfile(user?: User | null): Promise<CustomerProfile | null> {
  const active = user ?? (await currentSession())?.user; if (!active) return null;
  const { data, error } = await requireClient().from('profiles').select('id,display_name,phone,role').eq('id', active.id).maybeSingle();
  if (error || !data) return { id: active.id, displayName: active.user_metadata?.display_name ?? null, phone: null, role: 'customer' };
  return { id: data.id, displayName: data.display_name, phone: data.phone, role: data.role };
}
export async function updateProfile(values: { displayName: string; phone: string }) {
  const session = await currentSession(); if (!session) throw new Error('Sign in to update your profile.');
  const { error } = await requireClient().from('profiles').upsert({ id: session.user.id, display_name: values.displayName.trim() || null, phone: values.phone.trim() || null, role: 'customer' });
  if (error) throw new Error(error.message);
}
export async function deleteMyAccount() { const session = await currentSession(); if (!session) throw new Error('Sign in to delete this account.'); await callFunction('delete-my-account', session.access_token, {}); }

export async function loadBranches(): Promise<Branch[]> {
  const { data, error } = await requireClient().from('branches').select('id,slug,name,address,city,country,opening_hours,active,is_demo,latitude,longitude,estimated_wait_minutes,currency,currency_exponent,vat_rate_basis_points,vat_mode').eq('active', true).order('name');
  if (error) throw new Error('Restaurant locations could not be loaded.');
  return (data ?? []).map((row: any) => ({ id: row.id, slug: row.slug, name: row.name, address: row.address, city: row.city, country: row.country, openingHours: row.opening_hours, active: row.active, isDemo: row.is_demo, latitude: row.latitude ? Number(row.latitude) : null, longitude: row.longitude ? Number(row.longitude) : null, estimatedWaitMinutes: row.estimated_wait_minutes, currency: row.currency, currencyExponent: row.currency_exponent, vatRateBasisPoints: row.vat_rate_basis_points, vatMode: row.vat_mode }));
}
export async function loadTables(branchId: string): Promise<DiningTable[]> {
  const { data, error } = await requireClient().from('tables').select('id,code,label,active').eq('branch_id', branchId).eq('active', true).order('code');
  if (error) throw new Error('Tables could not be loaded.'); return data ?? [];
}
export async function loadMenu(branchId: string): Promise<MenuPayload> {
  const cached = menuCache.get(branchId);
  if (cached && cached.expiresAt > Date.now()) return cached.payload;
  const db = requireClient();
  const [{ data: categories, error: categoryError }, { data: items, error: itemError }, { data: groups, error: groupError }] = await Promise.all([
    db.from('categories').select('id,slug,name,description,sort_order').eq('branch_id', branchId).eq('active', true).order('sort_order'),
    db.from('items').select('id,slug,category_id,name,description,price_minor,image_path,tags,available,sort_order').eq('branch_id', branchId).eq('available', true).order('sort_order'),
    db.from('modifier_groups').select('id,slug,name,min_selections,max_selections,required,sort_order').eq('branch_id', branchId).eq('active', true).order('sort_order'),
  ]);
  if (categoryError || itemError || groupError) throw new Error('The live menu could not be loaded.');
  const groupIds = (groups ?? []).map((group: any) => group.id);
  const itemIds = (items ?? []).map((item: any) => item.id);
  const [{ data: modifiers, error: modifierError }, { data: links, error: linkError }] = await Promise.all([
    groupIds.length ? db.from('modifiers').select('id,group_id,slug,name,price_delta_minor,available,sort_order').in('group_id', groupIds).eq('available', true).order('sort_order') : Promise.resolve({ data: [], error: null }),
    itemIds.length ? db.from('item_modifier_groups').select('item_id,modifier_group_id,sort_order').in('item_id', itemIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (modifierError || linkError) throw new Error('The live menu could not be loaded.');
  const groupById = new Map((groups ?? []).map((entry: any) => [entry.id, entry]));
  const modifiersByGroup = new Map<string, any[]>();
  for (const modifier of modifiers ?? []) modifiersByGroup.set(modifier.group_id, [...(modifiersByGroup.get(modifier.group_id) ?? []), modifier]);
  const linksByItem = new Map<string, any[]>();
  for (const link of links ?? []) linksByItem.set(link.item_id, [...(linksByItem.get(link.item_id) ?? []), link]);
  const payload: MenuPayload = {
    categories: (categories ?? []).map((entry: any) => ({ id: entry.id, name: entry.name, shortName: entry.name, description: entry.description })),
    items: (items ?? []).map((item: any) => ({
      id: item.id, category_id: item.category_id, name: item.name, description: item.description ?? '', price_minor: item.price_minor,
      source_image: item.image_path ?? '', image: item.image_path, tags: item.tags ?? [], available: item.available,
      modifier_groups: (linksByItem.get(item.id) ?? []).sort((a, b) => a.sort_order - b.sort_order).flatMap((link) => {
        const group = groupById.get(link.modifier_group_id); if (!group) return [];
        const options = (modifiersByGroup.get(group.id) ?? []).map((option) => ({ id: option.id, name: option.name, price_delta_minor: option.price_delta_minor }));
        return options.length ? [{ id: group.id, name: group.name, min: group.min_selections, max: group.max_selections, required: group.required, options } satisfies ModifierGroup] : [];
      }),
    })),
  };
  menuCache.set(branchId, { expiresAt: Date.now() + 60_000, payload });
  return payload;
}

async function resolveCartIds(cart: CartLine[], branchId: string) {
  const db = requireClient();
  const itemIds = cart.map((line) => line.item.id);
  const remoteItems = itemIds.every(isUuid) ? itemIds : (() => [])();
  if (remoteItems.length === itemIds.length) return cart.map((line) => ({ itemId: line.item.id, quantity: line.quantity, note: line.note || undefined, modifierIds: line.selections.map((selection) => selection.id).filter(isUuid) }));
  const { data: items, error } = await db.from('items').select('id,slug').eq('branch_id', branchId).in('slug', itemIds);
  if (error || !items || items.length !== cart.length) throw new Error('One or more dishes are no longer available.');
  const bySlug = new Map(items.map((item: any) => [item.slug, item.id]));
  const { data: modifiers } = await db.from('modifiers').select('id,slug');
  const modifierBySlug = new Map((modifiers ?? []).map((item: any) => [item.slug, item.id]));
  return cart.map((line) => ({ itemId: bySlug.get(line.item.id), quantity: line.quantity, note: line.note || undefined, modifierIds: line.selections.map((selection) => isUuid(selection.id) ? selection.id : modifierBySlug.get(selection.id)).filter(Boolean) }));
}

export async function createOrderFromCart({ cart, branch, table, fulfillment, customerName, customerPhone, clientRequestId }: { cart: CartLine[]; branch: Branch; table: DiningTable | null; fulfillment: Fulfillment; customerName: string; customerPhone: string; clientRequestId: string }) {
  const session = await currentSession(); if (!session) throw new Error('Choose guest access or sign in before checkout.');
  if (!cart.length) throw new Error('Add at least one dish before checkout.');
  if (fulfillment === 'dine_in' && !table) throw new Error('Select a table before choosing dine-in service.');
  const lines = await resolveCartIds(cart, branch.id);
  return callFunction('create-order', session.access_token, { branchId: branch.id, tableId: fulfillment === 'dine_in' ? table?.id ?? null : null, orderType: fulfillment, customerName, customerPhone, clientRequestId, lines });
}
export async function startStripeCheckout(input: Parameters<typeof createOrderFromCart>[0], returnUrls?: { successUrl: string; cancelUrl: string }) {
  const order = await createOrderFromCart(input); const session = await currentSession(); if (!session) throw new Error('Session expired.');
  const origin = window.location.origin;
  const checkout = await callFunction('create-stripe-checkout', session.access_token, {
    orderId: order.orderId,
    successUrl: returnUrls?.successUrl ?? `${origin}/?payment=complete`,
    cancelUrl: returnUrls?.cancelUrl ?? `${origin}/?payment=cancelled`,
  });
  if (!checkout.checkoutUrl) throw new Error('Stripe did not return a checkout page.');
  return { checkoutUrl: checkout.checkoutUrl as string, orderNumber: order.orderNumber as string, orderId: order.orderId as string };
}
export async function submitQuickDemoPayment(input: Parameters<typeof createOrderFromCart>[0], demoCode: string) {
  const order = await createOrderFromCart(input); const session = await currentSession(); if (!session) throw new Error('Session expired.');
  const payment = await callFunction('mock-payment', session.access_token, { orderId: order.orderId, demoCode });
  return { approved: payment.status === 'paid', simulated: payment.simulated === true, orderNumber: order.orderNumber as string, orderId: order.orderId as string };
}
async function callFunction(name: string, token: string, body: unknown, allowFailure = false) {
  const response = await fetch(`${url}/functions/v1/${name}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, apikey: key!, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({})); if (!response.ok && !allowFailure) throw new Error(data.error ?? 'The cloud service could not complete that step.'); return { ...data, ok: response.ok };
}

export async function loadMyOrders(): Promise<SavedOrder[]> {
  const session = await currentSession(); if (!session) return [];
  const db = requireClient();
  const { data: orders, error } = await db.from('orders').select('id,order_number,status,payment_status,total_minor,placed_at,branches(name,estimated_wait_minutes),tables(code),order_items(item_name,quantity),receipts(id),order_events(status,message,created_at)').order('placed_at', { ascending: false }).limit(30);
  if (error || !orders) return [];
  return orders.map((order: any) => ({ id: order.id, orderNumber: order.order_number, status: order.status, paymentStatus: order.payment_status, totalMinor: order.total_minor, tableCode: order.tables?.code ?? null, placedAt: order.placed_at, branchName: order.branches?.name ?? 'Selected outlet', estimatedReadyMinutes: order.branches?.estimated_wait_minutes ?? 15, receiptId: order.receipts?.[0]?.id ?? null, itemSummary: (order.order_items ?? []).map((item: any) => `${item.quantity}× ${item.item_name}`).join(' · '), events: (order.order_events ?? []).sort((a: any, b: any) => a.created_at.localeCompare(b.created_at)).map((event: any) => ({ status: event.status, message: event.message, createdAt: event.created_at })) }));
}
export async function loadReceipt(orderId: string): Promise<Receipt | null> {
  const { data, error } = await requireClient().from('receipts').select('id,receipt_number,snapshot,generated_at').eq('order_id', orderId).maybeSingle();
  if (error || !data) return null; return { id: data.id, receiptNumber: data.receipt_number, snapshot: data.snapshot, generatedAt: data.generated_at };
}
export async function loadOrderPaymentState(orderId: string): Promise<{ paymentStatus: string; status: string; orderNumber: string } | null> {
  const { data, error } = await requireClient().from('orders').select('payment_status,status,order_number').eq('id', orderId).maybeSingle();
  if (error || !data) return null;
  return { paymentStatus: data.payment_status, status: data.status, orderNumber: data.order_number };
}
export async function subscribeToOrderChanges(callback: () => void) {
  const session = await currentSession(); if (!session) return () => {};
  const channel = requireClient().channel(`customer-orders-${session.user.id}`).on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `customer_id=eq.${session.user.id}` }, callback).subscribe();
  return () => { void requireClient().removeChannel(channel); };
}
