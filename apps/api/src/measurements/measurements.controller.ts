import { BadRequestException, Controller, Get, Param, Query, Inject } from '@nestjs/common';
import { and, desc, eq, gte, lt, lte, or } from 'drizzle-orm';
import { DATABASE, type AppDatabase } from '../database/database.module.js';
import { measurements } from '../database/schema.js';

@Controller('monitors/:id/measurements')
export class MeasurementsController {
  constructor(@Inject(DATABASE) private readonly connection: { db: AppDatabase }) {}
  @Get() async list(@Param('id') id: string, @Query('from') from: string, @Query('to') to: string, @Query('limit') rawLimit = '500', @Query('before') before?: string) {
    const start = new Date(from); const end = new Date(to); const requestedLimit = Number(rawLimit);
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || !from || !to || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) throw new BadRequestException('A valid monitor identifier and from/to period are required.');
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1) throw new BadRequestException('Limit must be a positive integer.');
    const limit = Math.min(requestedLimit, 2000);
    const clauses = [eq(measurements.deviceId, id), gte(measurements.measuredAt, start), lte(measurements.measuredAt, end)];
    if (before) {
      const cursor = this.decodeCursor(before);
      if (!cursor) throw new BadRequestException('Invalid measurement cursor.');
      clauses.push(cursor.sequence === null ? lt(measurements.measuredAt, cursor.measuredAt) : or(
        lt(measurements.measuredAt, cursor.measuredAt),
        and(eq(measurements.measuredAt, cursor.measuredAt), lt(measurements.sequence, cursor.sequence)),
      )!);
    }
    const rows = await this.connection.db.select().from(measurements).where(and(...clauses)).orderBy(desc(measurements.measuredAt), desc(measurements.sequence)).limit(limit + 1);
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    return {
      items: page.reverse(),
      nextCursor: rows.length > limit && last ? Buffer.from(JSON.stringify({ at: last.measuredAt.toISOString(), sequence: last.sequence })).toString('base64url') : null,
    };
  }

  private decodeCursor(value: string): { measuredAt: Date; sequence: number | null } | null {
    try {
      const parsed: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
      if (typeof parsed === 'object' && parsed !== null && 'at' in parsed && 'sequence' in parsed) {
        const at = new Date((parsed as { at: string }).at);
        const sequence = (parsed as { sequence: number }).sequence;
        if (!Number.isNaN(at.getTime()) && Number.isInteger(sequence)) return { measuredAt: at, sequence };
      }
    } catch { /* Accept the documented ISO timestamp cursor from older clients. */ }
    const legacy = new Date(value);
    return Number.isNaN(legacy.getTime()) ? null : { measuredAt: legacy, sequence: null };
  }
}
