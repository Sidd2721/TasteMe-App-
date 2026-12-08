import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.87.3';
import { json } from './cors.ts';

export function serviceClient() {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('Server configuration missing.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function requireUser(request: Request) {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return { error: json(request, { error: 'Authentication required.' }, 401) } as const;
  const admin = serviceClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return { error: json(request, { error: 'Authentication required.' }, 401) } as const;
  return { user: data.user, admin } as const;
}

export async function requireAdmin(request: Request) {
  const result = await requireUser(request);
  if ('error' in result) return result;
  const { data, error } = await result.admin.from('profiles').select('role').eq('id', result.user.id).single();
  if (error || data?.role !== 'admin') return { error: json(request, { error: 'Administrator access required.' }, 403) } as const;
  return result;
}
