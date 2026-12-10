import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export async function writeAuditLog(params: {
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipHash?: string | null;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId ?? null,
        actorEmail: params.actorEmail ?? null,
        action: params.action,
        resource: params.resource,
        resourceId: params.resourceId ?? null,
        metadata: params.metadata ?? Prisma.JsonNull,
        ipHash: params.ipHash ?? null,
      },
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record audit entry:', err);
  }
}
