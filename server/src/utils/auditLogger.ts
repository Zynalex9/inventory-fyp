import { PoolClient } from 'pg';

export async function logAudit(params: {
  client: PoolClient;
  entityType: string;
  entityId: string;
  action: 'create' | 'update' | 'delete' | 'restore';
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  performedBy?: string;
  ipAddress?: string;
}): Promise<void> {
  const { client, entityType, entityId, action, oldValues, newValues, performedBy, ipAddress } = params;
  
  await client.query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, old_values, new_values, performed_by, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      entityType,
      entityId,
      action,
      oldValues ? JSON.stringify(oldValues) : null,
      newValues ? JSON.stringify(newValues) : null,
      performedBy || null,
      ipAddress || null,
    ]
  );
}
