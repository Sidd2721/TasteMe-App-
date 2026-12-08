export async function consumeRateLimit(admin: { rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message?: string } | null }> }, subjectId: string, action: string, limit: number, windowSeconds: number) {
  const { data, error } = await admin.rpc('consume_edge_rate_limit', {
    p_subject_id: subjectId,
    p_action: action,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) return { allowed: false, unavailable: true };
  return { allowed: data === true, unavailable: false };
}
