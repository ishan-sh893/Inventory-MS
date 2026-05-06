import ActivityLog from '../models/ActivityLog';

export async function recordActivity(
  actorId: string,
  action: string,
  resource: string,
  resourceId?: string,
  meta?: Record<string, unknown>,
): Promise<void> {
  try {
    await ActivityLog.create({
      actor: actorId,
      action,
      resource,
      resourceId: resourceId || undefined,
      meta,
    });
  } catch (err) {
    console.error('[activityLog] failed to record:', (err as Error).message);
  }
}
