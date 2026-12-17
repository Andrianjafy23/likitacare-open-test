import { BadRequestException, Controller, Get, Param, Query, Inject } from '@nestjs/common';
import { and, desc, eq, gte, lt, lte } from 'drizzle-orm';
import { DATABASE, type AppDatabase } from '../database/database.module.js';
import { measurements } from '../database/schema.js';

@Controller('monitors/:id/measurements')
export class MeasurementsController {
  constructor(@Inject(DATABASE) private readonly connection: { db: AppDatabase }) {}
  @Get() async list(@Param('id') id: string, @Query('from') from: string, @Query('to') to: string, @Query('limit') rawLimit = '500', @Query('before') before?: string) {
    const start = new Date(from); const end = new Date(to); const limit = Math.min(Math.max(Number(rawLimit) || 500, 1), 2000);
    if (!from || !to || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) throw new BadRequestException('A valid from/to period is required.');
    const clauses = [eq(measurements.deviceId, id), gte(measurements.measuredAt, start), lte(measurements.measuredAt, end)];
    if (before) { const cursor = new Date(before); if (!Number.isNaN(cursor.getTime())) clauses.push(lt(measurements.measuredAt, cursor)); }
    const rows = await this.connection.db.select().from(measurements).where(and(...clauses)).orderBy(desc(measurements.measuredAt)).limit(limit + 1);
    return { items: rows.slice(0, limit).reverse(), nextCursor: rows.length > limit ? rows[limit - 1].measuredAt.toISOString() : null };
  }
}
