import { corsHeaders, json } from '../_shared/cors.ts';
import { requireUser } from '../_shared/auth.ts';

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(request) });
  if (request.method !== 'POST') return json(request, { error: 'Method not allowed.' }, 405);
  const auth = await requireUser(request);
  if ('error' in auth) return auth.error;
  const { error } = await auth.admin.auth.admin.deleteUser(auth.user.id);
  if (error) return json(request, { error: 'Could not delete this account.' }, 500);
  return json(request, { deleted: true });
});
