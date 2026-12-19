export async function hashIpAddress(ip: string): Promise<string> {
  if (!ip) return '';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
}

export async function logAdminActivity(
  db: D1Database,
  params: {
    actorEmail: string;
    action: string;
    entityType: string;
    entityId?: string;
    details?: Record<string, unknown>;
    ipHash?: string;
  },
): Promise<void> {
  const id = `aud_${crypto.randomUUID()}`;
  await db
    .prepare(
      `INSERT INTO admin_activity_logs (id, actor_email, action, entity_type, entity_id, details_json, ip_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      params.actorEmail,
      params.action,
      params.entityType,
      params.entityId ?? '',
      JSON.stringify(params.details ?? {}),
      params.ipHash ?? '',
    )
    .run();
}
