import { Body, Controller, Get, Param, Post, BadRequestException, Inject } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { DATABASE, type AppDatabase } from '../database/database.module.js';
import { alarmEvents, alarms } from '../database/schema.js';

@Controller('alarms')
export class AlarmsController {
  constructor(@Inject(DATABASE) private readonly connection: { db: AppDatabase }) {}
  @Get() async list() {
    const rows = await this.connection.db.select().from(alarms).orderBy(desc(alarms.raisedAt));
    const raisedEvents = await this.connection.db.select({ alertId: alarmEvents.alertId, payload: alarmEvents.payload }).from(alarmEvents).where(eq(alarmEvents.state, 'raised'));
    const originalPayloads = new Map(raisedEvents.map((event) => [event.alertId, event.payload as Record<string, unknown>]));
    return rows.map((row) => ({
      ...(originalPayloads.get(row.alertId) ?? row.payload as Record<string, unknown>),
      state: row.state,
      timestamp: row.raisedAt.toISOString(),
      raisedAt: row.raisedAt.toISOString(),
      clearedAt: row.clearedAt?.toISOString() ?? null,
      acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null,
      acknowledgedBy: row.acknowledgedBy,
      acknowledgementReason: row.acknowledgementReason,
    }));
  }
  @Post(':id/acknowledge') async acknowledge(@Param('id') id: string, @Body() body: { by?: string; reason?: string }) {
    if (!body.by?.trim() || !body.reason?.trim()) throw new BadRequestException('Acknowledgement requires a caregiver and a reason.');
    const rows = await this.connection.db.update(alarms).set({ acknowledgedAt: new Date(), acknowledgedBy: body.by.trim(), acknowledgementReason: body.reason.trim(), updatedAt: new Date() }).where(eq(alarms.alertId, id)).returning();
    if (!rows.length) throw new BadRequestException('Alarm not found.');
    return rows[0];
  }
}
