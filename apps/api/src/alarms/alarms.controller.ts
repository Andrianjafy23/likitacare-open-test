import { Body, ConflictException, Controller, Get, Param, Post, BadRequestException, Inject } from '@nestjs/common';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { DATABASE, type AppDatabase } from '../database/database.module.js';
import { alarmEvents, alarms } from '../database/schema.js';

const acknowledgementSchema = z.object({ by: z.string().trim().min(1).max(120), reason: z.string().trim().min(1).max(500) }).strict();

@Controller('alarms')
export class AlarmsController {
  constructor(@Inject(DATABASE) private readonly connection: { db: AppDatabase }) {}
  @Get() async list() {
    const rows = await this.connection.db.select({ alarm: alarms, raisedPayload: alarmEvents.payload }).from(alarms)
      .leftJoin(alarmEvents, and(eq(alarmEvents.alertId, alarms.alertId), eq(alarmEvents.state, 'raised')))
      .orderBy(desc(alarms.raisedAt));
    return rows.map((row) => ({
      ...((row.raisedPayload as Record<string, unknown> | null) ?? row.alarm.payload as Record<string, unknown>),
      state: row.alarm.state,
      timestamp: row.alarm.raisedAt.toISOString(),
      raisedAt: row.alarm.raisedAt.toISOString(),
      clearedAt: row.alarm.clearedAt?.toISOString() ?? null,
      acknowledgedAt: row.alarm.acknowledgedAt?.toISOString() ?? null,
      acknowledgedBy: row.alarm.acknowledgedBy,
      acknowledgementReason: row.alarm.acknowledgementReason,
    }));
  }
  @Post(':id/acknowledge') async acknowledge(@Param('id') id: string, @Body() body: unknown) {
    const parsed = acknowledgementSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('A caregiver and a reason (up to 500 characters) are required.');
    const [row] = await this.connection.db.update(alarms)
      .set({ acknowledgedAt: new Date(), acknowledgedBy: parsed.data.by, acknowledgementReason: parsed.data.reason, updatedAt: new Date() })
      .where(and(eq(alarms.alertId, id), eq(alarms.state, 'raised'), isNull(alarms.acknowledgedAt)))
      .returning({ alertId: alarms.alertId, acknowledgedAt: alarms.acknowledgedAt, acknowledgedBy: alarms.acknowledgedBy, acknowledgementReason: alarms.acknowledgementReason });
    if (!row) throw new ConflictException('Only an active, unacknowledged alarm can be acknowledged.');
    return { ...row, acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null };
  }
}
