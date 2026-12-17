import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { VitalsMessage } from '@starter/contracts';
import { DATABASE, type AppDatabase } from '../database/database.module.js';
import { measurements } from '../database/schema.js';

@Injectable()
export class MeasurementsRepository {
  constructor(@Inject(DATABASE) private readonly connection: { db: AppDatabase }) {}

  async insertIfNew(message: VitalsMessage, executor: AppDatabase = this.connection.db): Promise<boolean> {
    const rows = await executor.insert(measurements).values({
      id: randomUUID(), deviceId: message.deviceId, patientId: message.patientId, sequence: message.sequence,
      measuredAt: new Date(message.timestamp), spo2: message.spo2?.value ?? null,
      temperature: message.temperature?.value ?? null, scenario: message.scenario, payload: message,
    }).onConflictDoNothing().returning({ id: measurements.id });
    return rows.length > 0;
  }
}
