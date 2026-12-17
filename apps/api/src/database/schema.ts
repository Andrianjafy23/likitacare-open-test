import { pgTable, text, integer, real, timestamp, boolean, jsonb, uniqueIndex, index } from 'drizzle-orm/pg-core';

export const monitors = pgTable('monitors', {
  deviceId: text('device_id').primaryKey(), patientId: text('patient_id').notNull(),
  lastSequence: integer('last_sequence'), lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
  online: boolean('online').notNull().default(false), latest: jsonb('latest'), updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const sequenceGaps = pgTable('sequence_gaps', {
  id: text('id').primaryKey(), deviceId: text('device_id').notNull().references(() => monitors.deviceId), previousSequence: integer('previous_sequence').notNull(), receivedSequence: integer('received_sequence').notNull(), missingCount: integer('missing_count').notNull(), detectedAt: timestamp('detected_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex('sequence_gaps_device_range_uq').on(table.deviceId, table.previousSequence, table.receivedSequence)]);

export const measurements = pgTable('measurements', {
  id: text('id').primaryKey(), deviceId: text('device_id').notNull().references(() => monitors.deviceId), patientId: text('patient_id').notNull(), sequence: integer('sequence').notNull(),
  measuredAt: timestamp('measured_at', { withTimezone: true }).notNull(), receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
  spo2: real('spo2'), temperature: real('temperature'), scenario: text('scenario').notNull(), payload: jsonb('payload').notNull(),
}, (table) => [uniqueIndex('measurements_device_sequence_time_uq').on(table.deviceId, table.sequence, table.measuredAt), index('measurements_device_measured_idx').on(table.deviceId, table.measuredAt)]);

export const alarms = pgTable('alarms', {
  alertId: text('alert_id').primaryKey(), deviceId: text('device_id').notNull().references(() => monitors.deviceId), patientId: text('patient_id').notNull(), type: text('type').notNull(), severity: text('severity').notNull(), parameter: text('parameter').notNull(), state: text('state').notNull(), message: text('message').notNull(), payload: jsonb('payload').notNull(), raisedAt: timestamp('raised_at', { withTimezone: true }).notNull(), clearedAt: timestamp('cleared_at', { withTimezone: true }), acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }), acknowledgedBy: text('acknowledged_by'), acknowledgementReason: text('acknowledgement_reason'), updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('alarms_state_raised_idx').on(table.state, table.raisedAt)]);

export const alarmEvents = pgTable('alarm_events', {
  id: text('id').primaryKey(), alertId: text('alert_id').notNull().references(() => alarms.alertId), state: text('state').notNull(), occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(), payload: jsonb('payload').notNull(),
}, (table) => [index('alarm_events_alert_state_idx').on(table.alertId, table.state)]);
