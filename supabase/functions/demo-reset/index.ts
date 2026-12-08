import { corsHeaders, json } from '../_shared/cors.ts';
import { requireAdmin } from '../_shared/auth.ts';

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(request) });
  if (request.method !== 'POST') return json(request, { error: 'Method not allowed.' }, 405);
  if (Deno.env.get('DEMO_MODE') !== 'true') return json(request, { error: 'Demo reset is disabled.' }, 403);
  const auth = await requireAdmin(request);
  if ('error' in auth) return auth.error;
  // The database function is intentionally deployed only with the dedicated demo seed.
  // It retains auth users while restoring order/menu data in one transaction.
  const { error } = await auth.admin.rpc('reset_demo_state');
  if (error) return json(request, { error: 'Demo reset failed.' }, 500);
  return json(request, { status: 'reset' });
});
