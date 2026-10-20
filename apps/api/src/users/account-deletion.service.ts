import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, notInArray } from 'drizzle-orm';
import { DatabaseService } from '../db/database.service.js';
import { paymentOrders, refreshSessions, users } from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';

const TERMINAL_ORDER_STATES = ['applied', 'failed', 'cancelled', 'expired', 'refunded'];

@Injectable()
export class AccountDeletionService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async softDelete(userId: string): Promise<void> {
    await this.database.transaction(async (tx) => {
      const [user] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
      if (!user || user.deletedAt) throw new ApiException('NOT_FOUND');
      const [unresolved] = await tx
        .select({ id: paymentOrders.id })
        .from(paymentOrders)
        .where(
          and(
            eq(paymentOrders.userId, userId),
            notInArray(paymentOrders.status, TERMINAL_ORDER_STATES),
          ),
        )
        .limit(1);
      if (unresolved) throw new ApiException('PENDING_PAYMENT');
      const now = new Date();
      await tx.update(users).set({ deletedAt: now }).where(eq(users.id, userId));
      await tx
        .update(refreshSessions)
        .set({ revokedAt: now })
        .where(and(eq(refreshSessions.userId, userId), isNull(refreshSessions.revokedAt)));
    });
  }
}
