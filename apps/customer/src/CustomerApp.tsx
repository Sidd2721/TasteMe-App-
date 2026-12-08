import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { App } from '@capacitor/app';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {
  Bell, BookOpen, Check, ChevronRight, Clock3, Download, Eye, EyeOff, FileText, Home, KeyRound,
  LocateFixed, LogOut, MapPin, Menu as MenuIcon, Minus, Navigation, Plus, QrCode, ReceiptText,
  Search, Share2, ShieldCheck, ShoppingBag, Sparkles, Store, UserRound, UserPlus, WifiOff, X,
} from 'lucide-react';
import { calculatePrice, type ModifierSelection } from '@demo/shared';
import { tableLink, tableRouteFromPath } from '@demo/shared';
import {
  backendEnabled, createOrderFromCart, currentSession, deleteMyAccount, exchangeCode, loadBranches, loadMenu, loadMyOrders, loadOrderPaymentState,
  loadProfile, loadReceipt, loadTables, onAuthChanged, requestPasswordReset, signInGuest, signInWithEmail, signInWithGoogle,
  signOut, signUpWithEmail, startStripeCheckout, subscribeToOrderChanges, submitQuickDemoPayment, type Branch, type CustomerProfile, type Fulfillment,
  type DiningTable, type Receipt, type SavedOrder, updateProfile,
} from './backend';
import { categoryColor, formatMoney, type MenuItem } from './menu';
import type { CartLine } from './types';

type View = 'home' | 'menu' | 'locations' | 'orders' | 'profile';
type AuthMode = 'welcome' | 'sign-in' | 'register' | 'reset';
type TableCandidate = { branch: Branch; table: DiningTable };
const cartStorageKey = 'tabletaste-cart-v2';
const outletStorageKey = 'tabletaste-outlet-v2';
const notificationsStorageKey = 'tabletaste-notifications-v1';
const customerOrigin = 'https://tabletaste-customer-demo.pages.dev';

function modifierTotal(line: CartLine) { return line.selections.reduce((sum, selection) => sum + selection.priceDeltaMinor, 0); }
function requestId() { return crypto.randomUUID(); }
function parseRoute(value: string) {
  try {
    const parsed = new URL(value);
    const approvedHosts = [new URL(customerOrigin).hostname, window.location.hostname];
    return approvedHosts.includes(parsed.hostname) ? tableRouteFromPath(parsed.pathname) : null;
  } catch { return tableRouteFromPath(value); }
}
function formatTime(value: string) { return new Intl.DateTimeFormat('en-AE', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(value)); }

export function CustomerApp() {
  const legalPath = window.location.pathname;
  if (legalPath === '/privacy') return <LegalPage type="privacy" />;
  if (legalPath === '/terms') return <LegalPage type="terms" />;

  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [view, setView] = useState<View>('home');
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [table, setTable] = useState<DiningTable | null>(null);
  const [fulfillment, setFulfillment] = useState<Fulfillment>('pickup');
  const [tableCandidate, setTableCandidate] = useState<TableCandidate | null>(null);
  const [categories, setCategories] = useState<Array<{ id: string; name: string; shortName: string; description: string | null }>>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loadError, setLoadError] = useState('');
  const [cart, setCart] = useState<CartLine[]>(() => { try { return JSON.parse(localStorage.getItem(cartStorageKey) ?? '[]'); } catch { return []; } });
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState('');
  const [orders, setOrders] = useState<SavedOrder[]>([]);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [notificationEnabled, setNotificationEnabled] = useState(() => localStorage.getItem(notificationsStorageKey) === 'true');
  const knownOrderStatuses = useRef<Map<string, string>>(new Map());
  const ordersInitialised = useRef(false);

  useEffect(() => { localStorage.setItem(cartStorageKey, JSON.stringify(cart)); }, [cart]);
  useEffect(() => { localStorage.setItem(notificationsStorageKey, String(notificationEnabled)); }, [notificationEnabled]);
  useEffect(() => {
    const onNetwork = () => setOnline(navigator.onLine); addEventListener('online', onNetwork); addEventListener('offline', onNetwork);
    return () => { removeEventListener('online', onNetwork); removeEventListener('offline', onNetwork); };
  }, []);
  useEffect(() => {
    if (!backendEnabled) { setAuthLoading(false); setAuthError('Cloud configuration is missing.'); return; }
    void (async () => {
      try { const active = await currentSession(); setSession(active); if (active) setProfile(await loadProfile(active.user)); }
      catch (error) { setAuthError(error instanceof Error ? error.message : 'Could not restore your session.'); }
      finally { setAuthLoading(false); }
    })();
    const subscription = onAuthChanged((_event, next) => { setSession(next); void loadProfile(next?.user).then(setProfile); });
    return () => subscription.data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session) return;
    void (async () => {
      try {
        const liveBranches = await loadBranches(); setBranches(liveBranches);
        const saved = localStorage.getItem(outletStorageKey); const selected = liveBranches.find((entry) => entry.id === saved) ?? liveBranches[0] ?? null;
        setBranch(selected); if (!selected) setLoadError('No active restaurant outlet is available.');
      } catch (error) { setLoadError(error instanceof Error ? error.message : 'Restaurant data is unavailable.'); }
    })();
  }, [session]);
  useEffect(() => {
    if (!branch) return; localStorage.setItem(outletStorageKey, branch.id);
    let cancelled = false;
    void (async () => {
      try { const [nextTables, nextMenu] = await Promise.all([loadTables(branch.id), loadMenu(branch.id)]); if (!cancelled) { setTables(nextTables); setCategories(nextMenu.categories); setItems(nextMenu.items); setLoadError(''); } }
      catch (error) { if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Live menu data is unavailable.'); }
    })();
    return () => { cancelled = true; };
  }, [branch?.id]);
  async function refreshOrders() { setOrders(await loadMyOrders()); }
  useEffect(() => {
    if (!session) return;
    void refreshOrders();
    let timer: number | undefined;
    let stop = () => {};
    void subscribeToOrderChanges(() => { window.clearTimeout(timer); timer = window.setTimeout(() => { void refreshOrders(); }, 250); }).then((cleanup) => { stop = cleanup; });
    return () => { window.clearTimeout(timer); stop(); };
  }, [session]);
  useEffect(() => {
    if (!ordersInitialised.current) {
      knownOrderStatuses.current = new Map(orders.map((order) => [order.id, order.status]));
      if (orders.length) ordersInitialised.current = true;
      return;
    }
    const changes = orders.filter((order) => {
      const prior = knownOrderStatuses.current.get(order.id); knownOrderStatuses.current.set(order.id, order.status);
      return Boolean(prior && prior !== order.status);
    });
    if (!notificationEnabled || !changes.length) return;
    void (async () => {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        await LocalNotifications.schedule({ notifications: changes.map((order, index) => ({
          id: Number.parseInt(order.id.replace(/[^0-9]/g, '').slice(-7), 10) || Date.now() + index,
          title: 'TableTaste order update', body: `${order.orderNumber} is now ${order.status}.`,
          schedule: { at: new Date(Date.now() + 500 + index * 250) },
        })) });
      } catch { /* Notification permission or platform support can be absent. */ }
    })();
  }, [orders, notificationEnabled]);
  useEffect(() => {
    const route = tableRouteFromPath(window.location.pathname); if (!route || !branches.length) return;
    const nextBranch = branches.find((entry) => entry.slug === route.branchSlug); if (!nextBranch) return;
    const found = tables.find((entry) => entry.code === route.tableCode);
    if (found) setTableCandidate({ branch: nextBranch, table: found }); else setBranch(nextBranch);
  }, [branches, tables]);
  useEffect(() => {
    let listener: { remove: () => Promise<void> } | null = null;
    void App.addListener('appUrlOpen', async ({ url }) => {
      const parsed = new URL(url); const code = parsed.searchParams.get('code');
      if (code) { try { await exchangeCode(code); await Browser.close(); } catch (error) { setAuthError(error instanceof Error ? error.message : 'Could not finish sign-in.'); } }
      const route = parseRoute(url); if (route) void applyTableRoute(route.branchSlug, route.tableCode);
      if (parsed.searchParams.get('payment')) { await Browser.close().catch(() => undefined); await confirmStripeReturn(parsed.searchParams.get('payment') === 'complete' ? 'complete' : 'cancelled'); }
    }).then((registered) => { listener = registered; });
    return () => { if (listener) void listener.remove(); };
  }, [branches, tables]);

  useEffect(() => {
    const payment = new URLSearchParams(window.location.search).get('payment');
    if (!session || !payment) return;
    void confirmStripeReturn(payment === 'complete' ? 'complete' : 'cancelled');
  }, [session]);

  const pricing = useMemo(() => calculatePrice({ lines: cart.map((line) => ({ id: line.key, unitPriceMinor: line.item.price_minor, quantity: line.quantity, modifiers: line.selections })), vatRateBasisPoints: branch?.vatRateBasisPoints ?? 0, vatMode: branch?.vatMode ?? 'exclusive' }), [cart, branch]);
  const deferredSearch = useDeferredValue(search);
  const filteredItems = items.filter((item) => item.available && (activeCategory === 'all' || item.category_id === activeCategory) && `${item.name} ${item.description}`.toLowerCase().includes(deferredSearch.toLowerCase()));
  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);

  async function applyTableRoute(branchSlug: string, tableCode: string) {
    const targetBranch = branches.find((entry) => entry.slug === branchSlug);
    if (!targetBranch) { setCheckoutError('This QR belongs to an unknown or unavailable outlet.'); return; }
    const lookup = targetBranch.id === branch?.id ? tables : await loadTables(targetBranch.id);
    const targetTable = lookup.find((entry) => entry.code === tableCode);
    if (!targetTable) { setCheckoutError('This QR table is inactive or invalid.'); return; }
    setTables(lookup); setTableCandidate({ branch: targetBranch, table: targetTable }); setScannerOpen(false);
  }
  function confirmTableCandidate() {
    if (!tableCandidate) return;
    if (branch?.id !== tableCandidate.branch.id && cart.length && !confirm('This QR belongs to another outlet. Changing outlet clears the current cart. Continue?')) return;
    if (branch?.id !== tableCandidate.branch.id) { setCart([]); setBranch(tableCandidate.branch); }
    setTables((current) => current.some((entry) => entry.id === tableCandidate.table.id) ? current : [tableCandidate.table]);
    setTable(tableCandidate.table); setFulfillment('dine_in'); setPaymentNotice(`${tableCandidate.table.label} is selected for dine-in service.`); setTableCandidate(null);
  }
  function addConfiguredItem(item: MenuItem, quantity: number, selections: ModifierSelection[], note: string) {
    const lineKey = `${item.id}:${selections.map((selection) => selection.id).join(',')}:${note}`;
    setCart((current) => { const match = current.find((line) => line.key === lineKey); return match ? current.map((line) => line.key === lineKey ? { ...line, quantity: line.quantity + quantity } : line) : [...current, { key: lineKey, item, quantity, selections, note }]; }); setSelectedItem(null);
  }
  function changeQuantity(key: string, delta: number) { setCart((current) => current.flatMap((line) => line.key !== key ? [line] : line.quantity + delta > 0 ? [{ ...line, quantity: line.quantity + delta }] : [])); }
  async function pay(method: 'stripe' | 'demo', details: { name: string; phone: string; demoCode: string }) {
    if (!branch) return; setCheckoutError(''); setCheckoutBusy(true);
    const input = { cart, branch, table: fulfillment === 'dine_in' ? table : null, fulfillment, customerName: details.name, customerPhone: details.phone, clientRequestId: requestId() };
    try {
      if (method === 'stripe') {
        const nativeReturn = Capacitor.isNativePlatform() ? {
          successUrl: 'com.tabletaste.standindemo://auth/checkout?payment=complete',
          cancelUrl: 'com.tabletaste.standindemo://auth/checkout?payment=cancelled',
        } : undefined;
        const result = await startStripeCheckout(input, nativeReturn); localStorage.setItem('tabletaste-pending-order', result.orderId); setPaymentNotice('Opening secure Stripe Sandbox checkout…');
        if (Capacitor.isNativePlatform()) await Browser.open({ url: result.checkoutUrl }); else window.location.assign(result.checkoutUrl);
      } else {
        const result = await submitQuickDemoPayment(input, details.demoCode);
        if (!result.approved || !result.simulated) { setCheckoutError('Quick Demo Payment could not be completed. Try Stripe Sandbox instead.'); return; }
        setCart([]); setCheckoutOpen(false); setView('orders'); setPaymentNotice('Quick Demo Payment completed. No real payment was attempted.'); await refreshOrders();
      }
    } catch (error) { setCheckoutError(error instanceof Error ? error.message : 'Checkout could not be completed.'); }
    finally { setCheckoutBusy(false); }
  }
  async function confirmStripeReturn(outcome: 'complete' | 'cancelled') {
    setCheckoutOpen(false); setView('orders');
    if (outcome === 'cancelled') { setPaymentNotice('Stripe Sandbox checkout was cancelled. Your basket is still available.'); await refreshOrders(); return; }
    const orderId = localStorage.getItem('tabletaste-pending-order');
    if (!orderId) { setPaymentNotice('Returning from Stripe Sandbox. Your order list has been refreshed.'); await refreshOrders(); return; }
    setPaymentNotice('Confirming payment securely…');
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const status = await loadOrderPaymentState(orderId);
      if (status?.paymentStatus === 'paid') { localStorage.removeItem('tabletaste-pending-order'); setCart([]); setPaymentNotice(`${status.orderNumber} is paid and has been sent to the kitchen.`); await refreshOrders(); return; }
      if (status?.paymentStatus === 'failed') { localStorage.removeItem('tabletaste-pending-order'); setPaymentNotice(`${status.orderNumber} was not paid. Your basket is still available.`); await refreshOrders(); return; }
      await new Promise((resolve) => window.setTimeout(resolve, 1250));
    }
    setPaymentNotice('Payment is still being confirmed by Stripe Sandbox. Pull to refresh Orders shortly; do not pay again.'); await refreshOrders();
  }
  async function openReceipt(orderId: string) { const next = await loadReceipt(orderId); if (next) setReceipt(next); }
  async function enableNotifications() {
    try { const { LocalNotifications } = await import('@capacitor/local-notifications'); const result = await LocalNotifications.requestPermissions(); setNotificationEnabled(result.display === 'granted'); }
    catch { setNotificationEnabled(false); }
  }
  async function exportMyData() { const body = JSON.stringify({ exportedAt: new Date().toISOString(), profile, orders }, null, 2); const blob = new Blob([body], { type: 'application/json' }); const anchor = document.createElement('a'); anchor.href = URL.createObjectURL(blob); anchor.download = 'tabletaste-my-data.json'; anchor.click(); URL.revokeObjectURL(anchor.href); }
  async function removeAccount() { if (!confirm('Delete this demo account and its associated profile? This cannot be undone.')) return; try { await deleteMyAccount(); await signOut(); } catch (error) { setAuthError(error instanceof Error ? error.message : 'Account deletion failed.'); } }

  if (authLoading) return <Splash label="Restoring your session…" />;
  if (!session) return <AuthScreen error={authError} onClearError={() => setAuthError('')} onGuest={async () => { try { setAuthError(''); const next = await signInGuest(); setSession(next); } catch (error) { setAuthError(error instanceof Error ? error.message : 'Guest access is unavailable.'); } }} onSignIn={async (email, password) => { try { setAuthError(''); setSession(await signInWithEmail(email, password)); } catch (error) { setAuthError(error instanceof Error ? error.message : 'Sign-in failed.'); } }} onRegister={async (name, email, password) => { try { setAuthError(''); const result = await signUpWithEmail(name, email, password); setSession(result.session); if (!result.session) setAuthError('Registration was accepted. Enable email confirmation in Supabase or sign in after confirming your account.'); } catch (error) { setAuthError(error instanceof Error ? error.message : 'Registration failed.'); } }} onReset={async (email) => { try { await requestPasswordReset(email, `${window.location.origin}/auth/callback`); setAuthError('Password reset instructions were requested.'); } catch (error) { setAuthError(error instanceof Error ? error.message : 'Password reset is unavailable.'); } }} onGoogle={async () => { try { const redirectTo = Capacitor.isNativePlatform() ? 'tabletaste://auth/callback' : `${window.location.origin}/auth/callback`; const target = await signInWithGoogle(redirectTo); if (Capacitor.isNativePlatform()) await Browser.open({ url: target }); else window.location.assign(target); } catch (error) { setAuthError(error instanceof Error ? error.message : 'Google sign-in is unavailable.'); } }} />;

  return <main className="app-shell">
    {!online && <div className="offline-banner"><WifiOff size={16} /> You’re offline. Saved basket remains available; checkout is paused.</div>}
    <header className="topbar"><button className="brand" onClick={() => setView('home')} aria-label="Go home"><span className="brand-mark">T</span><span>tabletaste</span></button><button className="outlet-chip" onClick={() => setView('locations')}><Store size={14} /><span>{branch?.name ?? 'Choose outlet'}</span><ChevronRight size={14} /></button></header>
    {loadError && <div className="service-error" role="alert"><ShieldCheck size={16} /> <span>{loadError}</span></div>}
    {paymentNotice && <div className="service-info" role="status" aria-live="polite"><ShieldCheck size={16} /> <span>{paymentNotice}</span><button className="icon-button" onClick={() => setPaymentNotice('')} aria-label="Dismiss status"><X size={16} /></button></div>}
    {view === 'home' && <HomeScreen branch={branch} items={items.slice(0, 4)} table={table} onMenu={() => setView('menu')} onLocations={() => setView('locations')} onItem={setSelectedItem} onScan={() => setScannerOpen(true)} onStory={() => setStoryOpen(true)} />}
    {view === 'menu' && <MenuScreen items={filteredItems} categories={categories} activeCategory={activeCategory} search={search} onSearch={setSearch} onCategory={setActiveCategory} onItem={setSelectedItem} />}
    {view === 'locations' && <LocationsScreen branches={branches} selected={branch} onSelect={(next) => { if (next.id !== branch?.id && cart.length && !confirm('Changing outlet clears the current cart. Continue?')) return; if (next.id !== branch?.id) { setCart([]); setTable(null); setFulfillment('pickup'); } setBranch(next); setView('home'); }} />}
    {view === 'orders' && <OrdersScreen orders={orders} onReceipt={openReceipt} onMenu={() => setView('menu')} />}
    {view === 'profile' && <ProfileScreen profile={profile} notificationEnabled={notificationEnabled} onEnableNotifications={enableNotifications} onUpdate={async (displayName, phone) => { await updateProfile({ displayName, phone }); setProfile(await loadProfile()); }} onSignOut={() => void signOut()} onDelete={removeAccount} onExport={exportMyData} onPrivacy={() => setPrivacyOpen(true)} onStory={() => setStoryOpen(true)} />}
    {itemCount > 0 && <button className="cart-bar" onClick={() => setCartOpen(true)}><span className="cart-count">{itemCount}</span><span>View order</span><strong>{formatMoney(pricing.totalMinor)}</strong><ChevronRight size={19} /></button>}
    <nav className="bottom-nav five" aria-label="Main navigation"><NavButton active={view === 'home'} icon={<Home size={19} />} label="Home" onClick={() => setView('home')} /><NavButton active={view === 'menu'} icon={<MenuIcon size={19} />} label="Menu" onClick={() => setView('menu')} /><NavButton active={view === 'locations'} icon={<MapPin size={19} />} label="Locations" onClick={() => setView('locations')} /><NavButton active={view === 'orders'} icon={<ReceiptText size={19} />} label="Orders" onClick={() => setView('orders')} /><NavButton active={view === 'profile'} icon={<UserRound size={19} />} label="Profile" onClick={() => setView('profile')} /></nav>
    {selectedItem && <ItemCustomizer item={selectedItem} onDismiss={() => setSelectedItem(null)} onAdd={addConfiguredItem} />}
    {cartOpen && <CartSheet cart={cart} branch={branch} pricing={pricing} onDismiss={() => setCartOpen(false)} onChangeQuantity={changeQuantity} onCheckout={() => { setCartOpen(false); setCheckoutOpen(true); }} />}
    {checkoutOpen && <CheckoutSheet branch={branch} table={table} fulfillment={fulfillment} onFulfillment={setFulfillment} total={pricing.totalMinor} error={checkoutError} busy={checkoutBusy} onDismiss={() => setCheckoutOpen(false)} onStripe={(name, phone) => void pay('stripe', { name, phone, demoCode: '' })} onDemo={(name, phone, demoCode) => void pay('demo', { name, phone, demoCode })} />}
    {scannerOpen && <TableSheet branch={branch} tables={tables} onDismiss={() => setScannerOpen(false)} onApply={(value) => { const route = parseRoute(value); if (!route) { setCheckoutError('Use a valid TableTaste QR link or a table code.'); return; } void applyTableRoute(route.branchSlug, route.tableCode); }} />}
    {tableCandidate && <TableConfirmationSheet candidate={tableCandidate} changingOutlet={branch?.id !== tableCandidate.branch.id} onDismiss={() => setTableCandidate(null)} onConfirm={confirmTableCandidate} />}
    {storyOpen && <StorySheet onDismiss={() => setStoryOpen(false)} onMenu={() => { setStoryOpen(false); setView('menu'); }} onLocations={() => { setStoryOpen(false); setView('locations'); }} />}
    {privacyOpen && <PrivacyCenter onDismiss={() => setPrivacyOpen(false)} />}
    {receipt && <ReceiptSheet receipt={receipt} onDismiss={() => setReceipt(null)} />}
  </main>;
}

function Splash({ label }: { label: string }) { return <main className="auth-shell"><div className="auth-card"><span className="brand-mark">T</span><h1>TableTaste</h1><p>{label}</p></div></main>; }
function AuthScreen({ error, onClearError, onGuest, onSignIn, onRegister, onReset, onGoogle }: { error: string; onClearError: () => void; onGuest: () => void; onSignIn: (email: string, password: string) => void; onRegister: (name: string, email: string, password: string) => void; onReset: (email: string) => void; onGoogle: () => void }) {
  const [mode, setMode] = useState<AuthMode>('welcome'); const [name, setName] = useState('Demo Customer'); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [showPassword, setShowPassword] = useState(false); const [busy, setBusy] = useState(false); const [formError, setFormError] = useState('');
  const run = (action: () => void) => { setFormError(''); setBusy(true); Promise.resolve(action()).finally(() => setBusy(false)); };
  const submit = () => { if (!email.includes('@')) { setFormError('Enter a valid email address.'); return; } if (mode !== 'reset' && password.length < 8) { setFormError('Use at least 8 characters for your password.'); return; } if (mode === 'register' && !name.trim()) { setFormError('Enter the name you would like on your orders.'); return; } if (mode === 'sign-in') run(() => onSignIn(email.trim(), password)); if (mode === 'register') run(() => onRegister(name.trim(), email.trim(), password)); if (mode === 'reset') run(() => onReset(email.trim())); };
  const switchMode = (next: AuthMode) => { setFormError(''); onClearError(); setMode(next); };
  return <main className="auth-shell"><section className="auth-card"><div className="auth-brand"><span className="brand-mark">T</span><span>tabletaste</span></div><span className="eyebrow">MOBILE DINING DEMO</span><h1>{mode === 'welcome' ? 'Street-food favourites, your way.' : mode === 'register' ? 'Create your demo account' : mode === 'reset' ? 'Reset your password' : 'Welcome back'}</h1><p>{mode === 'welcome' ? 'Start quickly as a guest, or sign in to keep your order history on another device.' : 'Your selected outlet and basket stay on this device while you sign in.'}</p>{(error || formError) && <div className="auth-message" role="alert">{formError || error}<button type="button" onClick={() => { setFormError(''); onClearError(); }} aria-label="Dismiss message"><X size={15} /></button></div>}
    {mode === 'welcome' ? <div className="auth-actions"><button className="primary-button full" disabled={busy} onClick={() => run(onGuest)}><ShoppingBag size={18} /> {busy ? 'Opening guest session…' : 'Continue as guest'}</button><button className="secondary-button full" disabled={busy} onClick={() => run(onGoogle)}>{busy ? 'Opening Google…' : 'Continue with Google'}</button><button className="text-button" disabled={busy} onClick={() => switchMode('sign-in')}><KeyRound size={16} /> Sign in with email</button><button className="text-button" disabled={busy} onClick={() => switchMode('register')}><UserPlus size={16} /> Create an account</button></div> : <><div className="form-grid one">{mode === 'register' && <label>Name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} autoComplete="name" /></label>}<label>Email<input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" placeholder="you@example.com" /></label>{mode !== 'reset' && <label>Password<span className="password-field"><input value={password} onChange={(event) => setPassword(event.target.value)} type={showPassword ? 'text' : 'password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={8} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>}</div><button className="primary-button full" disabled={busy} onClick={submit}>{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'} <ChevronRight size={18} /></button><button className="text-button" disabled={busy} onClick={() => switchMode(mode === 'sign-in' ? 'reset' : 'sign-in')}>{mode === 'sign-in' ? 'Forgot password?' : 'Already have an account? Sign in'}</button><button className="text-button" disabled={busy} onClick={() => switchMode('welcome')}>Back</button></>}</section><footer><a href="/privacy">Privacy Policy</a><a href="/terms">Terms</a></footer></main>;
}

function HomeScreen({ branch, items, table, onMenu, onLocations, onItem, onScan, onStory }: { branch: Branch | null; items: MenuItem[]; table: DiningTable | null; onMenu: () => void; onLocations: () => void; onItem: (item: MenuItem) => void; onScan: () => void; onStory: () => void }) { return <section className="page page-home"><div className="hero-card"><div className="eyebrow">PURE VEG · STREET-FOOD DEMO</div><h1>Big flavour,<br /><em>your table.</em></h1><p>{branch ? `${branch.name} · ${branch.isDemo ? 'simulated demo outlet' : 'selected outlet'}` : 'Choose an outlet to begin.'}</p><button className="primary-button" onClick={onMenu}>Browse menu <ChevronRight size={18} /></button></div><button className="table-card" onClick={onScan}><span className="table-icon"><QrCode size={21} /></span><span><b>{table ? `${table.label} selected` : 'Scan a table QR'}</b><small>{table ? `Linked to ${branch?.name}` : 'Camera scan or manual table entry'}</small></span><ChevronRight size={19} /></button><div className="quick-actions"><button onClick={onLocations}><MapPin size={18} /> Change outlet</button><button onClick={onStory}><BookOpen size={18} /> Our story</button></div><div className="section-heading"><div><span>POPULAR NOW</span><h2>Made for the table</h2></div><button onClick={onMenu}>View all</button></div><div className="feature-scroll">{items.map((item) => <ItemCard compact key={item.id} item={item} onChoose={onItem} />)}</div></section>; }
function MenuScreen({ items, categories, activeCategory, search, onSearch, onCategory, onItem }: { items: MenuItem[]; categories: Array<{ id: string; name: string; shortName: string }>; activeCategory: string; search: string; onSearch: (value: string) => void; onCategory: (value: string) => void; onItem: (item: MenuItem) => void }) { return <section className="page page-menu"><div className="menu-heading"><span>LIVE MENU</span><h1>What are you craving?</h1></div><label className="search-box"><Search size={18} /><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search pav bhaji, mango, noodles…" /></label><div className="category-row"><button className={activeCategory === 'all' ? 'active' : ''} onClick={() => onCategory('all')}>All</button>{categories.map((entry) => <button key={entry.id} className={activeCategory === entry.id ? 'active' : ''} onClick={() => onCategory(entry.id)}>{entry.shortName}</button>)}</div><div className="item-grid">{items.map((item) => <ItemCard key={item.id} item={item} onChoose={onItem} />)}</div>{!items.length && <div className="empty-state"><Search size={28} /><h3>No dishes found</h3><p>Try a different search or check this outlet&apos;s availability.</p></div>}</section>; }
function LocationsScreen({ branches, selected, onSelect }: { branches: Branch[]; selected: Branch | null; onSelect: (branch: Branch) => void }) { const [query, setQuery] = useState(''); const coordinateBranches = branches.filter((entry) => entry.latitude !== null && entry.longitude !== null); const [locationMessage, setLocationMessage] = useState(coordinateBranches.length ? 'Use your approximate location to select the nearest verified outlet.' : 'Manual selection always works. These demo outlets do not publish approved coordinates, so location is not requested.'); const filtered = branches.filter((entry) => `${entry.name} ${entry.city} ${entry.country}`.toLowerCase().includes(query.toLowerCase())); async function locate() { if (!coordinateBranches.length) return; try { const { Geolocation } = await import('@capacitor/geolocation'); const permission = await Geolocation.requestPermissions({ permissions: ['coarseLocation'] }); if (permission.coarseLocation !== 'granted') throw new Error('denied'); const position = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 10000, maximumAge: 60_000 }); const nearest = coordinateBranches.reduce((closest, entry) => { const currentDistance = Math.hypot((entry.latitude! - position.coords.latitude), (entry.longitude! - position.coords.longitude)); const closestDistance = Math.hypot((closest.latitude! - position.coords.latitude), (closest.longitude! - position.coords.longitude)); return currentDistance < closestDistance ? entry : closest; }); onSelect(nearest); setLocationMessage(`${nearest.name} is the nearest outlet using approximate location.`); } catch { setLocationMessage('Location was unavailable or denied. Choose an outlet manually below.'); } } return <section className="page locations-page"><div className="menu-heading"><span>YOUR RESTAURANT</span><h1>Select your outlet</h1><p>Only verified operational addresses should replace the clearly marked demo locations below.</p></div><label className="search-box"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search city or area" /></label><button className="secondary-button full" onClick={() => void locate()} disabled={!coordinateBranches.length} title={coordinateBranches.length ? 'Use approximate location' : 'No approved outlet coordinates are available'}><LocateFixed size={17} /> {coordinateBranches.length ? 'Use my location' : 'Location unavailable for this demo'}</button><p className="hint" role="status">{locationMessage}</p><div className="location-list">{filtered.map((entry) => <article className={selected?.id === entry.id ? 'location-card selected' : 'location-card'} key={entry.id}><div><span>{entry.isDemo ? 'SIMULATED DEMO OUTLET' : 'RESTAURANT OUTLET'}</span><h3>{entry.name}</h3><p>{entry.address ?? 'Address pending confirmation'}<br />{entry.openingHours ?? 'Hours pending confirmation'}</p><small>Estimated demo wait: {entry.estimatedWaitMinutes}–{entry.estimatedWaitMinutes + 8} min</small></div><button className={selected?.id === entry.id ? 'secondary-button' : 'primary-button'} onClick={() => onSelect(entry)}>{selected?.id === entry.id ? 'Selected' : 'Select outlet'}</button></article>)}</div></section>; }
function OrdersScreen({ orders, onReceipt, onMenu }: { orders: SavedOrder[]; onReceipt: (orderId: string) => void; onMenu: () => void }) { const active = orders.filter((order) => !['completed', 'cancelled'].includes(order.status)); const previous = orders.filter((order) => ['completed', 'cancelled'].includes(order.status)); const block = (title: string, entries: SavedOrder[]) => <><div className="section-heading"><div><span>{title.toUpperCase()}</span><h2>{title}</h2></div></div>{entries.length ? <div className="order-list">{entries.map((order) => <article key={order.id}><div><span>{order.paymentStatus === 'paid' ? order.status.toUpperCase() : order.paymentStatus.toUpperCase()}</span><h3>{order.orderNumber}</h3><p>{order.itemSummary || 'Order details'} </p><small>{order.branchName} · {order.tableCode ?? 'Pickup'} · {formatTime(order.placedAt)}</small>{order.events.length > 0 && <div className="timeline-mini">{order.events.map((event) => <small key={`${event.status}-${event.createdAt}`}>• {event.message}</small>)}</div>}</div><aside><b>{formatMoney(order.totalMinor)}</b>{order.receiptId && <button className="text-button" onClick={() => onReceipt(order.id)}><ReceiptText size={15} /> Receipt</button>}<small>Demo ETA {order.estimatedReadyMinutes}–{order.estimatedReadyMinutes + 8} min</small></aside></article>)}</div> : <div className="empty-state"><Clock3 size={28} /><p>No {title.toLowerCase()} yet.</p></div>}</>; return <section className="page order-history"><div className="menu-heading"><span>LIVE ORDER TRACKING</span><h1>Your orders</h1><p>Order status is refreshed from the cloud while the app is active.</p></div>{block('Active orders', active)}{block('Previous orders', previous)}{!orders.length && <button className="primary-button" onClick={onMenu}>Start an order <ChevronRight size={18} /></button>}</section>; }
function ProfileScreen({ profile, notificationEnabled, onEnableNotifications, onUpdate, onSignOut, onDelete, onExport, onPrivacy, onStory }: { profile: CustomerProfile | null; notificationEnabled: boolean; onEnableNotifications: () => void; onUpdate: (name: string, phone: string) => Promise<void>; onSignOut: () => void; onDelete: () => void; onExport: () => void; onPrivacy: () => void; onStory: () => void }) { const [name, setName] = useState(profile?.displayName ?? ''); const [phone, setPhone] = useState(profile?.phone ?? ''); const [saved, setSaved] = useState(''); return <section className="page profile-page"><div className="profile-head"><div className="avatar">{(profile?.displayName ?? 'G').slice(0, 1).toUpperCase()}</div><div><span>{profile?.role === 'customer' ? 'CUSTOMER' : (profile?.role ?? 'GUEST').toUpperCase()}</span><h1>{profile?.displayName || 'Guest customer'}</h1></div></div><div className="profile-list"><label className="profile-field">Name<input value={name} onChange={(event) => setName(event.target.value)} /></label><label className="profile-field">Phone<input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" /></label><button className="secondary-button full" onClick={() => void onUpdate(name, phone).then(() => setSaved('Saved to your cloud profile.')).catch((error) => setSaved(error.message))}>Save profile</button>{saved && <p className="hint">{saved}</p>}<button onClick={onStory}><BookOpen size={19} /> Our Story <ChevronRight size={18} /></button><button onClick={onPrivacy}><ShieldCheck size={19} /> Privacy & permissions <ChevronRight size={18} /></button><button onClick={notificationEnabled ? undefined : onEnableNotifications}><Bell size={19} /> {notificationEnabled ? 'Order alerts enabled' : 'Enable in-app order alerts'} <ChevronRight size={18} /></button><button onClick={onExport}><Download size={19} /> Download my data <ChevronRight size={18} /></button><button onClick={onSignOut}><LogOut size={19} /> Log out <ChevronRight size={18} /></button><button className="danger-row" onClick={onDelete}><X size={19} /> Delete my account <ChevronRight size={18} /></button></div></section>; }
function ItemCard({ item, onChoose, compact = false }: { item: MenuItem; onChoose: (item: MenuItem) => void; compact?: boolean }) { return <article className={`menu-card ${compact ? 'compact' : ''}`}><div className="dish-art" style={{ '--dish-color': categoryColor(item.category_id) } as React.CSSProperties}><span>{item.name.slice(0, 1)}</span><small>{item.tags[0] ?? 'Veg'}</small></div><div className="card-copy"><div className="tag-row">{item.tags.slice(0, 2).map((tag) => <span key={tag} className="plain-tag">{tag}</span>)}</div><h3>{item.name}</h3><p>{item.description}</p><div className="card-bottom"><strong>{formatMoney(item.price_minor)}</strong><button onClick={() => onChoose(item)} aria-label={`Customise ${item.name}`}>Add <Plus size={16} /></button></div></div></article>; }
function ItemCustomizer({ item, onDismiss, onAdd }: { item: MenuItem; onDismiss: () => void; onAdd: (item: MenuItem, quantity: number, selections: ModifierSelection[], note: string) => void }) { const [quantity, setQuantity] = useState(1); const [note, setNote] = useState(''); const [chosen, setChosen] = useState<Record<string, string>>(() => Object.fromEntries(item.modifier_groups.map((group) => [group.id, group.options[0]?.id ?? '']))); const selections = item.modifier_groups.flatMap((group) => { const option = group.options.find((entry) => entry.id === chosen[group.id]); return option ? [{ id: option.id, name: option.name, priceDeltaMinor: option.price_delta_minor }] : []; }); const total = (item.price_minor + selections.reduce((sum, selection) => sum + selection.priceDeltaMinor, 0)) * quantity; return <Sheet title={item.name} onDismiss={onDismiss}><div className="sheet-dish"><div className="dish-art large" style={{ '--dish-color': categoryColor(item.category_id) } as React.CSSProperties}>{item.name.slice(0, 1)}</div><div><p>{item.description}</p><b>{formatMoney(item.price_minor)}</b></div></div>{item.modifier_groups.map((group) => <fieldset className="choice-group" key={group.id}><legend>{group.name} <small>{group.required ? 'Required' : 'Optional'}</small></legend>{group.options.map((option) => <label key={option.id} className={chosen[group.id] === option.id ? 'choice selected' : 'choice'}><input type="radio" name={group.id} checked={chosen[group.id] === option.id} onChange={() => setChosen((current) => ({ ...current, [group.id]: option.id }))} /><span>{option.name}</span><b>{option.price_delta_minor ? `+${formatMoney(option.price_delta_minor)}` : 'Included'}</b></label>)}</fieldset>)}<label className="note-field">Anything else?<textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="No onions, extra napkins…" maxLength={140} /></label><div className="sheet-footer"><Quantity value={quantity} onChange={setQuantity} /><button className="primary-button" onClick={() => onAdd(item, quantity, selections, note)}>Add · {formatMoney(total)}</button></div></Sheet>; }
function CartSheet({ cart, branch, pricing, onDismiss, onChangeQuantity, onCheckout }: { cart: CartLine[]; branch: Branch | null; pricing: { subtotalMinor: number; vatMinor: number; totalMinor: number }; onDismiss: () => void; onChangeQuantity: (key: string, change: number) => void; onCheckout: () => void }) { return <Sheet title="Your order" onDismiss={onDismiss}><p className="hint">{branch?.name ?? 'Choose an outlet before checkout'}</p>{cart.map((line) => <div className="cart-line" key={line.key}><div><b>{line.item.name}</b><small>{line.selections.map((selection) => selection.name).join(' · ') || 'No customisation'}</small></div><div><b>{formatMoney((line.item.price_minor + modifierTotal(line)) * line.quantity)}</b><Quantity value={line.quantity} onChange={(value) => onChangeQuantity(line.key, value - line.quantity)} /></div></div>)}<div className="bill"><span>Items <b>{formatMoney(pricing.subtotalMinor)}</b></span><span>VAT <b>{formatMoney(pricing.vatMinor)}</b></span><strong>Total <b>{formatMoney(pricing.totalMinor)}</b></strong></div><button className="primary-button full" disabled={!branch} onClick={onCheckout}>Continue to payment <ChevronRight size={18} /></button></Sheet>; }
function CheckoutSheet({ branch, table, fulfillment, onFulfillment, total, error, busy, onDismiss, onStripe, onDemo }: { branch: Branch | null; table: DiningTable | null; fulfillment: Fulfillment; onFulfillment: (value: Fulfillment) => void; total: number; error: string; busy: boolean; onDismiss: () => void; onStripe: (name: string, phone: string) => void; onDemo: (name: string, phone: string, demoCode: string) => void }) { const [name, setName] = useState('Demo Customer'); const [phone, setPhone] = useState(''); const [demoCode, setDemoCode] = useState(''); const dineInAvailable = Boolean(table); return <Sheet title="Secure checkout" onDismiss={onDismiss}><div className="test-mode"><Sparkles size={17} /><span><b>STRIPE SANDBOX PRIMARY</b> Payment details are entered only on Stripe&apos;s hosted test page.</span></div><fieldset className="fulfillment-choice"><legend>How would you like this order?</legend><label><input type="radio" name="fulfillment" checked={fulfillment === 'pickup'} onChange={() => onFulfillment('pickup')} /> Pickup</label><label><input type="radio" name="fulfillment" checked={fulfillment === 'dine_in'} disabled={!dineInAvailable} onChange={() => onFulfillment('dine_in')} /> Dine in {table ? `· ${table.label}` : '· scan a table QR first'}</label></fieldset><div className="form-grid"><label>Name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} /></label><label>Phone<input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" maxLength={40} /></label><label>Outlet<input readOnly value={branch?.name ?? ''} /></label><label>Service<input readOnly value={fulfillment === 'dine_in' ? table?.label ?? 'Select a table' : 'Pickup'} /></label></div>{error && <p className="error-copy" role="alert">{error}</p>}<button className="primary-button full" disabled={busy || (fulfillment === 'dine_in' && !table)} onClick={() => onStripe(name, phone)}>{busy ? 'Starting checkout…' : `Pay ${formatMoney(total)} with Stripe test checkout`} <ChevronRight size={18} /></button><details className="backup-payment"><summary>Quick Demo Payment — simulated</summary><p>Use only when demonstrating without Stripe Sandbox. Enter any 4–12 digit numeric code; it is not a card number, is discarded immediately, and no real payment is attempted.</p><input value={demoCode} onChange={(event) => setDemoCode(event.target.value.replace(/\D/g, '').slice(0, 12))} inputMode="numeric" autoComplete="off" placeholder="Any 4–12 digit demo code" aria-label="Quick Demo numeric code" /><button className="secondary-button full" disabled={busy || !/^\d{4,12}$/.test(demoCode) || (fulfillment === 'dine_in' && !table)} onClick={() => onDemo(name, phone, demoCode)}>Complete simulated payment</button></details></Sheet>; }
function TableConfirmationSheet({ candidate, changingOutlet, onDismiss, onConfirm }: { candidate: TableCandidate; changingOutlet: boolean; onDismiss: () => void; onConfirm: () => void }) { return <Sheet title="Confirm your table" onDismiss={onDismiss}><div className="confirmation-card"><QrCode size={28} /><span>TABLE QR DETECTED</span><h3>{candidate.table.label}</h3><p>You are about to order for dine-in at <b>{candidate.branch.name}</b>. {changingOutlet ? 'Your current basket will be cleared because this is a different outlet.' : 'You can switch to pickup at checkout if your plans change.'}</p><button className="primary-button full" onClick={onConfirm}>Confirm table <ChevronRight size={18} /></button><button className="text-button" onClick={onDismiss}>Choose another table</button></div></Sheet>; }
function TableSheet({ branch, tables, onDismiss, onApply }: { branch: Branch | null; tables: DiningTable[]; onDismiss: () => void; onApply: (value: string) => void }) { const [value, setValue] = useState(tables[0]?.code ?? ''); const [error, setError] = useState(''); const apply = () => { if (/^TABLE-\d{2}$/i.test(value)) onApply(`/t/${branch?.slug ?? 'standin-demo'}/${value.toUpperCase()}`); else onApply(value); }; async function scan() { try { const { CapacitorBarcodeScanner, CapacitorBarcodeScannerTypeHint } = await import('@capacitor/barcode-scanner'); const result = await CapacitorBarcodeScanner.scanBarcode({ hint: CapacitorBarcodeScannerTypeHint.QR_CODE, scanInstructions: 'Point the camera at a TableTaste table QR.', scanText: 'Scan table QR', cancelButtonAccessibilityLabel: 'Cancel QR scan' }); if (!result.ScanResult) throw new Error('No QR was read.'); setValue(result.ScanResult); } catch { setError('Camera scan was cancelled or unavailable. Enter a table code or a full customer QR link instead.'); } } const qrTarget = branch && tables[0] ? tableLink(customerOrigin, tables[0].code, branch.slug) : ''; return <Sheet title="Scan table QR" onDismiss={onDismiss}><div className="live-qr-card"><div><span>OUTLET-SPECIFIC QR</span><h3>Link your table</h3><p>Only TableTaste customer-domain QR links are accepted. Camera denial never blocks manual entry.</p><button className="secondary-button" onClick={() => void scan()}><QrCode size={16} /> Scan with camera</button></div>{qrTarget && <LiveQr target={qrTarget} label={tables[0].code} />}</div><div className="table-quick-picks">{tables.map((entry) => <button key={entry.id} className={value === entry.code ? 'selected' : ''} onClick={() => setValue(entry.code)}>{entry.code.replace('TABLE-', 'T')}</button>)}</div><label className="note-field">Table code or QR link<input value={value} onChange={(event) => setValue(event.target.value)} placeholder="TABLE-01" /></label>{error && <p className="error-copy">{error}</p>}<button className="primary-button full" onClick={apply}>Use this table</button></Sheet>; }
function LiveQr({ target, label }: { target: string; label: string }) { const [src, setSrc] = useState(''); useEffect(() => { void QRCode.toDataURL(target, { width: 160, margin: 1, errorCorrectionLevel: 'M' }).then(setSrc); }, [target]); return <div className="live-qr-image">{src && <img src={src} alt={`QR for ${label}`} />}<small>{label}</small></div>; }
function StorySheet({ onDismiss, onMenu, onLocations }: { onDismiss: () => void; onMenu: () => void; onLocations: () => void }) { return <Sheet title="Our Story" onDismiss={onDismiss}><article className="story"><span className="eyebrow">OUR LEGACY · SOURCE-VERIFIED</span><h2>From Pune street food to a GCC demo.</h2><p>Public TasteMe material describes a 1992 Pune street cart near University Circle on Pashan Road, started by Mr. Tajuddin and his brothers, serving pure vegetarian Bombay-style street food.</p><div className="story-timeline"><p><b>1992</b> First street cart in Pune.</p><p><b>2001</b> First restaurant on Senapati Bapat Road.</p><p><b>2018</b> Operations paused.</p><p><b>2025</b> Brand story describes a GCC relaunch.</p></div><p>This TableTaste build is an independently labelled demonstration using verified public history as reference content. It does not claim a current operating outlet, address, award, or affiliation.</p><a href="https://tasteme.in/chowpatty" target="_blank" rel="noreferrer">Read the public source <ChevronRight size={15} /></a><button className="primary-button full" onClick={onMenu}>Browse menu</button><button className="secondary-button full" onClick={onLocations}>Explore locations</button></article></Sheet>; }
function PrivacyCenter({ onDismiss }: { onDismiss: () => void }) { return <Sheet title="Privacy & permissions" onDismiss={onDismiss}><article className="about"><div className="test-mode"><ShieldCheck size={17} /><span><b>CONTROL CENTER</b> Optional device permissions are requested only when you choose the feature.</span></div><h3>Permission choices</h3><ul><li>Camera: requested only after you tap Scan table QR.</li><li>Location: requested only after you tap Use my location.</li><li>Order alerts: requested only after you enable them in Profile.</li><li>No background location, microphone, contacts, SMS, analytics, or marketing tracking is used.</li></ul><h3>Your controls</h3><ul><li>Download your currently visible order and profile data.</li><li>Delete your authenticated demo account from Profile.</li><li>Log out at any time.</li></ul><a className="secondary-button full" href="/privacy">Open full Privacy Policy</a><a className="secondary-button full" href="/terms">Open Terms & Conditions</a></article></Sheet>; }
function ReceiptSheet({ receipt, onDismiss }: { receipt: Receipt; onDismiss: () => void }) { const snapshot = receipt.snapshot; const [saving, setSaving] = useState(false); const money = (minor: number) => new Intl.NumberFormat('en-AE', { style: 'currency', currency: snapshot.currency ?? 'AED' }).format((minor ?? 0) / 100); async function save(share = false) { setSaving(true); try { const { jsPDF } = await import('jspdf'); const doc = new jsPDF(); doc.setFontSize(18); doc.text(snapshot.restaurantName ?? 'TableTaste', 18, 20); doc.setFontSize(11); doc.text(snapshot.notice ?? 'DEMO — NOT A TAX INVOICE', 18, 28); doc.text(`Receipt ${receipt.receiptNumber}`, 18, 36); doc.text(`Order ${snapshot.orderNumber}`, 18, 43); doc.text(`${snapshot.outletName}\n${snapshot.outletAddress}`, 18, 51); let y = 74; (snapshot.items ?? []).forEach((item: any) => { doc.text(`${item.quantity}× ${item.name}`, 18, y); doc.text(money((item.unitPriceMinor + (item.modifiers ?? []).reduce((sum: number, mod: any) => sum + mod.priceDeltaMinor, 0)) * item.quantity), 160, y, { align: 'right' }); y += 7; }); y += 5; doc.text(`Subtotal ${money(snapshot.subtotalMinor)}`, 18, y); y += 7; doc.text(`VAT ${money(snapshot.vatMinor)}`, 18, y); y += 8; doc.setFontSize(14); doc.text(`PAID TOTAL ${money(snapshot.totalMinor)}`, 18, y); doc.setFontSize(10); doc.text('Thank you for dining with us.', 18, y + 12); if (share && Capacitor.isNativePlatform()) { const data = doc.output('datauristring').split(',')[1]; const file = await Filesystem.writeFile({ path: `tabletaste-${receipt.receiptNumber}.pdf`, data, directory: Directory.Cache, recursive: true }); await Share.share({ title: 'TableTaste receipt', files: [file.uri] }); } else doc.save(`tabletaste-${receipt.receiptNumber}.pdf`); } finally { setSaving(false); } } return <Sheet title="Your receipt" onDismiss={onDismiss}><article className="receipt"><span>PAID · {snapshot.paymentMethod ?? 'DEMONSTRATION PAYMENT'}</span><h2>{snapshot.restaurantName}</h2><p>{snapshot.outletName}<br />{snapshot.outletAddress}</p><b>{receipt.receiptNumber}</b>{(snapshot.items ?? []).map((item: any) => <div key={item.name}><span>{item.quantity}× {item.name}</span><b>{money((item.unitPriceMinor + (item.modifiers ?? []).reduce((sum: number, mod: any) => sum + mod.priceDeltaMinor, 0)) * item.quantity)}</b></div>)}<hr /><div><span>Subtotal</span><b>{money(snapshot.subtotalMinor)}</b></div><div><span>VAT</span><b>{money(snapshot.vatMinor)}</b></div><h3>Total {money(snapshot.totalMinor)}</h3><small>DEMO — NOT A TAX INVOICE</small><button className="primary-button full" disabled={saving} onClick={() => void save()}><Download size={17} /> {saving ? 'Preparing PDF…' : 'Download PDF'}</button><button className="secondary-button full" disabled={saving} onClick={() => void save(true)}><Share2 size={17} /> Share receipt</button></article></Sheet>; }
function LegalPage({ type }: { type: 'privacy' | 'terms' }) { const title = type === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'; return <main className="legal-page"><a href="/">← Back to TableTaste</a><span className="eyebrow">TABLETASTE STAND-IN DEMO · VERSION 0.2 · 8 DECEMBER 2026</span><h1>{title}</h1>{type === 'privacy' ? <><h2>What we collect</h2><p>For an authenticated demonstration order, TableTaste may process account email, display name, phone number, selected outlet/table, order details, and payment status. Stripe test-card details are entered on Stripe&apos;s hosted Sandbox page and are not stored by this application.</p><h2>Permissions</h2><p>Camera, approximate location, and local order alerts are optional and requested only after a customer chooses the relevant feature. Location is not continuously tracked or stored. No analytics or marketing tracking is enabled.</p><h2>Service providers and controls</h2><p>Supabase hosts authentication and demonstration order data. Stripe provides the Sandbox checkout. Customers can log out, export visible data, or request account deletion in Profile. This is a draft demo policy pending restaurant-owner legal/contact details.</p></> : <><h2>Demo service</h2><p>TableTaste Stand-in is a demonstration restaurant-ordering application. It does not create a real restaurant contract, tax invoice, delivery commitment, or live payment obligation.</p><h2>Sandbox payment</h2><p>Only Stripe Sandbox test payments are intended. Do not enter real payment details. Demo outlets, estimated waits, and printed receipts are labelled demonstration content unless separately approved by the restaurant.</p><h2>Content and support</h2><p>Reference menu and historical material are presented for demonstration. Final menu, restaurant ownership, operating address, support contact, and policy approval remain pending owner confirmation.</p></>}</main>; }
function Sheet({ title, onDismiss, children }: { title: string; onDismiss: () => void; children: React.ReactNode }) { const dialogRef = useRef<HTMLElement>(null); useEffect(() => { const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null; const previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; const focusFirst = () => dialogRef.current?.querySelector<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])')?.focus(); const timer = window.setTimeout(focusFirst, 0); const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); onDismiss(); return; } if (event.key !== 'Tab' || !dialogRef.current) return; const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])')); if (!focusable.length) return; const first = focusable[0]; const last = focusable[focusable.length - 1]; if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); } }; document.addEventListener('keydown', onKeyDown); return () => { window.clearTimeout(timer); document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', onKeyDown); opener?.focus(); }; }, [onDismiss]); return <div className="scrim" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onDismiss(); }}><section ref={dialogRef} className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onMouseDown={(event) => event.stopPropagation()}><header><div className="sheet-handle" /><h2>{title}</h2><button className="icon-button" onClick={onDismiss} aria-label="Close"><X size={20} /></button></header><div className="sheet-content">{children}</div></section></div>; }
function Quantity({ value, onChange }: { value: number; onChange: (value: number) => void }) { return <div className="quantity"><button onClick={() => onChange(Math.max(0, value - 1))} aria-label="Decrease quantity"><Minus size={15} /></button><b>{value}</b><button onClick={() => onChange(value + 1)} aria-label="Increase quantity"><Plus size={15} /></button></div>; }
function NavButton({ active, icon, label, onClick }: { active: boolean; icon: React.ReactNode; label: string; onClick: () => void }) { return <button className={active ? 'active' : ''} onClick={onClick}>{icon}<span>{label}</span></button>; }
