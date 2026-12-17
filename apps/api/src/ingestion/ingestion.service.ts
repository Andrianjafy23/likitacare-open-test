import { Inject, Injectable, Logger } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { AlertMessage, VitalsMessage } from '@starter/contracts';
import { DATABASE, type AppDatabase } from '../database/database.module.js';
import { alarms, alarmEvents, monitors, sequenceGaps } from '../database/schema.js';
import { EventBus } from '../realtime/event-bus.service.js';
import { parseAlert, parseVitals } from './message-parser.js';
import { MeasurementsRepository } from '../measurements/measurements.repository.js';

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);
  constructor(@Inject(DATABASE) private readonly connection: { db: AppDatabase }, private readonly events: EventBus, private readonly measurementRepository: MeasurementsRepository) {}

  async onVitals(payload: Buffer): Promise<void> {
    let message: VitalsMessage;
    try { message = parseVitals(payload); } catch (error) { this.logger.warn(`Rejected invalid vitals payload: ${String(error)}`); return; }
    const { db } = this.connection;
    const inserted = await db.transaction(async (tx) => {
      await tx.insert(monitors).values({ deviceId: message.deviceId, patientId: message.patientId }).onConflictDoNothing();
      const [previous] = await tx.select({ sequence: monitors.lastSequence }).from(monitors).where(eq(monitors.deviceId, message.deviceId)).limit(1);
      const wasInserted = await this.measurementRepository.insertIfNew(message, tx as unknown as AppDatabase);
      if (!wasInserted) return false;
      // A sequence decrease indicates a simulator restart; sequence numbers begin at 1 again.
      if (previous?.sequence !== null && previous?.sequence !== undefined && message.sequence > previous.sequence + 1) {
        const gap = { deviceId: message.deviceId, previousSequence: previous.sequence, receivedSequence: message.sequence, missingCount: message.sequence - previous.sequence - 1 };
        await tx.insert(sequenceGaps).values({ id: randomUUID(), ...gap }).onConflictDoNothing();
        this.logger.warn(`Detected ${gap.missingCount} missing measurement(s) for ${message.deviceId} between sequences ${gap.previousSequence} and ${gap.receivedSequence}`);
      }
      await tx.update(monitors).set({ lastSequence: message.sequence, lastSeenAt: new Date(), online: true, latest: message, updatedAt: new Date() }).where(eq(monitors.deviceId, message.deviceId));
      return true;
    });
    // Publish only after the entire transaction is committed.
    if (inserted) {
      this.events.publish({ type: 'measurement', data: message, receivedAt: new Date().toISOString() });
    }
  }

  async onAlert(payload: Buffer): Promise<void> {
    let message: AlertMessage;
    try { message = parseAlert(payload); } catch (error) { this.logger.warn(`Rejected invalid alert payload: ${String(error)}`); return; }
    const { db } = this.connection;
    await db.insert(monitors).values({ deviceId: message.deviceId, patientId: message.patientId }).onConflictDoNothing();
    await db.transaction(async (tx) => {
      await tx.insert(alarms).values({ alertId: message.alertId, deviceId: message.deviceId, patientId: message.patientId, type: message.type, severity: message.severity, parameter: message.parameter, state: message.state, message: message.message, payload: message, raisedAt: new Date(message.timestamp), clearedAt: message.state === 'cleared' ? new Date(message.timestamp) : null }).onConflictDoUpdate({ target: alarms.alertId, set: { state: message.state, payload: message, clearedAt: message.state === 'cleared' ? new Date(message.timestamp) : null, updatedAt: new Date() } });
      const eventId = createHash('sha256').update(`${message.alertId}:${message.state}:${message.timestamp}`).digest('hex');
      await tx.insert(alarmEvents).values({ id: eventId, alertId: message.alertId, state: message.state, occurredAt: new Date(message.timestamp), payload: message }).onConflictDoNothing();
    });
    this.events.publish({ type: 'alarm', data: { ...message, acknowledgedAt: null, acknowledgedBy: null, acknowledgementReason: null } });
  }
}
